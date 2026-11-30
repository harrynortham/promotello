import assert from "node:assert/strict";
import { test } from "node:test";

import { filterFrom, joinedLine, lastVisitLine } from "@/lib/customers";

const NOW = new Date("2026-11-30T12:00:00Z");

test("joined says this week, or the month, and never the day", () => {
    assert.equal(joinedLine("2026-11-28T09:00:00Z", NOW), "Joined this week");
    assert.equal(joinedLine("2026-11-23T09:00:00Z", NOW), "Joined this week");
    assert.equal(joinedLine("2026-11-01T09:00:00Z", NOW), "Joined in November");
    assert.equal(joinedLine("2026-09-14T09:00:00Z", NOW), "Joined in September");
});

test("the last visit reads the way somebody would say it", () => {
    assert.equal(lastVisitLine("2026-11-30T09:00:00Z", NOW), "Today");
    assert.equal(lastVisitLine("2026-11-29T09:00:00Z", NOW), "Yesterday");
    assert.equal(lastVisitLine("2026-11-27T09:00:00Z", NOW), "3 days ago");
    assert.equal(lastVisitLine("2026-11-23T09:00:00Z", NOW), "1 week ago");
    assert.equal(lastVisitLine("2026-11-09T09:00:00Z", NOW), "3 weeks ago");
    assert.equal(lastVisitLine("2026-09-30T09:00:00Z", NOW), "2 months ago");
});

// Somebody who joined and never came back is the person a business
// most wants to find. "Never" reads like a judgement on them.
test("somebody who has never been in is said kindly", () => {
    assert.equal(lastVisitLine(null, NOW), "Not been in yet");
});

test("an unknown filter falls back to everyone", () => {
    assert.equal(filterFrom("quiet"), "quiet");
    assert.equal(filterFrom("nonsense"), "everyone");
    assert.equal(filterFrom(undefined), "everyone");
});
