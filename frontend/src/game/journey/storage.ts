/**
 * FunGanit Kingdom - Local Storage & Offline Progression Synchronization
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import { PlayerJourneyState, LevelResultData, StarRating, WorldId } from "./types";
import { getWorldForLevel, getLevelDef } from "./worlds";
import { BACKEND_URL } from "@/src/api/backend";
import { getPlayerId, isDevicePlayerId } from "@/src/game/playerId";
import { localDateString, yesterdayDateString } from "@/src/utils/dates";

const JOURNEY_STATE_STORAGE_KEY = "mathblitz_journey_state_v1";
const JOURNEY_SYNC_QUEUE_KEY = "mathblitz_journey_sync_queue_v1";

const getTodayDateStr = () => localDateString();

const getMondayDateStr = () => {
  const d = new Date();
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.setDate(diff));
  return localDateString(monday);
};

export const DEFAULT_JOURNEY_STATE: PlayerJourneyState = {
  currentLevel: 1,
  highestUnlockedLevel: 1,
  completedLevels: {},
  starsByLevel: {},
  bestScoresByLevel: {},
  bestTimesByLevel: {},
  attemptCountsByLevel: {},
  totalStars: 0,
  unlockedWorlds: {
    number_forest: true,
  },
  dailyJourney: {
    date: getTodayDateStr(),
    completedLevelIds: [],
    targetLevelsCount: 3,
    isClaimed: false,
    rewardXp: 100,
    rewardTokens: 20,
    currentStreak: 0,
    longestStreak: 0,
    lastQualifyingDate: null,
  },
  weeklyJourney: {
    weekStartDate: getMondayDateStr(),
    completedLevelsCount: 0,
    targetLevelsCount: 20,
    isClaimed: false,
    rewardXp: 500,
    rewardTokens: 100,
  },
};

// A deep copy, because play changes the nested objects
function createDefaultJourneyState(): PlayerJourneyState {
  return JSON.parse(JSON.stringify(DEFAULT_JOURNEY_STATE));
}

let inMemoryJourneyState: PlayerJourneyState | null = null;

export function getCachedJourneyState(): PlayerJourneyState | null {
  return inMemoryJourneyState;
}

export function setCachedJourneyState(state: PlayerJourneyState): void {
  inMemoryJourneyState = state;
}

export async function loadJourneyState(): Promise<PlayerJourneyState> {
  const today = getTodayDateStr();
  const thisMonday = getMondayDateStr();

  // Fast-path: return cached in-memory state when still valid for today & this week
  if (
    inMemoryJourneyState &&
    inMemoryJourneyState.dailyJourney?.date === today &&
    inMemoryJourneyState.weeklyJourney?.weekStartDate === thisMonday
  ) {
    return inMemoryJourneyState;
  }

  try {
    const raw = await AsyncStorage.getItem(JOURNEY_STATE_STORAGE_KEY);
    if (!raw) {
      const defaultState = createDefaultJourneyState();
      inMemoryJourneyState = defaultState;
      return defaultState;
    }
    const state: PlayerJourneyState = JSON.parse(raw);

    // Refresh daily quest if date changed
    if (state.dailyJourney.date !== today) {
      const yesterday = yesterdayDateString();
      const streakKept = state.dailyJourney.lastQualifyingDate === yesterday;

      state.dailyJourney = {
        date: today,
        completedLevelIds: [],
        targetLevelsCount: 3,
        isClaimed: false,
        rewardXp: 100,
        rewardTokens: 20,
        currentStreak: streakKept ? state.dailyJourney.currentStreak : 0,
        longestStreak: state.dailyJourney.longestStreak,
        lastQualifyingDate: state.dailyJourney.lastQualifyingDate,
      };
    }

    // Refresh weekly quest if monday date changed
    if (state.weeklyJourney.weekStartDate !== thisMonday) {
      state.weeklyJourney = {
        weekStartDate: thisMonday,
        completedLevelsCount: 0,
        targetLevelsCount: 20,
        isClaimed: false,
        rewardXp: 500,
        rewardTokens: 100,
      };
    }

    inMemoryJourneyState = state;
    return state;
  } catch {
    const defaultState = createDefaultJourneyState();
    inMemoryJourneyState = defaultState;
    return defaultState;
  }
}

export async function saveJourneyState(state: PlayerJourneyState): Promise<void> {
  inMemoryJourneyState = state;
  try {
    await AsyncStorage.setItem(JOURNEY_STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

/** Clears all Kingdom progress on this device. */
export async function resetJourneyState(): Promise<void> {
  inMemoryJourneyState = null;
  try {
    await AsyncStorage.multiRemove([JOURNEY_STATE_STORAGE_KEY, JOURNEY_SYNC_QUEUE_KEY]);
  } catch {}
}

