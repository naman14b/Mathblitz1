import { useSyncExternalStore } from "react";
import { storage } from "@/src/utils/storage";
import { CHEST_TOKENS, GIFT_TOKENS, giftStatus, hasGift, HELPER_IDS, HelperId, Kingdom, NEW_KINGDOM, Prize, starChest, startKingdom } from "./kingdomRules";
import type { PlayerJourneyState } from "./types";

// The helpers and the chests of the Kingdom. Levels and stars stay in the journey state.

const KINGDOM_KEY = "funganit.kingdom.v1";

let state: Kingdom = NEW_KINGDOM;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function show(next: Kingdom) {
  state = next;
  listeners.forEach((listener) => listener());
}

function update(next: Kingdom) {
  if (next === state) return;
  show(next);
  void storage.setItem(KINGDOM_KEY, next);
}

export async function loadKingdom(journey?: PlayerJourneyState): Promise<void> {
  loading ??= storage.getItem<Partial<Kingdom> | null>(KINGDOM_KEY, null).then((saved) => {
    if (saved) show({ ...NEW_KINGDOM, ...saved, helpers: { ...NEW_KINGDOM.helpers, ...saved.helpers } });
  });
  await loading;
  if (journey) update(startKingdom(state, journey));
}

const addHelper = (helpers: Kingdom["helpers"], id: HelperId, change: number) => ({ ...helpers, [id]: Math.max(0, helpers[id] + change) });

export function addHelpers(id: HelperId, change: number): void {
  update({ ...state, helpers: addHelper(state.helpers, id, change) });
}

/** Opens a gift on the path. Returns what was inside, or null if it can't be opened. */
export function openGift(levelId: number, isCompleted: boolean): Prize | null {
  if (!hasGift(levelId) || giftStatus(state, levelId, isCompleted) !== "ready") return null;
  const helper = HELPER_IDS[(levelId / 5) % HELPER_IDS.length];
  update({ ...state, openedGifts: [...state.openedGifts, levelId], helpers: addHelper(state.helpers, helper, 1) });
  return { tokens: GIFT_TOKENS, helper };
}

export function openStarChest(totalStars: number): Prize | null {
  if (!starChest(state, totalStars).ready) return null;
  const helper = HELPER_IDS[state.starChests % HELPER_IDS.length];
  update({ ...state, starChests: state.starChests + 1, helpers: addHelper(state.helpers, helper, 1) });
  return { tokens: CHEST_TOKENS, helper };
}

export async function clearKingdom(): Promise<void> {
  show(NEW_KINGDOM);
  await storage.removeItem(KINGDOM_KEY);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useKingdom(): Kingdom {
  return useSyncExternalStore(subscribe, () => state, () => state);
}
