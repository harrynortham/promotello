import assert from "node:assert/strict";
import { test } from "node:test";

import { daysAgo } from "@/lib/dates";

test("a cutoff is that many days before the moment it is given", () => {
    const now = new Date("2026-11-25T09:30:00.000Z");

    assert.equal(daysAgo(7, now), "2026-11-18T09:30:00.000Z");
    assert.equal(daysAgo(0, now), "2026-11-25T09:30:00.000Z");
});

// Seven days back is not "the same clock time last Tuesday" when the
// clocks have changed in between: it is 168 hours, which is what a
// timestamp comparison wants.
test("it counts hours, so a clock change does not move the window", () => {
    // The UK put its clocks back on 2026-10-25.
    const after = new Date("2026-10-28T12:00:00.000Z");

    assert.equal(daysAgo(7, after), "2026-10-21T12:00:00.000Z");
});
