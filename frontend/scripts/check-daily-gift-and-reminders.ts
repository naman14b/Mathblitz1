/// <reference types="node" />
// Checks the daily gift and reminder rules: npx tsx scripts/check-daily-gift-and-reminders.ts
import assert from "node:assert/strict";
import { DAILY_GIFTS, doubleDailyGift, giftToDouble, isGiftReady, nextGiftIndex, openDailyGift } from "../src/game/dailyGift";
import { formatHour, planReminders } from "../src/game/reminderPlan";
import { DEFAULT_PROFILE, LocalProfile } from "../src/game/types";

// --- Daily gift ---
let player: LocalProfile = { ...DEFAULT_PROFILE, tokens: 10 };
assert.ok(isGiftReady(player, "2027-01-01"));
player = openDailyGift(player, "2027-01-01");
assert.equal(player.tokens, 10 + DAILY_GIFTS[0]);
assert.equal(openDailyGift(player, "2027-01-01"), player, "one gift a day");
assert.equal(openDailyGift(player, "2026-12-31"), player, "turning the clock back gives nothing");
player = openDailyGift(player, "2027-01-09");
assert.equal(nextGiftIndex(player), 2, "a missed week continues with the next gift");
for (let day = 10; day <= 14; day++) player = openDailyGift(player, `2027-01-${day}`);
assert.equal(player.tokens, 10 + DAILY_GIFTS.reduce((sum, tokens) => sum + tokens, 0));
assert.equal(nextGiftIndex(player), 0, "the week starts again");

// --- Doubling it with an ad ---
assert.equal(giftToDouble(player, "2027-01-14"), DAILY_GIFTS[6], "the gift that was just opened");
const doubled = doubleDailyGift(player, "2027-01-14");
assert.equal(doubled.tokens, player.tokens + DAILY_GIFTS[6]);
assert.equal(doubleDailyGift(doubled, "2027-01-14"), doubled, "once a day");
assert.equal(giftToDouble(player, "2027-01-15"), 0, "not before the next gift is opened");
assert.equal(giftToDouble(openDailyGift(doubled, "2027-01-15"), "2027-01-15"), DAILY_GIFTS[0]);
assert.equal(giftToDouble(DEFAULT_PROFILE, "2027-01-15"), 0);

// --- Reminders ---
const noon = new Date(2026, 11, 30, 12);
const dates = (hour: number, played: boolean) => planReminders(hour, played, noon).map(({ date }) => `${date.getMonth() + 1}/${date.getDate()} ${date.getHours()}`);
assert.deepEqual(dates(17, false).slice(0, 3), ["12/30 17", "12/31 17", "1/1 17"], "crosses the year");
assert.equal(dates(17, true)[0], "12/31 17", "not today once they've played");
assert.equal(dates(9, false)[0], "12/31 9", "not in the past");
for (const [hour, played] of [[17, false], [17, true], [9, false]] as const) assert.equal(dates(hour, played).length, 7);
assert.equal(formatHour(12), "12 PM");
assert.equal(formatHour(7), "7 AM");

console.log("Daily gift and reminder checks passed");
