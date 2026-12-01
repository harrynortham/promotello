import assert from "node:assert/strict";
import { test } from "node:test";

import { weekStarted } from "@/lib/this-week";

// What London called the instant the function returned, which is the
// only thing worth asserting: the answer is a moment, and the moment
// has to be Monday midnight where the business is.
const inLondon = (at: Date) =>
    new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/London",
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
    }).format(at);

test("the week starts on Monday at midnight, London", () => {
    // A Thursday afternoon in winter, GMT.
    assert.equal(inLondon(weekStarted(new Date("2026-12-03T15:00:00Z"))), "Mon 00:00");

    // A Thursday afternoon in summer, BST: London is an hour ahead,
    // so Monday midnight London is 23:00 UTC on the Sunday.
    assert.equal(inLondon(weekStarted(new Date("2026-07-02T15:00:00Z"))), "Mon 00:00");
});

test("Monday itself starts that morning, not a week earlier", () => {
    const monday = new Date("2026-11-30T09:00:00Z");
    const started = weekStarted(monday);

    assert.equal(inLondon(started), "Mon 00:00");
    // Nine hours, not eight days.
    assert.ok(monday.getTime() - started.getTime() < 24 * 3600 * 1000);
});

test("Sunday night still belongs to the week that is ending", () => {
    const sunday = new Date("2026-12-06T23:30:00Z");
    const started = weekStarted(sunday);

    assert.equal(inLondon(started), "Mon 00:00");
    // Six days back, not tomorrow.
    assert.ok(sunday.getTime() - started.getTime() > 6 * 24 * 3600 * 1000);
});

// The Sunday the clocks go back is inside somebody's trading week,
// and that week is 169 hours long. Arithmetic on UTC gets this wrong.
test("the week the clocks change is still one week", () => {
    // Clocks went back on Sunday 25 October 2026.
    const after = new Date("2026-10-26T12:00:00Z");
    assert.equal(inLondon(weekStarted(after)), "Mon 00:00");

    const duringThatWeek = new Date("2026-10-24T12:00:00Z");
    const started = weekStarted(duringThatWeek);
    assert.equal(inLondon(started), "Mon 00:00");
    const hours = (duringThatWeek.getTime() - started.getTime()) / 3600_000;
    assert.ok(hours > 100 && hours < 170, `${hours} hours into the week`);
});
