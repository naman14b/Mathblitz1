/// <reference types="node" />
// Checks the weekend boss, stickers, pet, friend codes and ad interval: npx tsx scripts/check-extras.ts
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { FRIEND_LEVELS } from "../src/game/friendQuestions";
import { compareFriendResults, decodeFriendCode, encodeFriendCode, FRIEND_QUESTIONS, friendQuestions } from "../src/game/friendChallenge";
import { buyOutfit, MAX_PET_LEVEL, NEW_PET, petLevel, petStage, toggleOutfit } from "../src/game/pet";
import { earnSticker, EMPTY_ALBUM, isPagePrizeReady, STICKER_COUNT, STICKER_PAGES, STICKERS_PER_DAY } from "../src/game/stickers";
import { shownWeekend, weekendBadge, weekendBadgeById, weekendBoss, weekendKey } from "../src/game/weekendEvent";
import type { AgeGroupId } from "../src/game/types";
import { createAdInterval } from "../src/services/adInterval";

// --- Weekend boss ---
assert.equal(weekendKey(new Date(2026, 11, 30, 12)), null, "Wednesday");
assert.equal(weekendKey(new Date(2027, 0, 2, 0, 1)), "2027-01-02", "Saturday");
assert.equal(weekendKey(new Date(2027, 0, 3, 23, 59)), "2027-01-02", "Sunday is the same weekend");
assert.equal(weekendKey(new Date(2027, 0, 4)), null, "Monday");
assert.equal(weekendKey(new Date(2028, 0, 2)), "2028-01-01", "Sunday, 2 January");
assert.deepEqual(shownWeekend(new Date(2026, 11, 30)), { key: "2027-01-02", daysUntil: 3 }, "crosses the year");
assert.notEqual(weekendBoss("2027-01-02").name, weekendBoss("2027-01-09").name, "a new boss each week");
assert.deepEqual(weekendBadgeById(weekendBadge("2027-01-02").id), weekendBadge("2027-01-02"));
assert.equal(weekendBadgeById("first-blood"), null);

// --- Stickers ---
let album = earnSticker(EMPTY_ALBUM, "2027-01-01");
for (let i = 0; i < 5; i++) album = earnSticker(album, "2027-01-01");
assert.equal(album.collected.length, STICKERS_PER_DAY, "daily limit");
assert.equal(earnSticker(album, "2026-12-31"), album, "turning the clock back gives nothing");
let days = 1;
while (album.collected.length < STICKER_COUNT) {
  days += 1;
  const date = new Date(Date.UTC(2027, 0, days)).toISOString().slice(0, 10);
  for (let i = 0; i < STICKERS_PER_DAY; i++) album = earnSticker(album, date);
}
assert.equal(days, STICKER_COUNT / STICKERS_PER_DAY);
assert.equal(new Set(album.collected).size, STICKER_COUNT, "no repeats");
assert.equal(earnSticker(album, "2028-01-01"), album, "nothing left to earn");
assert.ok(STICKER_PAGES.every((page) => isPagePrizeReady(album, page)));

// --- Pet ---
assert.deepEqual([0, 19, 20, 49, 50].map((xp) => petLevel(xp).level), [1, 1, 2, 2, 3]);
assert.equal(petLevel(1e6).level, MAX_PET_LEVEL);
assert.deepEqual([4, 5, 9, 10].map(petStage), ["baby", "junior", "junior", "grown"]);
let pet = buyOutfit(NEW_PET, "cap");
pet = buyOutfit(pet, "crown");
assert.equal(pet.wearing.head, "crown", "one hat at a time");
assert.equal(toggleOutfit(pet, "crown").wearing.head, undefined, "taken off");
assert.equal(toggleOutfit(pet, "medal"), pet, "can't wear what they don't own");

// --- Friend codes ---
const ages: AgeGroupId[] = ["6-7", "8-10", "11-13", "14-16", "17-20", "21+"];
const levels = FRIEND_LEVELS.map(({ id }) => id);
for (const age of ages) {
  for (const level of levels) {
    for (const seed of [0, 1, 7_777, 2 ** 15 - 1]) {
      for (const result of [null, { score: seed % 11, seconds: seed % 512 }]) {
        const game = { age, level, seed };
        const code = encodeFriendCode(game, result);
        assert.match(code, /^[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
        assert.deepEqual(decodeFriendCode(` ${code.toLowerCase().replace("-", " ")}`), { game, result });
        // One wrong letter anywhere is noticed
        for (let i = 0; i < code.length; i++) {
          if (code[i] === "-") continue;
          const typo = code.slice(0, i) + (code[i] === "A" ? "B" : "A") + code.slice(i + 1);
          assert.equal(typeof decodeFriendCode(typo), "string", typo);
        }
      }
    }
  }
}
for (const text of ["", "ABCD", "ABCD-EFG0", "ABCD-EFGHJ"]) assert.equal(decodeFriendCode(text), "invalid");
assert.ok(compareFriendResults({ score: 8, seconds: 90 }, { score: 7, seconds: 10 }) > 0, "score first");
assert.ok(compareFriendResults({ score: 8, seconds: 40 }, { score: 8, seconds: 50 }) > 0, "then speed");

/** Works the question out again from its text. */
function solve(prompt: string): number {
  const js = (text: string) => text.replace(/(\d+)² − (\d+)²/, "$1*$1-$2*$2").replace(/(\d+)²/, "$1*$1").replace(/(\d+)% of (\d+)/, "$1*$2/100").replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-");
  const equation = prompt.match(/^If (\d+)x \+ (\d+) = (?:(\d+)x \+ )?(\d+), x = \?$/);
  if (equation) return (Number(equation[4]) - Number(equation[2])) / (Number(equation[1]) - Number(equation[3] ?? 0));
  return Function(`return ${js(prompt.replace(" = ?", ""))}`)() as number;
}
const questions = ages.flatMap((age) => levels.map((level) => friendQuestions({ age, level, seed: 4242 })));
for (const age of ages) {
  for (const level of levels) {
    for (let seed = 0; seed < 200; seed++) {
      const set = friendQuestions({ age, level, seed });
      assert.equal(new Set(set.map(({ prompt }) => prompt)).size, FRIEND_QUESTIONS);
      for (const { prompt, options, correct_answer } of set) {
        assert.equal(new Set(options).size, 4);
        assert.ok(options.includes(correct_answer));
        assert.equal(String(solve(prompt)), correct_answer, prompt);
      }
    }
  }
}
const game = { age: "8-10", level: "easy", seed: 4242 } as const;
assert.deepEqual(friendQuestions(game), questions[3], "the same every time");
assert.notDeepEqual(friendQuestions({ ...game, seed: 4243 }), questions[3]);
const fingerprint = createHash("sha256").update(JSON.stringify(questions)).digest("hex").slice(0, 16);
assert.equal(fingerprint, "3329588aa1b44227", "The same code now gives other questions, so old and new versions of the app would disagree. Raise CODE_VERSION in friendChallenge.ts, then update this value.");

// --- Full-screen ad interval ---
let clock = 0;
const interval = createAdInterval(180_000, () => clock);
assert.equal(interval.isDue(), false, "no ad at launch");
clock = 179_999;
assert.equal(interval.isDue(), false);
clock = 180_000;
assert.equal(interval.isDue(), true);
interval.restart();
assert.equal(interval.isDue(), false, "never two in a row");

console.log("Weekend boss, sticker, pet, friend code and ad interval checks passed");
