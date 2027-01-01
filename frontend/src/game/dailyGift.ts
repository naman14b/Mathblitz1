import type { LocalProfile } from "./types";
import { localDateString } from "@/src/utils/dates";

/** Tokens for each day of the gift week. After day 7 it starts again. */
export const DAILY_GIFTS = [3, 5, 7, 9, 11, 13, 25];

export type DailyGiftState = {
  /** Gifts opened so far. A missed day doesn't change it, so the week waits for the player. */
  opened: number;
  lastDate: string | null;
  /** The last day whose gift was doubled by watching an ad. */
  doubledDate?: string | null;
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
    dailyGift: { ...profile.dailyGift, opened: profile.dailyGift.opened + 1, lastDate: today },
  };
}

/** Tokens an ad adds to today's opened gift, or 0 when there is nothing to double. */
export function giftToDouble(profile: LocalProfile, today: string = localDateString()): number {
  const { opened, lastDate, doubledDate } = profile.dailyGift;
  if (opened === 0 || lastDate !== today || doubledDate === today) return 0;
  return DAILY_GIFTS[(opened - 1) % DAILY_GIFTS.length];
}

/** Pays today's gift a second time. Returns the same object when there is nothing to double. */
export function doubleDailyGift(profile: LocalProfile, today: string = localDateString()): LocalProfile {
  const tokens = giftToDouble(profile, today);
  if (tokens === 0) return profile;
  return { ...profile, tokens: profile.tokens + tokens, dailyGift: { ...profile.dailyGift, doubledDate: today } };
}
