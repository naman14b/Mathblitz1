import type { AgeGroupId } from "./types";

// Daily quest rules. The saved state is in questStore.ts.

export const QUEST_CHEST_TOKENS = 15;

export type QuestTarget = "blitz" | "daily" | "kingdom" | "sudoku" | "puzzle";

/** Something the player did that can move a quest forward. */
export type QuestEvent =
  | { type: "blitz"; correct: number }
  | { type: "daily" }
  | { type: "kingdom" }
  | { type: "sudoku" }
  | { type: "puzzle" }
  | { type: "combo"; count: number };

export type Quest = {
  id: string;
  emoji: string;
  title: string;
  goal: number;
  /** The mode its "Go" button opens. */
  target: QuestTarget;
  progress: (event: QuestEvent, current: number) => number;
};

const countOf = (type: QuestEvent["type"]) => (event: QuestEvent, current: number) =>
  event.type === type ? current + 1 : current;

// One quest is picked from each group a day, so the three are always in different modes.
// Every quest must be possible without spending tokens: level 1 of Sudoku and Maths
// Puzzles is free, and replays count.
export const QUEST_GROUPS: Quest[][] = [
  [
    { id: "blitz-play", emoji: "⏱️", title: "Finish a 60-second game", goal: 1, target: "blitz", progress: (e, n) => (e.type === "blitz" && e.correct > 0 ? n + 1 : n) },
    { id: "blitz-8", emoji: "🎯", title: "Get 8 right in one 60-second game", goal: 8, target: "blitz", progress: (e, n) => (e.type === "blitz" ? Math.max(n, e.correct) : n) },
    { id: "daily-win", emoji: "🏆", title: "Win the Daily Challenge", goal: 1, target: "daily", progress: countOf("daily") },
  ],
  [
    { id: "kingdom-1", emoji: "🏰", title: "Clear a Kingdom level", goal: 1, target: "kingdom", progress: countOf("kingdom") },
    { id: "kingdom-2", emoji: "👑", title: "Clear 2 Kingdom levels", goal: 2, target: "kingdom", progress: countOf("kingdom") },
  ],
  [
    { id: "puzzle-1", emoji: "🧩", title: "Solve a Maths Puzzle", goal: 1, target: "puzzle", progress: countOf("puzzle") },
    { id: "combo-5", emoji: "🔥", title: "Get 5 right in a row in any game", goal: 5, target: "blitz", progress: (e, n) => (e.type === "combo" ? Math.max(n, e.count) : n) },
    { id: "sudoku-1", emoji: "🔢", title: "Solve a Sudoku", goal: 1, target: "sudoku", progress: countOf("sudoku") },
  ],
];
const QUESTS = new Map(QUEST_GROUPS.flat().map((quest) => [quest.id, quest]));

// A full Sudoku is too long a daily goal for the youngest players
const TOO_LONG_FOR_YOUNGEST = new Set(["sudoku-1"]);

export type QuestDay = {
  date: string;
  age: AgeGroupId | null;
  questIds: string[];
  progress: Record<string, number>;
  chestOpened: boolean;
};

export function createQuestDay(date: string, age: AgeGroupId | null): QuestDay {
  const [year, month, day] = date.split("-").map(Number);
  const dayNumber = Math.round(Date.UTC(year, month - 1, day) / 86_400_000);
  const questIds = QUEST_GROUPS.map((group) => {
    const pool = age === "6-7" ? group.filter((quest) => !TOO_LONG_FOR_YOUNGEST.has(quest.id)) : group;
    return pool[dayNumber % pool.length].id;
  });
  return { date, age, questIds, progress: {}, chestOpened: false };
}

export function applyQuestEvent(day: QuestDay, event: QuestEvent): QuestDay {
  const progress = { ...day.progress };
  let changed = false;
  for (const quest of questsOf(day)) {
    const before = progress[quest.id] ?? 0;
    const after = Math.min(quest.goal, quest.progress(event, before));
    if (after !== before) {
      progress[quest.id] = after;
      changed = true;
    }
  }
  return changed ? { ...day, progress } : day;
}

export function questsOf(day: QuestDay): Quest[] {
  return day.questIds.map((id) => QUESTS.get(id)).filter((quest): quest is Quest => !!quest);
}

export function questsDone(day: QuestDay): number {
  return questsOf(day).filter((quest) => (day.progress[quest.id] ?? 0) >= quest.goal).length;
}

export function isChestReady(day: QuestDay): boolean {
  return !day.chestOpened && questsDone(day) === day.questIds.length;
}
