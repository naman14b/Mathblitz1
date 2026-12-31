/// <reference types="node" />
// Checks the Kingdom's level types, sums, endless realms and chests: npx tsx scripts/check-kingdom.ts
import assert from "node:assert/strict";
import { giftStatus, hasGift, NEW_KINGDOM, starChest, startKingdom } from "../src/game/journey/kingdomRules";
import { LEVEL_CLEAR_ACCURACY, makePairs, makePopSum, playsToGoal, scoreRound, sumQuestion, topicForLevel } from "../src/game/journey/levelModes";
import { questionsFor } from "../src/game/journey/levelQuestions";
import { getLevelDef, getWorldByNumber, getWorldForLevel } from "../src/game/journey/worlds";

/** Works out a sum by itself, without the code that wrote it. */
function solve(text: string): string {
  let m: RegExpMatchArray | null;
  if ((m = text.match(/^(\d+)% of (\d+)$/))) return String((+m[1] * +m[2]) / 100);
  if ((m = text.match(/^(\d+) by (\d+)$/))) return String(+m[1] * +m[2]);
  if ((m = text.match(/^(\d+)²$/))) return String((+m[1]) ** 2);
  if ((m = text.match(/^√(\d+)$/))) return String(Math.sqrt(+m[1]));
  if ((m = text.match(/^(\d+)(\/| : )(\d+)$/))) {
    const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
    const by = gcd(+m[1], +m[3]);
    return `${+m[1] / by}${m[2]}${+m[3] / by}`;
  }
  if ((m = text.match(/^x \+ (\d+) = (\d+)$/))) return String(+m[2] - +m[1]);
  if ((m = text.match(/^x − (\d+) = (\d+)$/))) return String(+m[2] + +m[1]);
  if ((m = text.match(/^(\d+)x = (\d+)$/))) return String(+m[2] / +m[1]);
  if ((m = text.match(/^(\d+)x \+ (\d+) = (\d+)$/))) return String((+m[3] - +m[2]) / +m[1]);
  if ((m = text.match(/^(\d+) − x = (\d+)$/))) return String(+m[1] - +m[2]);
  if ((m = text.match(/^(\d+) ([+−×÷]) (\d+)$/))) {
    const [a, b] = [+m[1], +m[3]];
    return String(m[2] === "+" ? a + b : m[2] === "−" ? a - b : m[2] === "×" ? a * b : a / b);
  }
  throw new Error(`Can't read "${text}"`);
}

const levels = [...Array.from({ length: 260 }, (_, i) => i + 1), 399, 440, 1000, 1235];
for (const id of levels) {
  const level = getLevelDef(id);
  assert.equal(level.id, id);
  assert.ok(level.mode, `level ${id} has a mode`);
  assert.ok(getWorldForLevel(id).name);
  if (id % 20 === 0) assert.equal(level.mode, "boss", `level ${id}`);
  const before = getLevelDef(Math.max(1, id - 1));
  if (id > 1 && level.mode !== "gate") assert.notEqual(level.mode, before.mode, `level ${id} plays differently from the one before`);

  const topic = topicForLevel(id);
  for (let round = 0; round < 6; round++) {
    const target = topic.target(level.difficulty);
    for (let i = 0; i < 14; i++) {
      const isRight = i % 2 === 0;
      const sum = makePopSum(topic, target, isRight, []);
      assert.equal(solve(sum.text) === target, isRight, `level ${id}: ${sum.text} against ${target}`);
      assert.equal(solve(sum.text), sum.answer);
      assert.ok(sum.text.length <= 14, `too long for a bubble: ${sum.text}`);
    }
    const pairs = makePairs(topic, level.difficulty, 6);
    assert.equal(pairs.length, 6, `level ${id} has six pairs`);
    assert.equal(new Set(pairs.map((pair) => pair.answer)).size, 6, "one answer for each sum");
    pairs.forEach((pair) => assert.equal(solve(pair.text), pair.answer.replace(/^(x = |area )/, "")));
    const question = sumQuestion(id, topic, level.difficulty);
    assert.equal(new Set(question.choices.map((choice) => choice.value)).size, 4);
    assert.equal(question.choices.filter((choice) => choice.value === question.correctAnswer).length, 1);
  }

  if (level.mode === "boss" || level.mode === "catch" || level.mode === "quiz") {
    const questions = questionsFor(level);
    assert.equal(questions.length, level.questionCount, `level ${id} has all its questions`);
    questions.forEach((q) => assert.equal(q.choices.filter((c) => String(c.value) === String(q.correctAnswer)).length, 1, q.prompt));
    if (level.mode === "catch") questions.forEach((q) => q.choices.forEach((c) => assert.ok(c.label.length <= 9, `too long to fall: ${c.label}`)));
  }
}

// --- The realms never run out, and each has its own name ---
const names = Array.from({ length: 60 }, (_, i) => getWorldByNumber(i + 1).name);
assert.equal(new Set(names).size, 60);
assert.ok(getLevelDef(201).difficulty >= 5, "level 201 isn't easier than level 200");
assert.ok(getLevelDef(400).difficulty > getLevelDef(201).difficulty);

// --- Stars ---
for (const mode of ["pop", "match", "catch", "boss", "quiz"] as const) {
  const { questionCount: goal, starThresholds } = getLevelDef(mode === "boss" ? 20 : [1, 2, 3, 4][["pop", "match", "catch", "quiz"].indexOf(mode)]);
  const share = (right: number, mistakes: number) => {
    const { correct, total } = scoreRound(mode, goal, right, mistakes);
    return correct / total;
  };
  assert.equal(share(goal, 0), 1);
  if (playsToGoal(mode)) {
    for (let mistakes = 1; mistakes < 8; mistakes++) assert.ok(share(goal, mistakes) >= LEVEL_CLEAR_ACCURACY, "reaching the goal clears the level");
    assert.ok(share(goal, 1) >= starThresholds.twoStarMinAccuracy && share(goal, 1) < 1, "one mistake is two stars");
    assert.ok(share(goal, 2) < starThresholds.twoStarMinAccuracy, "two mistakes are one star");
    for (let right = 0; right < goal; right++) assert.ok(share(right, 3) < LEVEL_CLEAR_ACCURACY, "stopping early doesn't clear it");
  }
}

// --- Chests ---
const old = startKingdom(NEW_KINGDOM, { highestUnlockedLevel: 48, totalStars: 95 });
assert.deepEqual(starChest(old, 95), { have: 15, ready: false }, "old stars don't pay out at once");
assert.deepEqual(starChest(old, 100), { have: 20, ready: true });
assert.equal(startKingdom(old, { highestUnlockedLevel: 90, totalStars: 200 }), old, "starts only once");
assert.ok(hasGift(5) && hasGift(35) && !hasGift(20) && !hasGift(6));
assert.equal(giftStatus(old, 45, true), "opened");
assert.equal(giftStatus(old, 50, false), "waiting");
assert.equal(giftStatus(old, 50, true), "ready");
assert.equal(giftStatus({ ...old, openedGifts: [50] }, 50, true), "opened");

console.log("Kingdom checks passed");
