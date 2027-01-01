/// <reference types="node" />
// Checks the weekly parent report: npx tsx scripts/check-report.ts
import assert from "node:assert/strict";
import { addAnswers, addGame, Answer, DAYS_KEPT, makeReport, minutes, percentRight, PracticeDay, reportText, skillOf } from "../src/game/practiceReport";

const answers = (count: number, right: number, subtopic: string, ms = 6000): Answer[] =>
  Array.from({ length: count }, (_, i) => ({ topic: "arithmetic", subtopic, is_correct: i < right, response_time_ms: ms }));

// --- Skills ---
for (const [topic, subtopic, skill] of [
  ["arithmetic", "division", "division"],
  ["fractions", "addition_subtraction", "fractions"],
  ["percentages", "conversion", "percentages"],
  ["fraction_to_percent", undefined, "percentages"],
  ["multi_operation_bodmas", undefined, "mixed"],
  ["ratio_sharing", undefined, "percentages"],
  ["averages_mean", undefined, "mixed"],
] as const) {
  assert.equal(skillOf({ topic, subtopic }), skill, topic);
}

// --- Report ---
const now = new Date(2027, 0, 14, 12);
let days: PracticeDay[] = [];
days = addAnswers(days, answers(10, 5, "addition"), "2027-01-07"); // The week before
days = addGame(days, "2027-01-08"); // The first day of this week
days = addAnswers(days, answers(10, 9, "addition"), "2027-01-08");
days = addAnswers(days, answers(6, 3, "division", 999_999), "2027-01-14");
days = addAnswers(days, answers(2, 0, "multiplication"), "2027-01-14");
days = addGame(days, "2027-01-14");

const report = makeReport(days, now);
assert.deepEqual(report.days.map(({ played }) => played), [true, false, false, false, false, false, true]);
assert.deepEqual(report.thisWeek, { daysPlayed: 2, games: 5, answered: 18, right: 12, ms: 10 * 6000 + 6 * 60_000 + 2 * 6000 });
assert.equal(report.lastWeek.answered, 10);
assert.equal(percentRight(report.thisWeek), 67);
assert.equal(report.best?.skill, "addition");
assert.equal(report.practise?.skill, "division", "two answers are too few to call multiplication weak");
assert.match(reportText(report, "Asha"), /Asha's maths week[\s\S]*2 of 7 days[\s\S]*Division \(50%\)/);

const empty = makeReport([], now);
assert.equal(percentRight(empty.thisWeek), null);
assert.equal(empty.best, null);
assert.equal(minutes(0), 0);
assert.equal(minutes(5000), 1);

let long: PracticeDay[] = [];
for (let day = 1; day <= 20; day++) long = addGame(long, `2027-01-${String(day).padStart(2, "0")}`);
assert.equal(long.length, DAYS_KEPT);
assert.equal(long[0].date, "2027-01-07");

console.log("Report checks passed");
