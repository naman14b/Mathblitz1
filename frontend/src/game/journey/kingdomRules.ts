import type { PlayerJourneyState } from "./types";

// Rules of the helpers, the gifts on the path and the star chests.

export type HelperId = "freeze" | "hint" | "heart";

export const HELPERS: Record<HelperId, { name: string; icon: string; price: number; does: string }> = {
  freeze: { name: "Freeze", icon: "❄️", price: 8, does: "stops the clock for 8 seconds" },
  hint: { name: "Hint", icon: "💡", price: 8, does: "shows you where to look" },
  heart: { name: "Heart", icon: "❤️", price: 10, does: "gives you one more heart" },
};
export const HELPER_IDS = Object.keys(HELPERS) as HelperId[];

export const STARS_PER_CHEST = 20;
export const CHEST_TOKENS = 15;
export const GIFT_TOKENS = 10;

export type Kingdom = {
  helpers: Record<HelperId, number>;
  /** Levels whose gift on the path was opened. */
  openedGifts: number[];
  /** Gifts count from this level on, so that old progress doesn't pay out at once. Null before the first visit. */
  giftsFrom: number | null;
  /** Star chests opened so far. */
  starChests: number;
};

export type Prize = { tokens: number; helper: HelperId };

export const NEW_KINGDOM: Kingdom = { helpers: { freeze: 2, hint: 2, heart: 1 }, openedGifts: [], giftsFrom: null, starChests: 0 };

/** Three gifts wait along each realm's path. */
export const hasGift = (levelId: number) => [5, 10, 15].includes(((levelId - 1) % 20) + 1);

export function giftStatus(kingdom: Kingdom, levelId: number, isCompleted: boolean): "waiting" | "ready" | "opened" {
  if (kingdom.openedGifts.includes(levelId) || levelId < (kingdom.giftsFrom ?? 1)) return "opened";
  return isCompleted ? "ready" : "waiting";
}

export function starChest(kingdom: Kingdom, totalStars: number): { have: number; ready: boolean } {
  const have = Math.max(0, totalStars - kingdom.starChests * STARS_PER_CHEST);
  return { have: Math.min(have, STARS_PER_CHEST), ready: have >= STARS_PER_CHEST };
}

/** Starts the chests from the player's current progress. */
export function startKingdom(kingdom: Kingdom, journey: Pick<PlayerJourneyState, "highestUnlockedLevel" | "totalStars">): Kingdom {
  if (kingdom.giftsFrom !== null) return kingdom;
  return { ...kingdom, giftsFrom: journey.highestUnlockedLevel, starChests: Math.floor(journey.totalStars / STARS_PER_CHEST) };
}
