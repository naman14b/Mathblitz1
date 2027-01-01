/// <reference types="node" />
// Checks the shop against a pretend Google Play: npx tsx scripts/check-shop.ts
import assert from "node:assert/strict";
import { adFreeEnd, isGrownUp, REPORT_ID, STARTER_ID } from "../src/game/shopRules";
import { createShop, SavedShop, StorePurchase, Verdict } from "../src/services/shop";

const AD_FREE_ID = "ad_free_2_months";
const TOKEN_PACK_ID = "tokens_200";

// --- Rules ---
const day = (time: number) => new Date(time).toDateString();
assert.equal(day(adFreeEnd(new Date(2027, 0, 1).getTime(), 2)), day(new Date(2027, 2, 1).getTime()));
assert.equal(day(adFreeEnd(new Date(2026, 11, 31).getTime(), 2)), day(new Date(2027, 1, 28).getTime()), "February is shorter");
assert.equal(day(adFreeEnd(new Date(2028, 1, 29).getTime(), 12)), day(new Date(2029, 1, 28).getTime()), "a year from a leap day");
const today = new Date(2027, 0, 1);
for (const [year, expected] of [["2008", true], ["2009", false], ["1985", true], ["2020", false], ["1111", false], ["19", false], ["abcd", false]] as const) {
  assert.equal(isGrownUp(year, today), expected, year);
}

// --- Shop ---
const JAN_1 = new Date(2027, 0, 1).getTime();

function setUp(saved: SavedShop = { adFreeUntil: 0, givenTokens: [], owned: [] }, owned: StorePurchase[] = []) {
  const world = {
    owned,
    saved,
    tokens: 0,
    outfits: 0,
    adFreeUntil: 0,
    now: JAN_1,
    serverReady: true,
    verdict: "verified" as Verdict | "offline",
    checks: 0,
    nextPurchase: null as Partial<StorePurchase> | "cancelled" | "error" | null,
    report: (_: StorePurchase) => {},
  };
  const open = () =>
    createShop({
      store: {
        connect: async (onPurchase) => {
          world.report = onPurchase;
          return true;
        },
        prices: async () => ({ [AD_FREE_ID]: "₹99.00", [TOKEN_PACK_ID]: "₹50.00" }),
        owned: async () => [...world.owned],
        buy: async (id) => {
          if (world.nextPurchase === "cancelled") return "cancelled";
          if (world.nextPurchase === "error" || world.owned.some((item) => item.productId === id)) throw new Error("refused");
          const purchase = { productId: id, token: `${id}-${world.now}`, boughtAt: world.now, isPaid: true, isAcknowledged: false, signedData: "", signature: "", ...world.nextPurchase };
          world.owned.push(purchase);
          world.report(purchase);
          world.report(purchase); // Google sometimes reports a purchase twice
          return "ok";
        },
        finish: async (purchase, canBuyAgain) => {
          world.owned = canBuyAgain
            ? world.owned.filter((item) => item.token !== purchase.token)
            : world.owned.map((item) => (item.token === purchase.token ? { ...item, isAcknowledged: true } : item));
        },
      },
      canVerify: async () => world.serverReady,
      verify: async () => {
        world.checks++;
        if (world.verdict === "offline") throw new Error("offline");
        return world.verdict;
      },
      load: async () => world.saved,
      save: async (next) => void (world.saved = next),
      setAdFreeUntil: (time) => void (world.adFreeUntil = time),
      grantTokens: async (amount) => void (world.tokens += amount),
      giveStarterOutfit: async () => void (world.outfits = 1),
      now: () => world.now,
    });
  return { world, open };
}

