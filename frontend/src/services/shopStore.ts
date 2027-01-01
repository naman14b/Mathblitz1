import { useEffect, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { BACKEND_URL } from "@/src/api/backend";
import { giveOutfit } from "@/src/game/collectionStore";
import { STARTER_OUTFIT } from "@/src/game/pet";
import { getPlayerId } from "@/src/game/playerId";
import { storage } from "@/src/utils/storage";
import { setAdFreeUntil } from "./adFree";
import { playStore, PURCHASES_AVAILABLE } from "./playStore";
import { createShop, SavedShop, StorePurchase, Verdict } from "./shop";

// "Reset local progress" leaves this alone, because it was paid for
const SHOP_KEY = "funganit.shop.v1";
const VERIFY_TIMEOUT_MS = 15_000;

async function callBilling(path: string, init?: RequestInit): Promise<Record<string, unknown>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), VERIFY_TIMEOUT_MS);
  try {
    const response = await fetch(`${BACKEND_URL}/api/billing/google-play/${path}`, { ...init, signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function verify(purchase: StorePurchase): Promise<Verdict> {
  const answer = await callBilling("verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      player_id: getPlayerId(),
      product_id: purchase.productId,
      purchase_token: purchase.token,
      signed_data: purchase.signedData,
      signature: purchase.signature,
    }),
  });
  if (answer.verified === true) return "verified";
  return answer.status === "used" ? "used" : "unknown";
}

let giveTokens: (amount: number) => Promise<void> = async () => {
  throw new Error("The player's profile isn't ready");
};

const shop = createShop({
  store: playStore,
  canVerify: async () => (await callBilling("status")).ready === true,
  verify,
  load: async () => {
    const saved = await storage.getItem<Partial<SavedShop> | null>(SHOP_KEY, null);
    return {
      adFreeUntil: Number(saved?.adFreeUntil) || 0,
      givenTokens: Array.isArray(saved?.givenTokens) ? saved.givenTokens : [],
      owned: Array.isArray(saved?.owned) ? saved.owned : [],
    };
  },
  save: async (saved) => {
    await storage.setItem(SHOP_KEY, saved);
  },
  setAdFreeUntil,
  grantTokens: (amount) => giveTokens(amount),
  giveStarterOutfit: () => giveOutfit(STARTER_OUTFIT),
});

export const buyProduct = shop.buy;
export const clearShopNotice = shop.clearNotice;

export function useShop() {
  return useSyncExternalStore(shop.subscribe, shop.getState, shop.getState);
}

/** Opens the shop once the player's profile is loaded, and looks for late payments whenever the app comes back. */
export function useShopConnection(isProfileReady: boolean, onGrantTokens: (amount: number) => Promise<void>): void {
  useEffect(() => {
    giveTokens = onGrantTokens;
  }, [onGrantTokens]);

  useEffect(() => {
    if (!isProfileReady || !PURCHASES_AVAILABLE) return;
    void shop.refresh();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void shop.refresh();
    });
    return () => subscription.remove();
  }, [isProfileReady]);
}
