import { localDateString } from "../utils/dates";

// The weekly report for parents. The saved days are in practiceLog.ts.

export type Skill = "addition" | "subtraction" | "multiplication" | "division" | "fractions" | "percentages" | "algebra" | "mixed";

export const SKILL_NAMES: Record<Skill, string> = {
  addition: "Addition",
  subtraction: "Subtraction",
  multiplication: "Multiplication",
  division: "Division",
  fractions: "Fractions and decimals",
  percentages: "Percentages and ratios",
  algebra: "Algebra",
  mixed: "Mixed problems",
};

const TIPS: Record<Skill, string> = {
  addition: "Add up prices together while shopping.",
  subtraction: "Work out the change together when you pay for something.",
  multiplication: "Practise one times table a day, for 2 minutes.",
  division: "Share out snacks equally, and ask how many each person gets.",
  fractions: "Cut a roti or pizza into equal parts, and name each part.",
  percentages: "Work out the discount together on a sale price.",
  algebra: "Play \"I'm thinking of a number\" and find the missing number together.",
  mixed: "Read the problem aloud together before solving it.",
};

export type Answer = { topic?: string; subtopic?: string; is_correct?: boolean; response_time_ms?: number };
type Count = { answered: number; right: number };
export type PracticeDay = Count & { date: string; games: number; ms: number; skills: Partial<Record<Skill, Count>> };

/** This week and the one before it. */
export const DAYS_KEPT = 14;
/** A phone put down in the middle of a question isn't practice time. */
const MAX_ANSWER_MS = 60_000;
/** Fewer answers than this say little about a skill. */
const MIN_ANSWERS = 5;
const WEAK_BELOW = 80;

const KEYWORDS: [Skill, RegExp][] = [
  ["percentages", /percent|(^|_)ratio|proportion/],
  ["fractions", /fraction|decimal/],
  ["algebra", /algebra|equation|exponent|power|root|indices/],
  ["multiplication", /multipl|times|table/],
  ["division", /divi/],
  ["subtraction", /subtract/],
  ["addition", /addition|adding/],
];

/** The subtopic says more than the topic, which is often just "arithmetic". */
export function skillOf({ topic = "", subtopic = "" }: Answer): Skill {
  for (const text of [subtopic.toLowerCase(), topic.toLowerCase()]) {
    const found = KEYWORDS.filter(([, words]) => words.test(text));
    // "addition_subtraction" is neither one nor the other
    if (found.length > 1 && found[0][0] === "subtraction") continue;
    if (found.length > 0) return found[0][0];
  }
  return "mixed";
}

const emptyDay = (date: string): PracticeDay => ({ date, games: 0, answered: 0, right: 0, ms: 0, skills: {} });

function changeToday(days: PracticeDay[], today: string, change: (day: PracticeDay) => PracticeDay): PracticeDay[] {
  const before = days.filter(({ date }) => date !== today);
  return [...before, change(days.find(({ date }) => date === today) ?? emptyDay(today))]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-DAYS_KEPT);
}

export const addGame = (days: PracticeDay[], today: string) => changeToday(days, today, (day) => ({ ...day, games: day.games + 1 }));

/** Adds a finished round, won or lost. */
export function addAnswers(days: PracticeDay[], answers: Answer[], today: string): PracticeDay[] {
  return changeToday(days, today, (day) =>
    answers.reduce<PracticeDay>((sum, answer) => {
      const right = answer.is_correct ? 1 : 0;
      const skill = skillOf(answer);
      const count = sum.skills[skill] ?? { answered: 0, right: 0 };
      return {
        ...sum,
        answered: sum.answered + 1,
        right: sum.right + right,
        ms: sum.ms + Math.min(Math.max(0, answer.response_time_ms ?? 0), MAX_ANSWER_MS),
        skills: { ...sum.skills, [skill]: { answered: count.answered + 1, right: count.right + right } },
      };
    }, { ...day, games: day.games + 1 }),
  );
}

export const percentRight = ({ answered, right }: Count): number | null => (answered === 0 ? null : Math.round((right / answered) * 100));

function datesBack(now: Date, from: number): string[] {
  return Array.from({ length: 7 }, (_, i) => localDateString(new Date(now.getFullYear(), now.getMonth(), now.getDate() - from - 6 + i)));
}

function total(days: PracticeDay[], dates: string[]) {
  const sum = { daysPlayed: 0, games: 0, answered: 0, right: 0, ms: 0 };
  for (const day of days) {
    if (!dates.includes(day.date)) continue;
    sum.daysPlayed += 1;
    for (const key of ["games", "answered", "right", "ms"] as const) sum[key] += day[key];
  }
  return sum;
}

export type Report = ReturnType<typeof makeReport>;

/** The last 7 days, today included, next to the 7 days before them. */
export function makeReport(days: PracticeDay[], now: Date = new Date()) {
  const dates = datesBack(now, 0);
  const week = days.filter(({ date }) => dates.includes(date));
  const skills = (Object.keys(SKILL_NAMES) as Skill[])
    .map((skill) => {
      const count = { answered: 0, right: 0 };
      for (const day of week) {
        count.answered += day.skills[skill]?.answered ?? 0;
        count.right += day.skills[skill]?.right ?? 0;
      }
      return { skill, name: SKILL_NAMES[skill], ...count, percent: percentRight(count) ?? 0 };
    })
    .filter(({ answered }) => answered > 0)
    .sort((a, b) => b.percent - a.percent || b.answered - a.answered);
  const known = skills.filter(({ answered }) => answered >= MIN_ANSWERS);
  const weakest = known.length > 0 ? known[known.length - 1] : null;
  const practise = weakest && weakest.percent < WEAK_BELOW ? { ...weakest, tip: TIPS[weakest.skill] } : null;
  const best = known.length > 0 && known[0].percent >= WEAK_BELOW ? known[0] : null;
  return {
    days: dates.map((date) => ({ date, played: week.some((day) => day.date === date) })),
    thisWeek: total(days, dates),
    lastWeek: total(days, datesBack(now, 7)),
    skills,
    best,
    practise,
  };
}

export const minutes = (ms: number) => (ms > 0 ? Math.max(1, Math.round(ms / 60_000)) : 0);

/** The report as a message, to send to the other parent or a teacher. */
export function reportText(report: Report, name: string): string {
  const { thisWeek, best, practise } = report;
  return [
    `${name}'s maths week on FunGanit`,
    `Played on ${thisWeek.daysPlayed} of 7 days`,
    `${thisWeek.answered} questions, ${percentRight(thisWeek) ?? 0}% right, ${minutes(thisWeek.ms)} min of answering`,
    best && `Going well: ${best.name} (${best.percent}%)`,
    practise && `To practise: ${practise.name} (${practise.percent}%). ${practise.tip}`,
  ]
    .filter(Boolean)
    .join("\n");
}
