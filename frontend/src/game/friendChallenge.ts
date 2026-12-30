import { createAgeQuestions, ExtendedChallengeQuestion } from "./challenges";
import { withSeed } from "./engine";
import type { AgeGroupId } from "./types";

export const FRIEND_QUESTIONS = 10;

export type FriendResult = { score: number; seconds: number };
export type FriendGame = { age: AgeGroupId; seed: number };

// The code itself holds the game and the result, so it needs no server and no names.
// Both phones must make the same questions from it: raise CODE_VERSION (up to 3) when a
// change to the question maker changes them. scripts/check-extras.ts notices that.
const CODE_VERSION = 0;
const AGES: AgeGroupId[] = ["6-7", "8-10", "11-13", "14-16", "17-20", "21+"];
const SEEDS = 2 ** 17;
const MAX_SECONDS = 511;
const LETTERS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // No 0, 1, I or O, which look alike
const CODE_LENGTH = 8;

export const newFriendGame = (age: AgeGroupId): FriendGame => ({ age, seed: Math.floor(Math.random() * SEEDS) });

export const friendGameKey = ({ age, seed }: FriendGame) => `${age}:${seed}`;

export function friendQuestions({ age, seed }: FriendGame): ExtendedChallengeQuestion[] {
  return withSeed(seed, () => createAgeQuestions("3-day", FRIEND_QUESTIONS, age, "standard"));
}

const checkDigit = (digits: number[]) => digits.reduce((sum, digit, i) => sum + digit * (2 * i + 1), 7) % 32;

export function encodeFriendCode({ age, seed }: FriendGame, { score, seconds }: FriendResult): string {
  // 35 bits, which is more than JavaScript's bit operators can hold
  let value = CODE_VERSION;
  value = value * 8 + AGES.indexOf(age);
  value = value * SEEDS + seed;
  value = value * 16 + score;
  value = value * 512 + Math.min(MAX_SECONDS, Math.round(seconds));
  const digits: number[] = [];
  for (let i = 1; i < CODE_LENGTH; i++) {
    digits.unshift(value % 32);
    value = Math.floor(value / 32);
  }
  const code = [...digits, checkDigit(digits)].map((digit) => LETTERS[digit]).join("");
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** Reads a typed code. Spaces, dashes and small letters are fine. */
export function decodeFriendCode(text: string): { game: FriendGame; result: FriendResult } | "invalid" | "other-version" {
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
  const age = AGES[take(8)];
  if (value !== CODE_VERSION) return "other-version";
  if (!age || score > FRIEND_QUESTIONS) return "invalid";
  return { game: { age, seed }, result: { score, seconds } };
}

/** Above 0 when `mine` wins. The same score goes to whoever was faster. */
export const compareFriendResults = (mine: FriendResult, theirs: FriendResult) =>
  mine.score - theirs.score || theirs.seconds - mine.seconds;