export interface LevelSubmissionPayload {
  submissionId: string;
  playerId: string;
  levelId: number;
  worldId: string;
  score: number;
  stars: number;
  correctCount: number;
  totalCount: number;
  timeTakenSeconds: number;
  accuracy: number;
  completedAt: string;
}

/** Share of answers that must be right to clear a level. */
export const LEVEL_CLEAR_ACCURACY = 0.75;

/**
 * Scores a 60-second Blitz as a Kingdom speed gate level.
 * Accuracy is measured over at least the level's own number of questions, so one
 * lucky answer can't clear it. Time is the pace for that many questions, which keeps
 * the level's three-star time limit meaningful.
 */
export async function submitSpeedGateResult(
  playerId: string,
  levelId: number,
  blitz: { score: number; correct: number; answered: number }
) {
  const { questionCount } = getLevelDef(levelId);
  const totalQuestions = Math.max(blitz.answered, questionCount);
  const { resultData, xpDelta, tokensDelta } = await submitLocalLevelResult(playerId, {
    levelId,
    score: blitz.score,
    correctAnswers: blitz.correct,
    totalQuestions,
    timeTakenSeconds: Math.round((60 * questionCount) / totalQuestions),
  });
  return {
    cleared: resultData.completed,
    correctNeeded: Math.ceil(questionCount * LEVEL_CLEAR_ACCURACY),
    xpDelta,
    tokensDelta,
  };
}

