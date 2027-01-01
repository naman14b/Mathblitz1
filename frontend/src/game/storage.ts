import { clearPracticeLog, logAnswers } from "./practiceLog";
import { storage } from "@/src/utils/storage";
import { clearPlayerId, loadPlayerId } from "./playerId";
import { AvatarId, AVATARS, DEFAULT_PROFILE, LocalProfile } from "./types";
const PRIMARY_PROFILE_KEY = "funganit.profile.v1";
const LEGACY_PROFILE_KEY = "mathblitz.profile.v1";

/**
 * Normalizes any loaded profile data (including legacy profiles) into a
 * complete LocalProfile. Preserves all existing tokens, streaks, personal
 * bests, and claims, while providing safe defaults for new features.
 */
export function migrateProfile(raw: unknown): LocalProfile {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_PROFILE };
  }
  const saved = raw as Partial<LocalProfile> & Record<string, unknown>;
  // Validate avatar exists in AVATARS list
  const savedAvatar = typeof saved.avatar === "string" && AVATARS.some((a) => a.id === saved.avatar)
    ? (saved.avatar as AvatarId)
    : undefined;
  return {
    playerName: typeof saved.playerName === "string" ? saved.playerName : undefined,
    avatar: savedAvatar,
    hasOnboarded: Boolean(saved.hasOnboarded),
    ageGroup: saved.ageGroup ?? null,
    personalBest: typeof saved.personalBest === "number" ? Math.max(0, saved.personalBest) : 0,
    totalXp: typeof saved.totalXp === "number" ? Math.max(0, saved.totalXp) : 0,
    streak: typeof saved.streak === "number" ? Math.max(0, saved.streak) : 0,
    bestStreak: Math.max(0, Number(saved.bestStreak) || 0, Number(saved.streak) || 0),
    streakMilestone: typeof saved.streakMilestone === "number" ? saved.streakMilestone : 3,
    lastPlayedDate: typeof saved.lastPlayedDate === "string" ? saved.lastPlayedDate : null,
    settings: {
      sound: saved.settings?.sound ?? DEFAULT_PROFILE.settings.sound,
      vibration: saved.settings?.vibration ?? DEFAULT_PROFILE.settings.vibration,
      themeMode: (saved.settings as any)?.themeMode ?? DEFAULT_PROFILE.settings?.themeMode ?? "auto",
      reminderHour: typeof saved.settings?.reminderHour === "number" ? saved.settings.reminderHour : null,
    },
    tokens: typeof saved.tokens === "number" ? Math.max(0, saved.tokens) : 0,
    speedClaims: saved.speedClaims && typeof saved.speedClaims === "object" ? { ...saved.speedClaims } : {},
    challengeClaims: saved.challengeClaims && typeof saved.challengeClaims === "object" ? { ...saved.challengeClaims } : {},
    unlockedSudoku: saved.unlockedSudoku && typeof saved.unlockedSudoku === "object" ? { ...saved.unlockedSudoku } : {},
    completedSudoku: saved.completedSudoku && typeof saved.completedSudoku === "object" ? { ...saved.completedSudoku } : {},
    sudokuStars: saved.sudokuStars && typeof saved.sudokuStars === "object" ? { ...saved.sudokuStars } : {},
    sudokuBestTime: saved.sudokuBestTime && typeof saved.sudokuBestTime === "object" ? { ...saved.sudokuBestTime } : {},
    sudokuHintsUsed: saved.sudokuHintsUsed && typeof saved.sudokuHintsUsed === "object" ? { ...saved.sudokuHintsUsed } : {},
    unlockedMathsPuzzles: saved.unlockedMathsPuzzles && typeof saved.unlockedMathsPuzzles === "object" ? { ...saved.unlockedMathsPuzzles } : {},
    completedMathsPuzzles: saved.completedMathsPuzzles && typeof saved.completedMathsPuzzles === "object" ? { ...saved.completedMathsPuzzles } : {},
    mathsPuzzleStars: saved.mathsPuzzleStars && typeof saved.mathsPuzzleStars === "object" ? { ...saved.mathsPuzzleStars } : {},
    mathsPuzzleBestTime: saved.mathsPuzzleBestTime && typeof saved.mathsPuzzleBestTime === "object" ? { ...saved.mathsPuzzleBestTime } : {},
    dailyChallengeDate: typeof saved.dailyChallengeDate === "string" ? saved.dailyChallengeDate : null,
    dailyChallengeScore: typeof saved.dailyChallengeScore === "number" ? Math.max(0, saved.dailyChallengeScore) : 0,
    dailyChallengeCompleted: Boolean(saved.dailyChallengeCompleted),
    dailyGift: {
      opened: Math.max(0, Number(saved.dailyGift?.opened) || 0),
      lastDate: typeof saved.dailyGift?.lastDate === "string" ? saved.dailyGift.lastDate : null,
      doubledDate: typeof saved.dailyGift?.doubledDate === "string" ? saved.dailyGift.doubledDate : null,
    },
    // Achievements
    earnedAchievements: saved.earnedAchievements && typeof saved.earnedAchievements === "object" ? { ...saved.earnedAchievements } as any : {},
    equippedAchievementBadge: (saved.equippedAchievementBadge as any) ?? null,
    // Themes
    activeTheme: (saved.activeTheme as any) ?? "classic",
    purchasedThemes: Array.isArray(saved.purchasedThemes) ? [...saved.purchasedThemes as any[]] : [],
    // Premium Badges
    purchasedPremiumBadges: Array.isArray(saved.purchasedPremiumBadges) ? [...saved.purchasedPremiumBadges as any[]] : [],
    equippedPremiumBadge: (saved.equippedPremiumBadge as any) ?? null,
    equippedBadges: Array.isArray(saved.equippedBadges) ? [...saved.equippedBadges as string[]] : (saved.equippedAchievementBadge ? [saved.equippedAchievementBadge as string] : []),
    verifiedPayments: Array.isArray(saved.verifiedPayments) ? [...saved.verifiedPayments as any[]] : [],
    // Math Boss
    totalWins: typeof saved.totalWins === "number" ? Math.max(0, saved.totalWins) : 0,
    mathBossLevel: typeof saved.mathBossLevel === "number" ? Math.max(0, saved.mathBossLevel) : 0,
    mathBossDefeated: typeof saved.mathBossDefeated === "number" ? Math.max(0, saved.mathBossDefeated) : 0,
  };
}

