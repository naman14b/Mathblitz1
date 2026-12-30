import type { ExtendedChallengeQuestion } from "./challenges";
import { withSeed } from "./engine";
import { FRIEND_LEVELS, FriendLevel, makeFriendQuestions } from "./friendQuestions";
import type { AgeGroupId } from "./types";

export const FRIEND_QUESTIONS = 10;

export type FriendResult = { score: number; seconds: number };
export type FriendGame = { age: AgeGroupId; level: FriendLevel; seed: number };

// The code itself holds the game, and the result once its sender has played, so it needs no server and no names.
// Both phones must make the same questions from it: raise CODE_VERSION (up to 3) when a
// change to the question maker changes them. scripts/check-extras.ts notices that.
const CODE_VERSION = 1;
const AGES: AgeGroupId[] = ["6-7", "8-10", "11-13", "14-16", "17-20", "21+"];
const SEEDS = 2 ** 15;
const NOT_PLAYED = 15; // In place of a score
const MAX_SECONDS = 511;
const LETTERS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // No 0, 1, I or O, which look alike
const CODE_LENGTH = 8;

export const newFriendGame = (age: AgeGroupId, level: FriendLevel): FriendGame => ({ age, level, seed: Math.floor(Math.random() * SEEDS) });

export const friendGameKey = ({ age, level, seed }: FriendGame) => `${age}:${level}:${seed}`;

export function friendQuestions({ age, level, seed }: FriendGame): ExtendedChallengeQuestion[] {
  return withSeed(seed, () => makeFriendQuestions(age, level, FRIEND_QUESTIONS));
}

const checkDigit = (digits: number[]) => digits.reduce((sum, digit, i) => sum + digit * (2 * i + 1), 7) % 32;

export function encodeFriendCode({ age, level, seed }: FriendGame, result: FriendResult | null): string {
  // 35 bits, which is more than JavaScript's bit operators can hold
  let value = CODE_VERSION;
  value = value * 8 + AGES.indexOf(age);
  value = value * 4 + FRIEND_LEVELS.findIndex(({ id }) => id === level);
  value = value * SEEDS + seed;
  value = value * 16 + (result?.score ?? NOT_PLAYED);
  value = value * 512 + Math.min(MAX_SECONDS, Math.round(result?.seconds ?? 0));
  const digits: number[] = [];
  for (let i = 1; i < CODE_LENGTH; i++) {
    digits.unshift(value % 32);
    value = Math.floor(value / 32);
  }
  const code = [...digits, checkDigit(digits)].map((digit) => LETTERS[digit]).join("");
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** Reads a typed code. Spaces, dashes and small letters are fine. `result` is null when the sender hasn't played yet. */
export function decodeFriendCode(text: string): { game: FriendGame; result: FriendResult | null } | "invalid" | "other-version" {
  const digits = [...text.toUpperCase().replace(/[^0-9A-Z]/g, "")].map((letter) => LETTERS.indexOf(letter));
  if (digits.length !== CODE_LENGTH || digits.includes(-1)) return "invalid";
  const check = digits.pop();
  if (check !== checkDigit(digits)) return "invalid";
  let value = digits.reduce((sum, digit) => sum * 32 + digit, 0);
  const take = (size: number) => {
    const part = value % size;
    value = Math.floor(value / size);
    return part;
  };
  const seconds = take(512);
  const score = take(16);
  const seed = take(SEEDS);
  const level = FRIEND_LEVELS[take(4)];
  const age = AGES[take(8)];
  if (value !== CODE_VERSION) return "other-version";
  if (!age || !level || (score > FRIEND_QUESTIONS && score !== NOT_PLAYED)) return "invalid";
  return { game: { age, level: level.id, seed }, result: score === NOT_PLAYED ? null : { score, seconds } };
}

/** Above 0 when `mine` wins. The same score goes to whoever was faster. */
export const compareFriendResults = (mine: FriendResult, theirs: FriendResult) =>
  mine.score - theirs.score || theirs.seconds - mine.seconds;
