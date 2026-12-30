import { aiCoachApi } from "@/src/api/aiCoach";
import { getPlayerId } from "./playerId";
import { saveAttempts } from "./storage";
import { LocalProfile, QuestionAttempt } from "./types";

/** Milliseconds since `startedAt`, a Date.now() value. */
export function elapsedMs(startedAt: number): number {
  return Date.now() - startedAt;
}

/** Saves a round's answers for the Coach, on the device and on the server. */
export function recordForCoach(profile: LocalProfile, attempts: QuestionAttempt[], gameMode: string): void {
  if (attempts.length === 0) return;
  saveAttempts(attempts).catch(() => {});
  aiCoachApi
    .recordAttempts(getPlayerId(), attempts, gameMode, profile.playerName || "Player")
    .catch(() => {});
}
