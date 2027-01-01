import { localDateString } from "../utils/dates";
import { getStreakMilestone } from "./progress";
import type { LocalProfile } from "./types";

// Streak freeze rules. The saved state is in streakFreezeStore.ts.

/** A one-day streak has nothing to lose, so the week's freeze is kept for later. */
const MIN_STREAK = 2;

/** An ad brings a streak back after one or two missed days. */
const MAX_RESCUED_DAYS = 2;

export type FreezeState = {
  /** Monday of the week whose freeze has been used. */
  usedWeek: string | null;
  /** The streak it saved, until the player has seen the message about it. */
  unseenStreak: number | null;
  /** A streak that has just ended, and the day it can be brought back with an ad. */
  lost?: { streak: number; on: string } | null;
  /** Monday of the week in which an ad brought a streak back. */
  rescuedWeek?: string | null;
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
    freeze: { ...freeze, usedWeek: week, unseenStreak: profile.streak },
  };
}

/**
 * Remembers a streak that the freeze couldn't save. Playing starts a new streak at 1, so this
 * is noted before that. Returns the same object when nothing was lost.
 */
export function noteLostStreak(profile: LocalProfile, freeze: FreezeState, now: Date = new Date()): FreezeState {
  const today = localDateString(now);
  const last = profile.lastPlayedDate;
  if (
    !last ||
    profile.streak < MIN_STREAK ||
    last >= localDateString(daysBefore(now, 1)) ||
    last < localDateString(daysBefore(now, MAX_RESCUED_DAYS + 1)) ||
    freeze.rescuedWeek === mondayOf(now) ||
    freeze.lost?.on === today
  ) {
    return freeze;
  }
  return { ...freeze, lost: { streak: profile.streak, on: today } };
}

/** The lost streak that can still be brought back today. */
export function lostStreakOf(freeze: FreezeState, now: Date = new Date()): number | null {
  return freeze.lost?.on === localDateString(now) ? freeze.lost.streak : null;
}

/** Carries the lost streak on as if no day was missed. Null when there is nothing to bring back. */
export function rescueStreak(profile: LocalProfile, freeze: FreezeState, now: Date = new Date()) {
  const lost = lostStreakOf(freeze, now);
  if (lost === null) return null;
  const today = localDateString(now);
  const playedToday = profile.lastPlayedDate !== null && profile.lastPlayedDate >= today;
  const streak = playedToday ? lost + 1 : lost;
  return {
    profile: {
      ...profile,
      streak,
      bestStreak: Math.max(profile.bestStreak, streak),
      streakMilestone: getStreakMilestone(streak),
      lastPlayedDate: playedToday ? profile.lastPlayedDate : localDateString(daysBefore(now, 1)),
    },
    freeze: { ...freeze, lost: null, rescuedWeek: mondayOf(now) },
  };
}
