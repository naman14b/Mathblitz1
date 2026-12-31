import type { JourneyLevelDef, JourneyQuestion, LevelMode } from "./types";

// What the player does in each Kingdom level. Pop and Match use the sums below, which
// follow the realm's topic. Catch, Quiz and Boss use the question engine.

export const MODE_INFO: Record<LevelMode, { name: string; icon: string }> = {
  pop: { name: "Pop the bubbles", icon: "🫧" },
  match: { name: "Match the pairs", icon: "🧩" },
  catch: { name: "Catch the answer", icon: "🧺" },
  quiz: { name: "Quick quiz", icon: "✏️" },
  boss: { name: "Boss fight", icon: "👾" },
  gate: { name: "Speed gate", icon: "⚡" },
};

const CYCLE: LevelMode[] = ["pop", "match", "catch", "quiz"];

type ModeRules = { goal: number; seconds: number; threeStarSeconds: number };

const RULES: Record<"pop" | "match" | "catch" | "boss", ModeRules> = {
  pop: { goal: 8, seconds: 60, threeStarSeconds: 40 },
  match: { goal: 6, seconds: 75, threeStarSeconds: 45 },
  catch: { goal: 8, seconds: 90, threeStarSeconds: 70 },
  boss: { goal: 8, seconds: 80, threeStarSeconds: 60 },
};

/** Gives a level its mode, and the goal and time that go with it. */
export function withMode(level: JourneyLevelDef): JourneyLevelDef {
  const realm = Math.floor((level.id - 1) / 20);
  const mode: LevelMode =
    level.levelType === "boss" ? "boss" : level.levelType === "speed_gate" ? "gate" : CYCLE[(level.levelNumber - 1 + realm) % CYCLE.length];
  if (mode === "quiz" || mode === "gate") return { ...level, mode };
  const rules = RULES[mode];
  return {
    ...level,
    mode,
    questionCount: rules.goal,
    timeLimitSeconds: rules.seconds,
    starThresholds: { twoStarMinAccuracy: 0.85, threeStarMinAccuracy: 1, threeStarMaxTimeSeconds: rules.threeStarSeconds },
  };
}

/** In Pop and Match a mistake doesn't use up a turn: the player goes on until the goal is reached. */
export const playsToGoal = (mode: LevelMode) => mode === "pop" || mode === "match";

/** Share of answers that must be right to clear a level. */
export const LEVEL_CLEAR_ACCURACY = 0.75;

/** Turns a round into the right and total counts that decide the stars. */
export function scoreRound(mode: LevelMode, goal: number, right: number, mistakes: number): { correct: number; total: number } {
  if (!playsToGoal(mode)) return { correct: right, total: goal };
  // Reaching the goal always clears the level. Mistakes only cost stars.
  if (right >= goal) return { correct: goal, total: Math.min(goal + mistakes, Math.floor(goal / LEVEL_CLEAR_ACCURACY)) };
  return { correct: Math.min(right, Math.ceil(goal * LEVEL_CLEAR_ACCURACY) - 1), total: goal };
}

// --- Sums ---

export type Sum = { text: string; answer: string };

type Topic = {
  /** An answer that several sums can have. */
  target: (difficulty: number) => string;
  /** A different, believable answer. */
  near: (target: string) => string;
  write: (target: string) => string;
  /** Ends "Pop the bubbles that ..." */
  ask: (target: string) => string;
  label: (target: string) => string;
};

const int = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

