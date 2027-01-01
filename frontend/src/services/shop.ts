import { adFreeEnd, PRODUCT_IDS, PRODUCTS } from "../game/shopRules";

// The shop's logic. The store, the server and the phone's storage are passed in, so that
// scripts/check-shop.ts can run it without a phone.

export type StorePurchase = {
  productId: string;
  token: string;
  boughtAt: number;
  /** False while a slow payment, such as cash or some UPI payments, is still on its way. */
  isPaid: boolean;
  isAcknowledged: boolean;
  /** The purchase as Google signed it, for the server to check. */
  signedData: string;
  signature: string;
};

export type Store = {
  connect: (onPurchase: (purchase: StorePurchase) => void) => Promise<boolean>;
  /** The price of each product that is on sale, as Google Play writes it. */
  prices: (ids: string[]) => Promise<Record<string, string>>;
  /** Purchases that haven't been used up. */
  owned: () => Promise<StorePurchase[]>;
  /** Opens Google's payment sheet. The purchase itself arrives through connect(). */
  buy: (id: string) => Promise<"ok" | "cancelled">;
  /** Tells Google the player got it. Google refunds a purchase that isn't finished within 3 days. */
  finish: (purchase: StorePurchase, canBuyAgain: boolean) => Promise<void>;
};

/** "used" means that another player already got this purchase. */
export type Verdict = "verified" | "used" | "unknown";

export type SavedShop = {
  adFreeUntil: number;
  givenTokens: string[];
  /** Products that are bought once and kept. */
  owned: string[];
};

export type ShopDeps = {
  store: Store;
  canVerify: () => Promise<boolean>;
  verify: (purchase: StorePurchase) => Promise<Verdict>;
  load: () => Promise<SavedShop>;
  save: (saved: SavedShop) => Promise<void>;
  setAdFreeUntil: (time: number) => void;
  grantTokens: (amount: number) => Promise<void>;
  /** Adds the starter pack's outfit, unless the player has it. */
  giveStarterOutfit: () => Promise<void>;
  now?: () => number;
};

/** "bought" comes with the product's ID. */
export type ShopNotice = { type: "bought"; id: string } | { type: "pending" | "checking" | "failed" };
export type ShopState = {
  /** Empty until purchases can be both paid for and checked. */
  prices: Record<string, string>;
  buying: string | null;
  notice: ShopNotice | null;
  owned: string[];
};

// Enough to recognise a purchase that Google reports again
const MAX_GIVEN = 50;

export function createShop({ store, canVerify, verify, load, save, setAdFreeUntil, grantTokens, giveStarterOutfit, now = Date.now }: ShopDeps) {
  let state: ShopState = { prices: {}, buying: null, notice: null, owned: [] };
  let saved: SavedShop = { adFreeUntil: 0, givenTokens: [], owned: [] };
  let isLoaded = false;
  let isConnected = false;
  const listeners = new Set<() => void>();

  const set = (change: Partial<ShopState>) => {
    state = { ...state, ...change };
    listeners.forEach((listener) => listener());
  };

  // One purchase at a time, because Google can report the same one twice at once
  let queue: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(job: () => Promise<T>): Promise<T> => {
    const result = queue.then(job, job);
    queue = result.catch(() => {});
    return result;
  };

  const bought = (purchase: StorePurchase): ShopNotice => ({ type: "bought", id: purchase.productId });

  const giveTokens = async (purchase: StorePurchase, tokens: number): Promise<ShopNotice> => {
    let notice = bought(purchase);
    if (!saved.givenTokens.includes(purchase.token)) {
      const verdict = await verify(purchase);
      if (verdict === "unknown") return { type: "checking" };
      if (verdict === "verified") await grantTokens(tokens);
      else notice = { type: "failed" };
      saved = { ...saved, givenTokens: [...saved.givenTokens, purchase.token].slice(-MAX_GIVEN) };
      await save(saved);
    }
    await store.finish(purchase, true);
    return notice;
  };

  const giveAdFree = async (purchase: StorePurchase, months: number): Promise<ShopNotice | null> => {
    const end = adFreeEnd(purchase.boughtAt, months);
    if (now() >= end) {
      // Google sells it again only once the old one is used up
      await store.finish(purchase, true);
      return null;
    }
    if (saved.adFreeUntil < end) {
      if ((await verify(purchase)) !== "verified") return { type: "checking" };
      saved = { ...saved, adFreeUntil: end };
      setAdFreeUntil(end);
      await save(saved);
    }
    if (!purchase.isAcknowledged) await store.finish(purchase, false);
    return bought(purchase);
  };

  /** The starter pack and the parent report. They stay bought, so Google never sells them twice. */
  const giveForGood = async (purchase: StorePurchase, tokens: number): Promise<ShopNotice> => {
    if (!saved.owned.includes(purchase.productId)) {
      const verdict = await verify(purchase);
      if (verdict === "unknown") return { type: "checking" };
      // "used" means the tokens were paid out before a reinstall. The rest still comes back.
      if (tokens > 0 && verdict === "verified") await grantTokens(tokens);
      saved = { ...saved, owned: [...saved.owned, purchase.productId] };
      set({ owned: saved.owned });
      await save(saved);
    }
    if (PRODUCTS[purchase.productId].kind === "starter") await giveStarterOutfit();
    if (!purchase.isAcknowledged) await store.finish(purchase, false);
    return bought(purchase);
  };

  const handle = (purchase: StorePurchase): Promise<ShopNotice | null> =>
    inTurn(async () => {
      if (!purchase.isPaid) return { type: "pending" };
      const product = PRODUCTS[purchase.productId];
      if (!product) return null;
      if (product.kind === "tokens") return giveTokens(purchase, product.tokens);
      if (product.kind === "ad-free") return giveAdFree(purchase, product.months);
      return giveForGood(purchase, product.kind === "starter" ? product.tokens : 0);
    });

  /** Gives what was paid for earlier, and uses up ad-free time that has ended. */
  const collectOwned = async (): Promise<void> => {
    for (const purchase of await store.owned()) {
      const notice = await handle(purchase).catch(() => null);
      if (notice?.type === "bought" && PRODUCTS[notice.id].kind === "tokens") set({ notice });
    }
  };

  /** Runs when the app opens or comes back. Picks up purchases that were paid or checked late. */
  const refresh = async (): Promise<void> => {
    try {
      if (!isLoaded) {
        saved = await load();
        isLoaded = true;
        setAdFreeUntil(saved.adFreeUntil);
        set({ owned: saved.owned });
      }
      if (!isConnected) {
        isConnected = await store.connect((purchase) => {
          void handle(purchase)
            .catch((): ShopNotice => ({ type: "checking" }))
            .then((notice) => set({ notice }));
        });
      }
      if (!isConnected) return;
      await collectOwned();
      if (Object.keys(state.prices).length === 0 && (await canVerify())) set({ prices: await store.prices(PRODUCT_IDS) });
    } catch (error) {
      console.log("[Shop] Not available now:", error);
    }
  };

  const buy = async (id: string): Promise<void> => {
    if (state.buying) return;
    set({ buying: id, notice: null });
    try {
      // Google refuses to sell a product again while an earlier purchase of it is still open
      await collectOwned();
      await store.buy(id);
      await queue;
    } catch (error) {
      console.log("[Shop] Purchase failed:", error);
      set({ notice: { type: "failed" } });
    } finally {
      set({ buying: null });
    }
  };

  return {
    refresh,
    buy,
    clearNotice: () => set({ notice: null }),
    getState: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