async function main() {
  {
    const { world, open } = setUp();
    world.serverReady = false;
    const shop = open();
    await shop.refresh();
    assert.deepEqual(shop.getState().prices, {}, "nothing is sold when purchases can't be checked");
    world.serverReady = true;
    await shop.refresh();
    assert.equal(shop.getState().prices[AD_FREE_ID], "₹99.00");

    await shop.buy(TOKEN_PACK_ID);
    assert.equal(world.tokens, 200, "paid out once, though reported twice");
    assert.deepEqual(shop.getState().notice, { type: "bought", id: TOKEN_PACK_ID });
    assert.equal(shop.getState().buying, null);
    assert.equal(world.owned.length, 0, "can be bought again");
    world.now += 1000;
    await shop.buy(TOKEN_PACK_ID);
    assert.equal(world.tokens, 400);

    world.nextPurchase = "cancelled";
    await shop.buy(TOKEN_PACK_ID);
    assert.equal(shop.getState().notice, null, "no message after a change of mind");
    world.nextPurchase = "error";
    await shop.buy(TOKEN_PACK_ID);
    assert.deepEqual(shop.getState().notice, { type: "failed" });
    assert.equal(world.tokens, 400);
  }

  {
    const { world, open } = setUp();
    let shop = open();
    await shop.refresh();
    await shop.buy(AD_FREE_ID);
    assert.equal(world.adFreeUntil, adFreeEnd(JAN_1, 2));
    assert.ok(world.owned[0].isAcknowledged, "Google would refund it otherwise");
    const { checks } = world;
    world.adFreeUntil = 0;
    world.verdict = "offline";
    shop = open();
    await shop.refresh();
    assert.equal(world.adFreeUntil, adFreeEnd(JAN_1, 2), "still on after a restart without internet");
    assert.equal(world.checks, checks);

    world.now = adFreeEnd(JAN_1, 2) + 1;
    world.verdict = "verified";
    await shop.buy(AD_FREE_ID);
    assert.equal(world.adFreeUntil, adFreeEnd(world.now, 2), "can be bought again after it ends");
  }

  {
    const purchase = { productId: AD_FREE_ID, token: "old phone", boughtAt: JAN_1, isPaid: true, isAcknowledged: true, signedData: "", signature: "" };
    const { world, open } = setUp(undefined, [purchase]);
    await open().refresh();
    assert.equal(world.adFreeUntil, adFreeEnd(JAN_1, 2), "comes back after a reinstall");
  }

  {
    const { world, open } = setUp();
    const shop = open();
    await shop.refresh();
    world.nextPurchase = { isPaid: false };
    await shop.buy(TOKEN_PACK_ID);
    assert.deepEqual(shop.getState().notice, { type: "pending" });
    assert.equal(world.tokens, 0, "nothing before the money arrives");
    world.owned = world.owned.map((item) => ({ ...item, isPaid: true }));
    world.verdict = "offline";
    await shop.refresh();
    assert.equal(world.tokens, 0);
    assert.equal(world.owned.length, 1, "kept until it can be checked");
    world.verdict = "verified";
    await shop.refresh();
    assert.equal(world.tokens, 200);
  }

  {
    const { world, open } = setUp();
    const shop = open();
    await shop.refresh();
    world.verdict = "unknown";
    await shop.buy(TOKEN_PACK_ID);
    assert.deepEqual(shop.getState().notice, { type: "checking" });
    assert.equal(world.owned.length, 1, "left for Google to refund");
    world.verdict = "used";
    await shop.refresh();
    assert.equal(world.tokens, 0);
    assert.equal(world.owned.length, 0, "a used purchase doesn't block the next one");
  }

  {
    const { world, open } = setUp();
    let shop = open();
    await shop.refresh();
    await shop.buy("tokens_500");
    assert.equal(world.tokens, 500);
    await shop.buy("ad_free_1_year");
    assert.equal(world.adFreeUntil, adFreeEnd(JAN_1, 12));

    await shop.buy(STARTER_ID);
    assert.equal(world.tokens, 600, "paid out once, though reported twice");
    assert.equal(world.outfits, 1);
    assert.deepEqual(shop.getState().owned, [STARTER_ID]);
    assert.ok(world.owned.every((item) => item.isAcknowledged));
    await shop.buy(STARTER_ID);
    assert.equal(world.tokens, 600, "sold once per player");
    await shop.buy(REPORT_ID);

    // Resetting progress takes the outfit, and opening the app brings it back
    world.outfits = 0;
    world.verdict = "offline";
    shop = open();
    await shop.refresh();
    assert.equal(world.outfits, 1);
    assert.equal(world.tokens, 600);
    assert.deepEqual(shop.getState().owned, [STARTER_ID, REPORT_ID], "kept without internet");
  }

  {
    const old = { boughtAt: JAN_1, isPaid: true, isAcknowledged: true, signedData: "", signature: "" };
    const { world, open } = setUp(undefined, [{ ...old, productId: STARTER_ID, token: "a" }]);
    world.verdict = "used";
    const shop = open();
    await shop.refresh();
    assert.equal(world.tokens, 0, "a reinstall doesn't pay the tokens again");
    assert.equal(world.outfits, 1, "but the outfit comes back");
    assert.deepEqual(shop.getState().owned, [STARTER_ID]);
  }

  {
    const { world, open } = setUp();
    const shop = open();
    await shop.refresh();
    world.verdict = "unknown";
    await shop.buy(REPORT_ID);
    assert.deepEqual(shop.getState().owned, [], "locked until the payment is checked");
    assert.ok(!world.owned[0].isAcknowledged);
  }

  console.log("Shop checks passed");
}

void main();