export async function loadProfile(): Promise<LocalProfile> {
  let raw = await storage.getItem<any>(PRIMARY_PROFILE_KEY, null);
  if (!raw) {
    raw = await storage.getItem<any>(LEGACY_PROFILE_KEY, null);
  }
  const { isNew } = await loadPlayerId();
  if (isNew) await requeueSavedAttempts();
  return migrateProfile(raw ?? DEFAULT_PROFILE);
}

export async function saveProfile(profile: LocalProfile): Promise<void> {
  await storage.setItem(PRIMARY_PROFILE_KEY, profile);
}

export async function resetProfile(): Promise<void> {
  await storage.removeItem(PRIMARY_PROFILE_KEY);
  await clearPracticeLog();
  await storage.removeItem(LEGACY_PROFILE_KEY);
  // The next player on this device starts with their own id and an empty Coach history
  await Promise.all([ATTEMPTS_KEY, PENDING_SYNC_KEY, COACH_INSIGHT_KEY].map((key) => storage.removeItem(key)));
  await clearPlayerId();
  await loadPlayerId();
}

// --- Query Helpers ------------------------------------------------------------
export function isSudokuUnlocked(profile: LocalProfile, id: string): boolean {
  return Boolean(profile.unlockedSudoku?.[id]);
}

export function isSudokuCompleted(profile: LocalProfile, id: string): boolean {
  return Boolean(profile.completedSudoku?.[id]);
}

