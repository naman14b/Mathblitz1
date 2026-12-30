import { useSyncExternalStore } from "react";
import { storage } from "@/src/utils/storage";
import { localDateString } from "@/src/utils/dates";
import { applyQuestEvent, createQuestDay, isChestReady, QUEST_CHEST_TOKENS, QUEST_GROUPS, QuestDay, QuestEvent, questsOf } from "./quests";
import { recordPlay } from "./collectionStore";
import type { AgeGroupId } from "./types";

const QUESTS_KEY = "funganit.quests.v1";

let today: QuestDay | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function update(next: QuestDay) {
  if (next === today) return;
  today = next;
  listeners.forEach((listener) => listener());
  void storage.setItem(QUESTS_KEY, next);
}

/** Loads the saved quests once, and deals new ones when the date has changed. */
async function currentDay(age?: AgeGroupId | null): Promise<QuestDay> {
  loading ??= storage.getItem<QuestDay | null>(QUESTS_KEY, null).then((saved) => {
    if (saved && Array.isArray(saved.questIds) && questsOf(saved).length === QUEST_GROUPS.length) today = saved;
  });
  await loading;
  const date = localDateString();
  if (today?.date !== date) update(createQuestDay(date, age ?? today?.age ?? null));
  else listeners.forEach((listener) => listener());
  return today!;
}

export async function refreshQuests(age: AgeGroupId | null): Promise<void> {
  await currentDay(age);
}

export async function recordQuestEvent(event: QuestEvent): Promise<void> {
  if (event.type !== "combo" && !(event.type === "blitz" && event.correct === 0)) void recordPlay(event.type);
  update(applyQuestEvent(await currentDay(), event));
}

/** Marks today's chest as opened. Returns the tokens to grant, or 0 if it can't be opened. */
export async function openQuestChest(): Promise<number> {
  const day = await currentDay();
  if (!isChestReady(day)) return 0;
  update({ ...day, chestOpened: true });
  return QUEST_CHEST_TOKENS;
}

export async function clearQuests(): Promise<void> {
  today = null;
  loading = null;
  listeners.forEach((listener) => listener());
  await storage.removeItem(QUESTS_KEY);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useQuestDay(): QuestDay | null {
  return useSyncExternalStore(subscribe, () => today, () => today);
}