export async function submitLocalLevelResult(
  playerId: string,
  result: {
    levelId: number;
    score: number;
    correctAnswers: number;
    totalQuestions: number;
    timeTakenSeconds: number;
  }
): Promise<{
  state: PlayerJourneyState;
  resultData: LevelResultData;
  xpDelta: number;
  tokensDelta: number;
}> {
  const state = await loadJourneyState();
  const levelDef = getLevelDef(result.levelId);
  const world = getWorldForLevel(result.levelId);

  const accuracy = result.totalQuestions > 0 ? result.correctAnswers / result.totalQuestions : 0;
  const isCompleted = accuracy >= LEVEL_CLEAR_ACCURACY; // At least 75% accuracy to clear level

  // Star calculation
  let stars: StarRating = 0;
  if (isCompleted) {
    stars = 1;
    if (accuracy >= levelDef.starThresholds.twoStarMinAccuracy) {
      stars = 2;
    }
    if (
      accuracy >= levelDef.starThresholds.threeStarMinAccuracy &&
      (!levelDef.starThresholds.threeStarMaxTimeSeconds || result.timeTakenSeconds <= levelDef.starThresholds.threeStarMaxTimeSeconds)
    ) {
      stars = 3;
    }
  }

  const prevStars = state.starsByLevel[result.levelId] || 0;
  const isFirstCompletion = !state.completedLevels[result.levelId] && isCompleted;
  const isNewBestScore = result.score > (state.bestScoresByLevel[result.levelId] || 0);
  const isNewBestTime = !state.bestTimesByLevel[result.levelId] || result.timeTakenSeconds < state.bestTimesByLevel[result.levelId];

  let xpDelta = 0;
  let tokensDelta = 0;

  if (isCompleted) {
    state.completedLevels[result.levelId] = true;
    state.starsByLevel[result.levelId] = Math.max(prevStars, stars) as StarRating;

    if (isNewBestScore) state.bestScoresByLevel[result.levelId] = result.score;
    if (isNewBestTime) state.bestTimesByLevel[result.levelId] = result.timeTakenSeconds;

    // First time clear rewards
    if (isFirstCompletion) {
      xpDelta += levelDef.rewardXp;
      tokensDelta += levelDef.rewardTokens;
    } else {
      // Replay fractional XP
      xpDelta += Math.floor(levelDef.rewardXp * 0.25);
    }

    // Star improvement bonus
    if (stars > prevStars) {
      tokensDelta += (stars - prevStars) * 2;
    }

    // Level progression
    let unlockedNextLevel = false;
    let unlockedNextWorld = false;

    if (result.levelId === state.highestUnlockedLevel) {
      state.highestUnlockedLevel = result.levelId + 1;
      state.currentLevel = state.highestUnlockedLevel;
      unlockedNextLevel = true;
    }

    // Boss victory unlocks next world
    if (levelDef.levelType === "boss" && stars >= 1) {
      const nextWorld = getWorldForLevel(result.levelId + 1);
      if (!state.unlockedWorlds[nextWorld.id]) {
        state.unlockedWorlds[nextWorld.id] = true;
        unlockedNextWorld = true;
      }
    }

    // Update Daily Journey
    if (!state.dailyJourney.completedLevelIds.includes(result.levelId)) {
      state.dailyJourney.completedLevelIds.push(result.levelId);
      if (
        state.dailyJourney.completedLevelIds.length >= state.dailyJourney.targetLevelsCount &&
        !state.dailyJourney.isClaimed
      ) {
        state.dailyJourney.isClaimed = true;
        state.dailyJourney.currentStreak += 1;
        state.dailyJourney.longestStreak = Math.max(state.dailyJourney.longestStreak, state.dailyJourney.currentStreak);
        state.dailyJourney.lastQualifyingDate = state.dailyJourney.date;
        xpDelta += state.dailyJourney.rewardXp;
        tokensDelta += state.dailyJourney.rewardTokens;
      }
    }

    // Update Weekly Journey
    state.weeklyJourney.completedLevelsCount += 1;
    if (
      state.weeklyJourney.completedLevelsCount >= state.weeklyJourney.targetLevelsCount &&
      !state.weeklyJourney.isClaimed
    ) {
      state.weeklyJourney.isClaimed = true;
      xpDelta += state.weeklyJourney.rewardXp;
      tokensDelta += state.weeklyJourney.rewardTokens;
    }

    // Recalculate total stars
    state.totalStars = Object.values(state.starsByLevel).reduce((acc: number, s: StarRating) => acc + s, 0);
    state.lastPlayedLevelId = result.levelId;

    await saveJourneyState(state);

    // Queue for backend sync
    const submissionId = `sub_${playerId}_${result.levelId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const payload: LevelSubmissionPayload = {
      submissionId,
      playerId,
      levelId: result.levelId,
      worldId: world.id,
      score: result.score,
      stars,
      correctCount: result.correctAnswers,
      totalCount: result.totalQuestions,
      timeTakenSeconds: result.timeTakenSeconds,
      accuracy,
      completedAt: new Date().toISOString(),
    };
    await queueJourneySubmission(payload);
    syncPendingJourneySubmissions().catch(() => {});

    const resultData: LevelResultData = {
      levelId: result.levelId,
      worldId: world.id,
      completed: true,
      score: result.score,
      stars,
      correctAnswers: result.correctAnswers,
      totalQuestions: result.totalQuestions,
      timeTakenSeconds: result.timeTakenSeconds,
      accuracy,
      xpEarned: xpDelta,
      tokensEarned: tokensDelta,
      isReplay: !isFirstCompletion,
      isNewBestScore,
      isNewBestTime,
      isFirstCompletion,
      unlockedNextLevel,
      unlockedNextWorld,
    };

    return { state, resultData, xpDelta, tokensDelta };
  } else {
    // Level failed
    const resultData: LevelResultData = {
      levelId: result.levelId,
      worldId: world.id,
      completed: false,
      score: result.score,
      stars: 0,
      correctAnswers: result.correctAnswers,
      totalQuestions: result.totalQuestions,
      timeTakenSeconds: result.timeTakenSeconds,
      accuracy,
      xpEarned: 0,
      tokensEarned: 0,
      isReplay: false,
      isNewBestScore: false,
      isNewBestTime: false,
      isFirstCompletion: false,
      unlockedNextLevel: false,
      unlockedNextWorld: false,
    };
    return { state, resultData, xpDelta: 0, tokensDelta: 0 };
  }
}

// Adding and clearing both rewrite the whole queue, so they take turns
let queueWork: Promise<boolean> = Promise.resolve(true);
function updateSyncQueue(
  change: (list: LevelSubmissionPayload[]) => LevelSubmissionPayload[]
): Promise<boolean> {
  queueWork = queueWork.then(async () => {
    try {
      const raw = await AsyncStorage.getItem(JOURNEY_SYNC_QUEUE_KEY);
      await AsyncStorage.setItem(JOURNEY_SYNC_QUEUE_KEY, JSON.stringify(change(raw ? JSON.parse(raw) : [])));
      return true;
    } catch {
      return false;
    }
  });
  return queueWork;
}

export async function queueJourneySubmission(payload: LevelSubmissionPayload): Promise<void> {
  await updateSyncQueue((list) => [...list, payload]);
}

export async function getPendingJourneySubmissions(): Promise<LevelSubmissionPayload[]> {
  try {
    const raw = await AsyncStorage.getItem(JOURNEY_SYNC_QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/** Returns whether the queue was updated, so that a failed write can't cause endless resending. */
export async function clearSyncedJourneySubmissions(submissionIds: string[]): Promise<boolean> {
  return updateSyncQueue((list) => list.filter((s) => !submissionIds.includes(s.submissionId)));
}

let activeSync: Promise<number> | null = null;

/** Sends queued level results to the server. Results that can't be sent stay queued. */
export function syncPendingJourneySubmissions(): Promise<number> {
  if (!BACKEND_URL) return Promise.resolve(0);
  if (!activeSync) {
    activeSync = sendPendingSubmissions().finally(() => {
      activeSync = null;
    });
  }
  return activeSync;
}

async function sendPendingSubmissions(): Promise<number> {
  let sent = 0;
  // Results are sent in order, because each one can unlock the next level on the server.
  // Reading the queue again each time picks up levels finished in the meantime.
  for (;;) {
    const [item] = await getPendingJourneySubmissions();
    if (!item) return sent;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(`${BACKEND_URL}/api/journey/submit-level`, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submission_id: item.submissionId,
          // Older versions queued results under the player's name
          player_id: isDevicePlayerId(item.playerId) ? item.playerId : getPlayerId(),
          level_id: item.levelId,
          world_id: item.worldId,
          score: item.score,
          stars: item.stars,
          correct_count: item.correctCount,
          total_count: item.totalCount,
          time_taken_seconds: item.timeTakenSeconds,
          accuracy: item.accuracy,
        }),
      });
      // 422 means the server will never accept this result, so don't let it block the rest
      if (!res.ok && res.status !== 422) return sent;
      if (res.ok) sent += 1;
    } catch {
      return sent; // Offline or timed out: try again at the next level or app start
    } finally {
      clearTimeout(timeout);
    }

    if (!(await clearSyncedJourneySubmissions([item.submissionId]))) return sent;
  }
}
