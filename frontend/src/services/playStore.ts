import { Platform } from "react-native";
import type { Purchase } from "expo-iap";
import type { Store, StorePurchase } from "./shop";

// Google Play payments. playStore.web.ts replaces this on the website.

export const PURCHASES_AVAILABLE: boolean = Platform.OS === "android";

type Iap = typeof import("expo-iap");

// Loaded on first use, so an app without the native part still opens
let iap: Iap | null = null;
const loaded = (): Iap => (iap ??= require("expo-iap") as Iap);

const originals = new Map<string, Purchase>();

function toStorePurchase(purchase: Purchase): StorePurchase | null {
  if (!purchase.purchaseToken) return null;
  originals.set(purchase.purchaseToken, purchase);
  const android = "signatureAndroid" in purchase ? purchase : null;
  return {
    productId: purchase.productId,
    token: purchase.purchaseToken,
    boughtAt: purchase.transactionDate,
    isPaid: purchase.purchaseState === "purchased",
    isAcknowledged: android?.isAcknowledgedAndroid === true,
    signedData: android?.dataAndroid ?? "",
    signature: android?.signatureAndroid ?? "",
  };
}

export const playStore: Store = {
  async connect(onPurchase) {
    const { initConnection, purchaseUpdatedListener } = loaded();
    purchaseUpdatedListener((purchase) => {
      const item = toStorePurchase(purchase);
      if (item) onPurchase(item);
    });
    return initConnection();
  },
  async prices(ids) {
    const products = (await loaded().fetchProducts({ skus: ids, type: "in-app" })) ?? [];
    return Object.fromEntries(products.map((product) => [product.id, product.displayPrice]));
  },
  async owned() {
    const purchases = await loaded().getAvailablePurchases();
    return purchases.map(toStorePurchase).filter((item) => item !== null);
  },
  async buy(id) {
    const { requestPurchase, ErrorCode } = loaded();
    try {
      await requestPurchase({ request: { google: { skus: [id] } }, type: "in-app" });
      return "ok";
    } catch (error) {
      if ((error as { code?: string }).code === ErrorCode.UserCancelled) return "cancelled";
      throw error;
    }
  },
  async finish(purchase, canBuyAgain) {
    const original = originals.get(purchase.token);
    if (original) await loaded().finishTransaction({ purchase: original, isConsumable: canBuyAgain });
  },
};
