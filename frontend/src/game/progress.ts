import { AchievementContext, applyAchievements, checkAchievements } from "./achievements";
import { LocalProfile, STREAK_MILESTONES } from "./types";
import { localDateString, yesterdayDateString } from "@/src/utils/dates";

/** The streak to show: 0 once a whole day has been missed. */
export function getCurrentStreak(profile: LocalProfile): number {
  const last = profile.lastPlayedDate;
  return last && last >= yesterdayDateString() ? profile.streak : 0;
}

/** The first milestone still ahead of this streak, or the last one. */
export function getStreakMilestone(streak: number): number {
  return STREAK_MILESTONES.find((m) => m > streak) ?? STREAK_MILESTONES[STREAK_MILESTONES.length - 1];
}

/** Counts today towards the streak. Returns the same object if today already counts. */
export function markPlayedToday(profile: LocalProfile): LocalProfile {
  const today = localDateString();
  const last = profile.lastPlayedDate;
  // Older versions saved UTC dates, which can be a day ahead of the local one
  if (last && last >= today && profile.streak > 0) return profile;
  const streak = last === yesterdayDateString() ? profile.streak + 1 : 1;
  return {
    ...profile,
    streak,
    bestStreak: Math.max(profile.bestStreak, streak),
    streakMilestone: getStreakMilestone(streak),
    lastPlayedDate: today,
  };
}

/** Stars for a Sudoku or Maths Puzzle. Hints cap them, so 3 stars means solved alone. */
export function getPuzzleStars(mistakes: number, hintsUsed: number): 1 | 2 | 3 {
  if (mistakes === 0 && hintsUsed === 0) return 3;
  if (mistakes <= 2 && hintsUsed <= 1) return 2;
  return 1;
}

/** Adds any badges that this progress has earned. */
export function withNewBadges(profile: LocalProfile, ctx: AchievementContext = {}): LocalProfile {
  return applyAchievements(profile, checkAchievements(profile, ctx));
}
