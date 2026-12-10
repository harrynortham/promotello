import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { holdsNothing } from "@/lib/customer-home";

// Which home a customer gets (mockups 216 and 217): the one that says
// how it fills up, or the normal one (75, 81).

test("holding nothing at all is the only way to the new home", () => {
    assert.equal(holdsNothing({ stampCards: 0, offers: 0, follows: 0 }), true);
});

test("one of anything is the normal home", () => {
    assert.equal(holdsNothing({ stampCards: 1, offers: 0, follows: 0 }), false);
    assert.equal(holdsNothing({ stampCards: 0, offers: 1, follows: 0 }), false);
    assert.equal(holdsNothing({ stampCards: 0, offers: 0, follows: 1 }), false);
});

test("an offer counts whatever state it is in", () => {
    const page = readFileSync("app/dashboard/page.tsx", "utf8");

    // The whole wallet, not the ready ones: somebody whose only offer
    // expired last month has been round the loop, and telling them
    // how to start reads as though we were not watching.
    assert.match(page, /offers: vouchers\.length/);
});

test("the three sections are not drawn on it at all", () => {
    const home = readFileSync("app/dashboard/nothing-yet-home.tsx", "utf8");

    for (const heading of ["Your stamp cards", "Offers you", "New from places you follow"]) {
        assert.doesNotMatch(home, new RegExp(heading), heading);
    }
});

test("the two cards are pictures: nothing to press, and the label stays", () => {
    const home = readFileSync("app/dashboard/nothing-yet-home.tsx", "utf8");

    // use="picture" is a role="img" with nothing focusable inside it
    // (components/cards/parts.tsx), and the pair is hidden from a
    // screen reader under a section that still says what it is.
    assert.equal(home.match(/use="picture"/g)?.length, 2);
    assert.match(home, /aria-hidden="true"/);
    assert.match(home, /aria-label="What you'll see here"/);
});
