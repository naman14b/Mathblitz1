import type { Store } from "./shop";

/** The website sells nothing, so the shop stays hidden there. */
export const PURCHASES_AVAILABLE: boolean = false;

export const playStore: Store = {
  connect: async () => false,
  prices: async () => ({}),
  owned: async () => [],
  buy: async () => "cancelled",
  finish: async () => {},
};
