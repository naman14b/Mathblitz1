/** Hours a player can choose for the daily reminder: 7 AM to 9 PM. */
export const FIRST_REMINDER_HOUR = 7;
export const LAST_REMINDER_HOUR = 21;
export const DEFAULT_REMINDER_HOUR = 17;

/** Reminders stop after this many days away, so the app never keeps nagging. */
const DAYS_AHEAD = 7;

const MESSAGES = [
  { title: "Your daily gift is ready 🎁", body: "Open FunGanit to collect your tokens." },
  { title: "60 seconds of maths? ⏱️", body: "See if you can beat your best score today." },
  { title: "A new Daily Challenge is here 🏆", body: "Ten quick questions are waiting for you." },
  { title: "Puzzle time 🧩", body: "Try a Sudoku or a Maths Puzzle today." },
];

export type PlannedReminder = { date: Date; title: string; body: string };

/** One reminder a day for the next week, leaving out today if they already played or the time has passed. */
export function planReminders(hour: number, playedToday: boolean, now: Date = new Date()): PlannedReminder[] {
  const plan: PlannedReminder[] = [];
  for (let ahead = 0; ahead <= DAYS_AHEAD; ahead++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead, hour);
    if (date <= now || (ahead === 0 && playedToday)) continue;
    plan.push({ date, ...MESSAGES[date.getDate() % MESSAGES.length] });
  }
  return plan.slice(0, DAYS_AHEAD);
}

export function formatHour(hour: number): string {
  return `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`;
}
