import type { LocalProfile } from "./types";
import { localDateString } from "@/src/utils/dates";

/** Tokens for each day of the gift week. After day 7 it starts again. */
export const DAILY_GIFTS = [3, 5, 7, 9, 11, 13, 25];

export type DailyGiftState = {
  /** Gifts opened so far. A missed day doesn't change it, so the week waits for the player. */
  opened: number;
  lastDate: string | null;
};

export function isGiftReady(profile: LocalProfile, today: string = localDateString()): boolean {
  const last = profile.dailyGift.lastDate;
  return !last || last < today;
}

/** Position in the week (0 to 6) of the next gift to open. */
export function nextGiftIndex(profile: LocalProfile): number {
  return profile.dailyGift.opened % DAILY_GIFTS.length;
}

/** Adds today's gift. Returns the same object if it was already opened today. */
export function openDailyGift(profile: LocalProfile, today: string = localDateString()): LocalProfile {
  if (!isGiftReady(profile, today)) return profile;
  return {
    ...profile,
    tokens: profile.tokens + DAILY_GIFTS[nextGiftIndex(profile)],
    dailyGift: { opened: profile.dailyGift.opened + 1, lastDate: today },
  };
}
