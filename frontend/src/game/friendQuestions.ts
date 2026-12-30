import type { ExtendedChallengeQuestion } from "./challenges";
import { rand, shuffle } from "./engine";
import type { AgeGroupId } from "./types";

export type FriendLevel = "easy" | "medium" | "hard";
export const FRIEND_LEVELS: { id: FriendLevel; label: string }[] = [
  { id: "easy", label: "Easy" },
  { id: "medium", label: "Medium" },
  { id: "hard", label: "Hard" },
];

type Made = { prompt: string; answer: number; topic: string; subtopic: string };

const pick = <T,>(items: T[]) => items[rand(0, items.length - 1)];

const add = (min: number, max: number): Made => {
  const [a, b] = [rand(min, max), rand(min, max)];
  return { prompt: `${a} + ${b} = ?`, answer: a + b, topic: "arithmetic", subtopic: "addition" };
};
const subtract = (min: number, max: number): Made => {
  const [b, answer] = [rand(min, max), rand(1, max)];
  return { prompt: `${b + answer} − ${b} = ?`, answer, topic: "arithmetic", subtopic: "subtraction" };
};
const multiply = (a: number, b: number): Made => ({ prompt: `${a} × ${b} = ?`, answer: a * b, topic: "arithmetic", subtopic: "multiplication" });
const divide = (answer: number, by: number): Made => ({ prompt: `${answer * by} ÷ ${by} = ?`, answer, topic: "arithmetic", subtopic: "division" });
const percent = (rate: number, base: number): Made => ({ prompt: `${rate}% of ${base} = ?`, answer: (rate * base) / 100, topic: "percentages", subtopic: "conversion" });
const mixed = (prompt: string, answer: number): Made => ({ prompt, answer, topic: "arithmetic", subtopic: "multiplication" });
const equation = (prompt: string, answer: number): Made => ({ prompt, answer, topic: "algebra", subtopic: "linear_equations" });

// From the easiest questions to the hardest. Every answer is a whole number.
const STEPS: (() => Made)[][] = [
  // Up to 10
  [() => add(1, 5), () => subtract(1, 5)],
  // Up to 20
  [() => add(3, 10), () => subtract(3, 10)],
  // Up to 60
  [() => add(11, 30), () => subtract(11, 30)],
  // First times tables
  [() => add(15, 50), () => subtract(12, 45), () => multiply(rand(2, 10), pick([2, 3, 4, 5, 10]))],
  // All times tables
  [() => add(35, 99), () => multiply(rand(3, 12), rand(4, 12)), () => divide(rand(3, 12), rand(3, 10))],
  // Bigger numbers
  [() => add(120, 480), () => subtract(110, 450), () => multiply(rand(13, 49), rand(3, 9)), () => divide(rand(12, 30), rand(3, 9))],
  // Percentages and two steps
  [
    () => percent(pick([10, 20, 25, 50, 75]), 20 * rand(2, 20)),
    () => multiply(rand(12, 25), rand(11, 19)),
    () => {
      const [a, b, c] = [rand(4, 12), rand(6, 15), rand(11, 60)];
      return mixed(`${a} × ${b} + ${c} = ?`, a * b + c);
    },
  ],
  // Equations and squares
  [
    () => {
      const [a, x, c] = [rand(3, 9), rand(4, 18), rand(5, 40)];
      return equation(`If ${a}x + ${c} = ${a * x + c}, x = ?`, x);
    },
    () => {
      const a = rand(12, 25);
      return mixed(`${a}² = ?`, a * a);
    },
    () => percent(pick([5, 15, 35, 45, 60]), 20 * rand(3, 25)),
  ],
  // Several steps
  [
    () => {
      const [extra, c, x, d] = [rand(2, 6), rand(2, 5), rand(5, 20), rand(3, 20)];
      // (c + extra)x + d = cx + total
      return equation(`If ${c + extra}x + ${d} = ${c}x + ${extra * x + d}, x = ?`, x);
    },
    () => {
      const [a, b, c, d] = [rand(11, 19), rand(12, 30), rand(3, 11), rand(20, 90)];
      return mixed(`${a} × (${b} − ${c}) + ${d} = ?`, a * (b - c) + d);
    },
    () => {
      const [a, b] = [rand(13, 25), rand(5, 12)];
      return mixed(`${a}² − ${b}² = ?`, a * a - b * b);
    },
  ],
];

// The step where "Easy" starts. Medium is one step up and Hard two.
const FIRST_STEP: Record<AgeGroupId, number> = { "6-7": 0, "8-10": 3, "11-13": 4, "14-16": 5, "17-20": 6, "21+": 6 };

function optionsFor(answer: number): string[] {
  const values = new Set([answer]);
  const spread = Math.max(4, Math.min(20, Math.round(answer / 8)));
  while (values.size < 4) {
    // A mistake with the tens is easy to make in big sums
    const slip = answer > 40 && rand(0, 2) === 0 ? 10 : rand(1, spread);
    const wrong = answer + (rand(0, 1) ? slip : -slip);
    if (wrong >= 0) values.add(wrong);
  }
  return shuffle([...values]).map(String);
}

/** `count` different questions for this age and level. */
export function makeFriendQuestions(age: AgeGroupId, level: FriendLevel, count: number): ExtendedChallengeQuestion[] {
  const step = FIRST_STEP[age] + FRIEND_LEVELS.findIndex(({ id }) => id === level);
  const makers = STEPS[step];
  const seen = new Set<string>();
  const questions: ExtendedChallengeQuestion[] = [];
  while (questions.length < count) {
    // Every kind of question comes up equally often
    const made = makers[questions.length % makers.length]();
    if (seen.has(made.prompt)) continue;
    seen.add(made.prompt);
    questions.push({
      id: `friend-${made.prompt}`,
      tier: "3-day",
      prompt: made.prompt,
      options: optionsFor(made.answer),
      correct_answer: String(made.answer),
      time_limit_seconds: step >= 8 ? 40 : step >= 5 ? 30 : 15,
      active: true,
      mode: "standard",
      topic: made.topic,
      subtopic: made.subtopic,
    });
  }
  return shuffle(questions);
}
