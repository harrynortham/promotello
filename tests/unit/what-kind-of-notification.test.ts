import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { asksForSomething, markFor } from "@/lib/notification-marks";

// The circle on a row in the What's new panel (229): five kinds, and
// every notification lands on one of them.

// Pulled from the type rather than written out again, so a new kind
// of notification fails here until it is given a mark.
function everyType() {
    const source = readFileSync("lib/notifications.ts", "utf8");
    const at = source.indexOf("export type NotificationType =");
    const block = source.slice(at, source.indexOf(";", at));

    return [...block.matchAll(/"([a-z_]+)"/g)].map((found) => found[1]);
}

test("every notification there is has a mark of its own", () => {
    const types = everyType();

    assert.ok(types.length > 20, `found only ${types.length} types`);

    // Nothing falls through to the Promotello mark by accident: that
    // one is for admin_queue and for kinds that do not exist yet.
    const fellThrough = types.filter((type) => markFor(type) === "promotello");

    assert.deepEqual(fellThrough, ["admin_queue"]);
});

test("a kind nobody has written yet still draws", () => {
    // A row going missing because the panel did not recognise it is
    // worse than a row with the plainest mark on it.
    assert.equal(markFor("something_invented_next_year"), "promotello");
    assert.equal(markFor(null), "promotello");
    assert.equal(markFor(undefined), "promotello");
});

test("the five kinds are what 229 draws", () => {
    assert.equal(markFor("reward_ready"), "good");
    assert.equal(markFor("new_offer_from_followed"), "place");
    assert.equal(markFor("offer_expiring"), "ending");
    assert.equal(markFor("payment_failed"), "needs-you");
    assert.equal(markFor("admin_queue"), "promotello");
});

test("only the kind that asks for something gets a button", () => {
    assert.equal(asksForSomething("needs-you"), true);

    for (const mark of ["good", "place", "ending", "promotello"] as const) {
        assert.equal(asksForSomething(mark), false, `${mark} should not carry a button`);
    }
});

// A refusal has a next step -- fix the wording, add a card, answer
// the note -- so it is one of the ones with a button.
test("a refusal or a suspension asks the owner for something", () => {
    for (const type of [
        "business_rejected",
        "offer_rejected",
        "offer_edit_rejected",
        "business_suspended",
        "offer_suspended",
        "trial_card_missing",
        "poster_pointing_nowhere",
    ]) {
        assert.equal(markFor(type), "needs-you", type);
    }
});

test("the panel and the full list draw the same row", () => {
    const panel = readFileSync("components/site/whats-new-panel.tsx", "utf8");
    const list = readFileSync("app/notifications/notification-list.tsx", "utf8");

    for (const file of [panel, list]) {
        assert.match(file, /NotificationRowItem/);
    }

    // And the panel keeps to the latest 20 (229).
    const rows = readFileSync("app/notifications/panel-rows.ts", "utf8");
    assert.match(rows, /PANEL_ROWS = 20/);
});