export function shuffled<T>(list: readonly T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = int(0, i);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const nearNumber = (target: string) => {
  const value = Number(target);
  const options = [value + 1, value - 1, value + 2, value - 2, value + 10, value - 10].filter((n) => n > 1);
  return String(pick(options));
};

const factorPairs = (value: number): [number, number][] => {
  const pairs: [number, number][] = [];
  for (let a = 2; a <= value / 2; a++) if (value % a === 0 && a <= 20 && value / a <= 20) pairs.push([a, value / a]);
  return pairs;
};

function writeArithmetic(target: string): string {
  const value = Number(target);
  const pairs = factorPairs(value);
  const kind = int(0, pairs.length > 0 ? 3 : 2);
  if (kind === 0 && value > 3) {
    const a = int(1, value - 1);
    return `${a} + ${value - a}`;
  }
  if (kind === 2) {
    const by = int(2, 5);
    return `${value * by} ÷ ${by}`;
  }
  if (kind === 3) return pick(pairs).join(" × ");
  const less = int(2, 15);
  return `${value + less} − ${less}`;
}

const arithmetic: Topic = {
  target: (difficulty) => String(pick([12, 16, 18, 20, 24, 30, 36, 40, 48, 60, 72, 84, 96].slice(0, 4 + difficulty))),
  near: nearNumber,
  write: writeArithmetic,
  ask: (target) => `make ${target}`,
  label: (target) => target,
};

const RATIOS: [number, number][] = [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [3, 5], [4, 5], [5, 6], [3, 8], [5, 8], [7, 8]];

const equalParts = (join: string, ask: string): Topic => {
  const read = (target: string) => target.split(join).map(Number);
  const pool = (difficulty: number) => RATIOS.slice(0, 5 + difficulty).map((pair) => pair.join(join));
  return {
    target: (difficulty) => pick(pool(difficulty)),
    near: (target) => pick(pool(7).filter((other) => other !== target)),
    write: (target) => {
      const by = int(2, 9);
      return read(target).map((part) => part * by).join(join);
    },
    ask: (target) => `${ask} ${target}`,
    label: (target) => target,
  };
};

const percent: Topic = {
  target: (difficulty) => String(int(3, 10 + difficulty * 3) * 2),
  near: nearNumber,
  write: (target) => {
    const value = Number(target);
    const [share, times] = pick([[50, 2], [25, 4], [10, 10], [20, 5], [5, 20], [100, 1], [200, 0.5]].filter(([, by]) => Number.isInteger(value * by)));
    return `${share}% of ${value * times}`;
  },
  ask: (target) => `make ${target}`,
  label: (target) => target,
};

const equation: Topic = {
  target: (difficulty) => String(int(3, 8 + difficulty * 2)),
  near: (target) => String(pick([1, -1, 2, 3].map((step) => Number(target) + step).filter((n) => n > 0))),
  write: (target) => {
    const x = Number(target);
    const a = int(2, 12);
    const by = int(2, 6);
    return pick([`x + ${a} = ${x + a}`, `${by}x = ${by * x}`, `${x + a} − x = ${a}`, `x − 1 = ${x - 1}`, `${by}x + 1 = ${by * x + 1}`]);
  },
  ask: (target) => `give x = ${target}`,
  label: (target) => `x = ${target}`,
};

const AREAS = [12, 18, 24, 30, 36, 40, 48, 60, 72, 80, 90, 120];
const area: Topic = {
  target: (difficulty) => String(pick(AREAS.slice(0, 5 + difficulty))),
  near: (target) => String(pick(AREAS.filter((value) => String(value) !== target))),
  write: (target) => pick(factorPairs(Number(target))).join(" by "),
  ask: (target) => `have an area of ${target}`,
  label: (target) => `area ${target}`,
};

const powers: Topic = {
  target: (difficulty) => String(pick([4, 9, 16, 25, 36, 49, 64, 81, 100, 121, 144].slice(0, 6 + difficulty))),
  near: (target) => (Math.random() < 0.5 ? nearNumber(target) : String(pick([4, 9, 16, 25, 36, 49, 64, 81].filter((value) => String(value) !== target)))),
  write: (target) => {
    const value = Number(target);
    const root = Math.sqrt(value);
    const kind = Math.random();
    if (Number.isInteger(root) && kind < 0.3) return `${root}²`;
    if (value <= 20 && kind < 0.5) return `√${value * value}`;
    return writeArithmetic(target);
  },
  ask: (target) => `make ${target}`,
  label: (target) => target,
};

const fraction = equalParts("/", "equal");
const ratio = equalParts(" : ", "equal");
const REALM_TOPICS: Topic[] = [arithmetic, fraction, percent, equation, area, powers, ratio, percent];
const LATER_TOPICS = [arithmetic, fraction, percent, equation, area, powers, ratio];

/** The topic of a level: its realm's own, and from realm 9 on a different one each level. */
export function topicForLevel(levelId: number): Topic {
  return REALM_TOPICS[Math.floor((levelId - 1) / 20)] ?? LATER_TOPICS[levelId % LATER_TOPICS.length];
}

export type PopSum = Sum & { isRight: boolean };

/** One bubble that isn't on the board yet. */
export function makePopSum(topic: Topic, target: string, isRight: boolean, taken: readonly string[]): PopSum {
  let text = "";
  let answer = target;
  for (let tries = 0; tries < 40; tries++) {
    answer = isRight ? target : topic.near(target);
    text = topic.write(answer);
    if (!taken.includes(text)) break;
  }
  return { text, answer, isRight };
}

export function makePairs(topic: Topic, difficulty: number, count: number): Sum[] {
  const pairs: Sum[] = [];
  const used = new Set<string>();
  let level = difficulty;
  for (let tries = 0; pairs.length < count && tries < 400; tries++) {
    if (tries % 40 === 39) level += 1; // Easy levels can have fewer answers than pairs
    const target = topic.target(level);
    if (used.has(target)) continue;
    used.add(target);
    pairs.push({ text: topic.write(target), answer: topic.label(target) });
  }
  return pairs;
}

let questionNumber = 0;
const newQuestion = (levelId: number, prompt: string, answers: string[], correctAnswer: string, explanation: string, concept: string): JourneyQuestion => ({
  id: `sum_${levelId}_${(questionNumber += 1)}`,
  levelId,
  prompt,
  questionType: concept,
  choices: answers.map((value) => ({ id: value, label: value, value })),
  correctAnswer,
  explanation,
  concept,
  cognitiveLoadScore: 2,
  timeTargetSeconds: 6,
});

/** The question that a tapped bubble answers, for the review and the Coach. */
export function popQuestion(levelId: number, topic: Topic, target: string, sum: PopSum): JourneyQuestion {
  return newQuestion(levelId, `${sum.text}\nDoes this ${topic.ask(target)}?`, ["Yes", "No"], sum.isRight ? "Yes" : "No", `${sum.text} → ${topic.label(sum.answer)}`, "sum_popping");
}

export function pairQuestion(levelId: number, pair: Sum, chosen: string): JourneyQuestion {
  const answers = chosen === pair.answer ? [pair.answer] : [pair.answer, chosen];
  return newQuestion(levelId, `${pair.text}\nWhich one goes with this?`, answers, pair.answer, `${pair.text} → ${pair.answer}`, "sum_matching");
}

/** A sum with four short answers, for when the level's own questions are too long to fall. */
export function sumQuestion(levelId: number, topic: Topic, difficulty: number): JourneyQuestion {
  const target = topic.target(difficulty);
  const answers = new Set([topic.label(target)]);
  while (answers.size < 4) answers.add(topic.label(topic.near(target)));
  const text = topic.write(target);
  return newQuestion(levelId, text, shuffled([...answers]), topic.label(target), `${text} → ${topic.label(target)}`, "sum_catching");
}
