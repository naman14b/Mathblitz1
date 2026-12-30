import { localDateString } from "../utils/dates";
import type { LocalProfile } from "./types";

// Streak freeze rules. The saved state is in streakFreezeStore.ts.

/** A one-day streak has nothing to lose, so the week's freeze is kept for later. */
const MIN_STREAK = 2;

export type FreezeState = {
  /** Monday of the week whose freeze has been used. */
  usedWeek: string | null;
  /** The streak it saved, until the player has seen the message about it. */
  unseenStreak: number | null;
};

export const UNUSED_FREEZE: FreezeState = { usedWeek: null, unseenStreak: null };

function daysBefore(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - days);
}

export function mondayOf(date: Date): string {
  return localDateString(daysBefore(date, (date.getDay() + 6) % 7));
}

/**
 * Covers one missed day a week. When yesterday was the only day missed, the profile is
 * treated as last played yesterday, so the usual streak rules carry on from there.
 * The freeze belongs to the week of the missed day.
 */
export function coverMissedDay(profile: LocalProfile, freeze: FreezeState, now: Date = new Date()) {
  const missed = daysBefore(now, 1);
  const week = mondayOf(missed);
  if (
    profile.streak < MIN_STREAK ||
    profile.lastPlayedDate !== localDateString(daysBefore(now, 2)) ||
    freeze.usedWeek === week
  ) {
    return null;
  }
  return {
    profile: { ...profile, lastPlayedDate: localDateString(missed) },
    freeze: { usedWeek: week, unseenStreak: profile.streak },
  };
}
