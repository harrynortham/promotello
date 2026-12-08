import assert from "node:assert/strict";
import { test } from "node:test";

import { STAMP_COOLDOWN_MINUTES, stampCooldown } from "@/lib/stamp-cooldown";

// M3. The guard refuses a second stamp within ten minutes. The dialog
// said "Give it a minute." -- a tenth of the real wait -- and the
// screen offered "Add a stamp" throughout, so the way to find out was
// to press it in front of a customer and watch it fail.

const at = (iso: string) => new Date(iso);

test("the guard is ten minutes, and the words come from that number", () => {
    assert.equal(STAMP_COOLDOWN_MINUTES, 10);
});

test("a card stamped a moment ago says when the next one can go on", () => {
    const waiting = stampCooldown("2026-12-08T15:08:00Z", at("2026-12-08T15:09:00Z"));

    assert.ok(waiting);
    assert.equal(waiting!.nextAt, "3:18pm");
    assert.equal(waiting!.stampedAt, "3:08pm");
    assert.equal(waiting!.minutesLeft, 9);
});

test("the wait is rounded up, so it never reads as less than it is", () => {
    // 61 seconds left.
    const waiting = stampCooldown("2026-12-08T15:08:00Z", at("2026-12-08T15:16:59Z"));

    assert.equal(waiting!.minutesLeft, 2);
});

test("a card outside the window is not waiting", () => {
    assert.equal(stampCooldown("2026-12-08T15:08:00Z", at("2026-12-08T15:18:00Z")), null);
    assert.equal(stampCooldown("2026-12-08T15:08:00Z", at("2026-12-08T16:30:00Z")), null);
});

test("a second visit an hour later is not blocked", () => {
    // The guard is for a double scan, not one stamp per visit.
    assert.equal(stampCooldown("2026-12-08T14:00:00Z", at("2026-12-08T15:08:00Z")), null);
});

test("a card never stamped is not waiting", () => {
    assert.equal(stampCooldown(null), null);
    assert.equal(stampCooldown("not a date"), null);
});
