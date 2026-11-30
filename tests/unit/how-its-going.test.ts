import assert from "node:assert/strict";
import { test } from "node:test";

import {
    busiestDays,
    comparedWithBefore,
    periodFrom,
    periods,
    quietestDay,
    rangeFor,
    turnUpLine,
} from "@/lib/how-its-going";

// Every number on this page is a claim made to a business about its
// own trade. The rule throughout is that silence beats a figure the
// data cannot back.

const JOINED = "2026-01-05";

test("the week starts on Monday, not wherever the week happens to fall", () => {
    // 2026-11-30 is a Monday.
    assert.equal(rangeFor("week", "2026-11-30", JOINED).from, "2026-11-30");
    // A Sunday belongs to the week that began six days earlier.
    assert.equal(rangeFor("week", "2026-11-29", JOINED).from, "2026-11-23");
});

test("a month runs from the first, and three months is the last ninety days", () => {
    assert.equal(rangeFor("month", "2026-11-30", JOINED).from, "2026-11-01");
    assert.equal(rangeFor("quarter", "2026-11-30", JOINED).from, "2026-09-02");
});

test("no period starts before they joined", () => {
    const joined = "2026-11-20";
    assert.equal(rangeFor("month", "2026-11-30", joined).from, joined);
    assert.equal(rangeFor("quarter", "2026-11-30", joined).from, joined);
    assert.equal(rangeFor("joined", "2026-11-30", joined).from, joined);
});

test("the days are counted with both ends in", () => {
    assert.equal(rangeFor("week", "2026-11-30", JOINED).days, 1);
    assert.equal(rangeFor("month", "2026-11-30", JOINED).days, 30);
});

// The comparison is the part most likely to lie.
test("nothing is compared against a period they were not here for", () => {
    // Joined mid-month: last month is not theirs to be measured by.
    assert.equal(rangeFor("month", "2026-11-30", "2026-11-10").comparable, false);
    // Joined long ago: a fair comparison.
    assert.equal(rangeFor("month", "2026-11-30", JOINED).comparable, true);
    // "Since you joined" has nothing before it at all.
    assert.equal(rangeFor("joined", "2026-11-30", JOINED).comparable, false);
});

test("the sentence says more, fewer, or the same, and says nothing when it cannot", () => {
    assert.equal(comparedWithBefore(47, 35, "month", true), "12 more than last month.");
    assert.equal(comparedWithBefore(35, 47, "month", true), "12 fewer than last month.");
    assert.equal(comparedWithBefore(47, 47, "month", true), "The same as last month.");
    assert.equal(comparedWithBefore(47, 0, "", false), null);
    assert.equal(comparedWithBefore(47, 35, "month", false), null);
});

test("the turn-up line waits until ten people have grabbed something", () => {
    assert.equal(turnUpLine(9, 9), null);
    assert.equal(turnUpLine(52, 47), "9 in 10 people who grab an offer turn up to use it.");
    assert.equal(turnUpLine(10, 10), "Everybody who grabs an offer turns up to use it.");
    // Nobody turned up: that is a fact, but not one to round to "0 in 10".
    assert.equal(turnUpLine(20, 0), null);
});

// "Try this" tells a business to change what it sells. It had better
// be sure.
test("a quiet day is only named after four weeks", () => {
    const quietTuesday = { 0: 9, 1: 8, 2: 1, 3: 8, 4: 9, 5: 10, 6: 11 };

    assert.equal(quietestDay(quietTuesday, 27), null);
    assert.equal(quietestDay(quietTuesday, 28)?.day, "Tuesday");
});

test("a week with no quiet day is left alone", () => {
    // Every day much the same: there is nothing to suggest.
    assert.equal(quietestDay({ 0: 8, 1: 8, 2: 7, 3: 8, 4: 8, 5: 9, 6: 8 }, 90), null);
    // And a business with nothing at all is not told its Sunday is quiet.
    assert.equal(quietestDay({}, 90), null);
});

test("the busiest day leads the description", () => {
    const order = busiestDays({ 0: 4, 1: 5, 2: 4, 3: 7, 4: 6, 5: 9, 6: 12 });
    assert.equal(order[0].day, "Saturday");
    assert.equal(order[0].count, 12);
    assert.equal(order[1].day, "Friday");
});

// "walked in this 3 months" is not English, and the sentence reads
// it straight out of here.
test("every period has a phrase that finishes the sentence", () => {
    for (const one of periods) {
        assert.equal(
            /^(this|in the|since)\b/.test(one.phrase),
            true,
            `${one.id}: "...walked in ${one.phrase}." does not read`,
        );
    }

    assert.equal(periods.find((p) => p.id === "quarter")?.phrase, "in the last 3 months");
    assert.equal(periods.find((p) => p.id === "joined")?.phrase, "since you joined");
});

test("an unknown period falls back to the month rather than breaking", () => {
    assert.equal(periodFrom("week"), "week");
    assert.equal(periodFrom("nonsense"), "month");
    assert.equal(periodFrom(undefined), "month");
});
