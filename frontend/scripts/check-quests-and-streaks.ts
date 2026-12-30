/// <reference types="node" />
// Checks the daily quest and streak freeze rules: npx tsx scripts/check-quests-and-streaks.ts
import assert from "node:assert/strict";
import { applyQuestEvent, createQuestDay, isChestReady, questsDone, questsOf } from "../src/game/quests";
import { coverMissedDay, mondayOf } from "../src/game/streakFreeze";
import { DEFAULT_PROFILE, LocalProfile } from "../src/game/types";

// --- Quests ---
const seen = new Set<string>();
for (let i = 1; i <= 30; i++) {
  const date = `2027-01-${String(i).padStart(2, "0")}`;
  const day = createQuestDay(date, "11-13");
  assert.equal(new Set(day.questIds).size, 3);
  assert.deepEqual(createQuestDay(date, "11-13"), day, "same day, same quests");
  day.questIds.forEach((id) => seen.add(id));
  assert.ok(!createQuestDay(date, "6-7").questIds.includes("sudoku-1"), "no Sudoku for the youngest");
}
assert.equal(seen.size, 8, "every quest comes up");

let day = { ...createQuestDay("2027-01-01", "11-13"), questIds: ["blitz-8", "kingdom-2", "combo-5"] };
day = applyQuestEvent(day, { type: "blitz", correct: 5 });
day = applyQuestEvent(day, { type: "blitz", correct: 4 });
assert.equal(day.progress["blitz-8"], 5, "counts the best single game, not the sum");
day = applyQuestEvent(day, { type: "blitz", correct: 12 });
assert.equal(day.progress["blitz-8"], 8, "stops at the goal");
assert.equal(applyQuestEvent(day, { type: "sudoku" }), day, "other modes change nothing");
day = applyQuestEvent(day, { type: "combo", count: 5 });
day = applyQuestEvent(day, { type: "kingdom" });
assert.equal(questsDone(day), 2);
assert.ok(!isChestReady(day));
day = applyQuestEvent(day, { type: "kingdom" });
assert.ok(isChestReady(day));
assert.ok(!isChestReady({ ...day, chestOpened: true }), "the chest opens once");
assert.equal(questsOf(day).length, 3);
const play = { ...createQuestDay("2027-01-01", null), questIds: ["blitz-play"] };
assert.equal(applyQuestEvent(play, { type: "blitz", correct: 0 }), play, "a game with nothing right doesn't count");

// --- Streak freeze ---
const player = (streak: number, lastPlayedDate: string | null): LocalProfile => ({ ...DEFAULT_PROFILE, streak, lastPlayedDate });
const unused = { usedWeek: null, unseenStreak: null };
const thursday = new Date(2027, 0, 7, 9); // 7 Jan 2027
assert.equal(mondayOf(thursday), "2027-01-04");
assert.equal(mondayOf(new Date(2027, 0, 10)), "2027-01-04", "Sunday ends the week");

const covered = coverMissedDay(player(5, "2027-01-05"), unused, thursday);
assert.equal(covered?.profile.lastPlayedDate, "2027-01-06");
assert.equal(covered?.profile.streak, 5, "the missed day doesn't add to the streak");
assert.deepEqual(covered?.freeze, { usedWeek: "2027-01-04", unseenStreak: 5 });
assert.equal(coverMissedDay(player(5, "2027-01-06"), unused, thursday), null, "played yesterday");
assert.equal(coverMissedDay(player(5, "2027-01-07"), unused, thursday), null, "played today");
assert.equal(coverMissedDay(player(5, "2027-01-04"), unused, thursday), null, "two days missed");
assert.equal(coverMissedDay(player(1, "2027-01-05"), unused, thursday), null, "nothing worth saving");
assert.equal(coverMissedDay(player(0, null), unused, thursday), null, "new player");
assert.equal(coverMissedDay(player(6, "2027-01-05"), covered!.freeze, thursday), null, "one a week");
// Missing Sunday uses that week's freeze, so the new week's is still there
const monday = new Date(2027, 0, 11, 9);
assert.equal(coverMissedDay(player(6, "2027-01-09"), covered!.freeze, monday), null);
assert.ok(coverMissedDay(player(6, "2027-01-11"), covered!.freeze, new Date(2027, 0, 13)));
// Year boundary
assert.equal(coverMissedDay(player(3, "2026-12-31"), unused, new Date(2027, 0, 2))?.profile.lastPlayedDate, "2027-01-01");

console.log("Quest and streak freeze checks passed");
