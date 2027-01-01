import { useSyncExternalStore } from "react";
import { storage } from "@/src/utils/storage";
import { coverMissedDay, FreezeState, lostStreakOf, mondayOf, noteLostStreak, rescueStreak, UNUSED_FREEZE } from "./streakFreeze";
import type { LocalProfile } from "./types";

const FREEZE_KEY = "funganit.streak_freeze.v1";

let state: FreezeState | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function update(next: FreezeState) {
  state = next;
  listeners.forEach((listener) => listener());
}

export async function loadStreakFreeze(): Promise<void> {
  loading ??= storage.getItem<FreezeState | null>(FREEZE_KEY, null).then((saved) => update({ ...UNUSED_FREEZE, ...saved }));
  await loading;
}

/** Returns the same profile object when there is nothing to cover. */
export function applyStreakFreeze(profile: LocalProfile): LocalProfile {
  if (!state) return profile;
  const covered = coverMissedDay(profile, state);
  const next = covered ? covered.freeze : noteLostStreak(profile, state);
  if (next !== state) {
    update(next);
    void storage.setItem(FREEZE_KEY, next);
  }
  return covered ? covered.profile : profile;
}

/** Brings back today's lost streak. Returns the same profile object when there is none. */
export function applyStreakRescue(profile: LocalProfile): LocalProfile {
  const rescued = state && rescueStreak(profile, state);
  if (!rescued) return profile;
  update(rescued.freeze);
  void storage.setItem(FREEZE_KEY, rescued.freeze);
  return rescued.profile;
}

export function dismissFreezeMessage(): void {
  if (!state) return;
  update({ ...state, unseenStreak: null });
  void storage.setItem(FREEZE_KEY, state);
}

export async function clearStreakFreeze(): Promise<void> {
  update(UNUSED_FREEZE);
  await storage.removeItem(FREEZE_KEY);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useStreakFreeze(): { ready: boolean; unseenStreak: number | null } {
  const saved = useSyncExternalStore(subscribe, () => state, () => state);
  const current = saved ?? UNUSED_FREEZE;
  return { ready: current.usedWeek !== mondayOf(new Date()), unseenStreak: current.unseenStreak };
}

/** The streak an ad can bring back today, or null. */
export function useLostStreak(): number | null {
  const saved = useSyncExternalStore(subscribe, () => state, () => state);
  return saved && lostStreakOf(saved);
}
