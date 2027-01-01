import { useEffect, useSyncExternalStore } from "react";
import { localDateString } from "@/src/utils/dates";
import { storage } from "@/src/utils/storage";
import { addAnswers, addGame, Answer, PracticeDay } from "./practiceReport";

// Two weeks of practice totals for the parent report. They stay on the phone.

const LOG_KEY = "funganit.practice.v1";

let days: PracticeDay[] = [];
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function show(next: PracticeDay[]) {
  days = next;
  listeners.forEach((listener) => listener());
}

function load(): Promise<void> {
  loading ??= storage.getItem<PracticeDay[] | null>(LOG_KEY, null).then((saved) => {
    if (Array.isArray(saved)) show(saved);
  });
  return loading;
}

async function change(next: (days: PracticeDay[], today: string) => PracticeDay[]): Promise<void> {
  const today = localDateString(); // The day the game ended, even if loading takes a moment
  await load();
  show(next(days, today));
  await storage.setItem(LOG_KEY, days);
}

export function logGame(): void {
  void change(addGame);
}

export function logAnswers(answers: Answer[]): void {
  void change((current, today) => addAnswers(current, answers, today));
}

export async function clearPracticeLog(): Promise<void> {
  await load();
  show([]);
  await storage.removeItem(LOG_KEY);
}

export function usePracticeDays(): PracticeDay[] {
  useEffect(() => void load(), []);
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => days,
    () => days,
  );
}