export function isMathsPuzzleUnlocked(profile: LocalProfile, id: number): boolean {
  return Boolean(profile.unlockedMathsPuzzles?.[id]);
}

export function isMathsPuzzleCompleted(profile: LocalProfile, id: number): boolean {
  return Boolean(profile.completedMathsPuzzles?.[id]);
}

export function getSudokuHintsUsed(profile: LocalProfile, id: string): number {
  return profile.sudokuHintsUsed?.[id] ?? 0;
}

// ─── AI Coach Telemetry Storage & Offline Sync Queue ────────────────────────
const ATTEMPTS_KEY = "mathblitz.attempts.v1";
const PENDING_SYNC_KEY = "mathblitz.pending_sync_attempts.v1";
const COACH_INSIGHT_KEY = "mathblitz.coach_insight.v1";

const createAttemptId = () => `att_${Date.now()}_${Math.random().toString(36).substring(2, 12)}`;

// Saving and clearing both rewrite the whole queue, so they take turns
let queueWork: Promise<void> = Promise.resolve();
function updateQueue(work: () => Promise<void>): Promise<void> {
  const next = queueWork.then(work);
  queueWork = next.catch(() => {});
  return next;
}

/**
 * Saves attempts on the device and queues them for the server. Gives each attempt its
 * attempt_id right away, on the object itself, so that passing the same attempts to
 * recordAttempts() afterwards can't count them twice.
 */
export function saveAttempts(newAttempts: any[]): Promise<void> {
  if (!newAttempts || !newAttempts.length) return Promise.resolve();
  for (const attempt of newAttempts) {
    attempt.attempt_id = attempt.attempt_id || createAttemptId();
  }
  const added = [...newAttempts];
  logAnswers(added);

  return updateQueue(async () => {
    const existing = (await storage.getItem<any[]>(ATTEMPTS_KEY, [])) || [];
    await storage.setItem(ATTEMPTS_KEY, [...existing, ...added].slice(-200)); // Keep last 200 attempts locally

    // Also queue for server sync
    const pending = (await storage.getItem<any[]>(PENDING_SYNC_KEY, [])) || [];
    await storage.setItem(PENDING_SYNC_KEY, [...pending, ...added].slice(-100));
  });
}

/**
 * Queues recent attempts again when a player gets their own id, so their Coach history
 * carries over. The server already has the old attempt ids under the player's name,
 * so these need new ones.
 */
function requeueSavedAttempts(): Promise<void> {
  return updateQueue(async () => {
    const saved = (await storage.getItem<any[]>(ATTEMPTS_KEY, [])) || [];
    if (!saved.length) return;
    const recent = saved.slice(-100).map((a) => ({ ...a, attempt_id: createAttemptId() }));
    await storage.setItem(PENDING_SYNC_KEY, recent);
  });
}

export async function getPendingSyncAttempts(): Promise<any[]> {
  return (await storage.getItem<any[]>(PENDING_SYNC_KEY, [])) || [];
}

export async function clearSyncedAttempts(syncedIds: string[]): Promise<void> {
  if (!syncedIds || !syncedIds.length) return;
  const idSet = new Set(syncedIds);
  await updateQueue(async () => {
    const pending = (await storage.getItem<any[]>(PENDING_SYNC_KEY, [])) || [];
    await storage.setItem(PENDING_SYNC_KEY, pending.filter((a) => !idSet.has(a.attempt_id)));
  });
}

export async function loadRecentAttempts(limit: number = 50): Promise<any[]> {
  const existing = (await storage.getItem<any[]>(ATTEMPTS_KEY, [])) || [];
  return existing.slice(-limit);
}

export async function saveCachedInsight(insight: any): Promise<void> {
  await storage.setItem(COACH_INSIGHT_KEY, insight);
}

export async function loadCachedInsight(): Promise<any | null> {
  return await storage.getItem(COACH_INSIGHT_KEY, null);
}


