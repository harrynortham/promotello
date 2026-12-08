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

// M4. A new card said "Welcome to <place>. Your first stamp's on the
// card." above an empty row of four. Joining gives no stamp -- nothing
// in the join path or add_stamp_to_card() puts one on -- so the card
// promised a customer something that had not happened.
//
// Kept here rather than given its own file: it is the same screen's
// honesty, and the fix was the words, not a free stamp. Giving one
// would quietly make a four-stamp card a three-stamp card, and only
// for people who joined a certain way, which is the business's
// decision and not ours.
test("a card with no stamps on it does not claim one", async () => {
    const { cardFaceLine } = await import("@/lib/stamp-card-state");

    const welcome = cardFaceLine(0, 4, "Odd Sock Coffee");

    assert.doesNotMatch(welcome, /stamp's on the card/);
    assert.match(welcome, /Odd Sock Coffee/);
    // How a stamp is actually got (VOICE.md).
    assert.match(welcome, /when you pay/);
});

test("the welcome automation does not claim one either", async () => {
    const { automationDetails } = await import("@/lib/automations");

    assert.doesNotMatch(automationDetails.card_welcome.defaultMessage, /stamp's on the card/);
    assert.match(automationDetails.card_welcome.defaultMessage, /when you pay/);
});

test("a card part way through still counts down", async () => {
    const { cardFaceLine } = await import("@/lib/stamp-card-state");

    assert.match(cardFaceLine(1, 4), /3 more/);
    assert.match(cardFaceLine(4, 4), /Ready to claim/);
});
