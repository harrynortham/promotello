import assert from "node:assert/strict";
import { test } from "node:test";

import {
    PLACE_KIND,
    PLACE_KINDS,
    isPlaceKind,
    kindForCategory,
    startersFor,
} from "@/lib/starter-offers";

// docs/restyle/mockups/onboarding-starter-offers.md is the source of
// these; the test is here so a change to the wording is a deliberate
// one and not a typo.
test("every kind of place offers three starters", () => {
    for (const kind of PLACE_KINDS) {
        assert.equal(startersFor(kind).length, 3, kind);
        for (const offer of startersFor(kind)) assert.ok(offer.trim().length > 0, kind);
    }
});

test("the first starter is the one the step opens on", () => {
    assert.equal(startersFor("cafe")[0], "Free pastry with any coffee");
    assert.equal(startersFor("barber")[0], "£5 off your first cut");
});

// "Something else" is every trade not named -- a dentist, a gym, a
// garage -- so its three have to read for any of them.
test("something else has starters of its own", () => {
    assert.deepEqual(startersFor("other"), [
        "Free first consultation",
        "10% off your first visit",
        "Bring a friend and you both save £10",
    ]);
    assert.equal(PLACE_KIND.other.slug, null);
});

test("a page already listed under a category knows its kind", () => {
    assert.equal(kindForCategory("cafes-coffee"), "cafe");
    assert.equal(kindForCategory("pubs-bars"), "pub");
    // A category with no button of its own is Something else, not a
    // crash and not an empty step.
    assert.equal(kindForCategory("bakeries"), "other");
    assert.equal(kindForCategory(null), "other");
});

test("isPlaceKind keeps anything else out", () => {
    assert.ok(isPlaceKind("cafe"));
    assert.ok(!isPlaceKind("bakery"));
});

// Mockups 176 and 186 write the reason lines for a cafe and for
// "something else"; the rest are in the same voice. Every offer has
// one either way, because a starter with no reason under it is a
// different screen from the one that was drawn.
test("every starter says why it works", () => {
    for (const kind of PLACE_KINDS) {
        assert.equal(PLACE_KIND[kind].reasons.length, 3, kind);
        for (const reason of PLACE_KIND[kind].reasons) assert.ok(reason.trim().length > 0, kind);
    }
});

test("the mockups' own reason lines are kept word for word", () => {
    assert.equal(PLACE_KIND.cafe.reasons[0], "Easy, and it gets them to the pastries.");
    assert.equal(PLACE_KIND.cafe.reasons[1], "Fills your quiet first hour.");
    assert.equal(PLACE_KIND.other.reasons[0], "An easy yes for someone who has never been in.");
    assert.equal(PLACE_KIND.other.reasons[2], "Your regulars do the inviting.");
});

// businesses.category keeps the display name, not the slug. A lookup
// that only knew slugs sent every cafe to "Something else", which is
// how this was found -- so both have to work.
test("the kind is found by display name as well as by slug", () => {
    assert.equal(kindForCategory("Cafés & coffee"), "cafe");
    assert.equal(kindForCategory("cafes-coffee"), "cafe");
    assert.equal(kindForCategory("Pubs & bars"), "pub");
    assert.equal(kindForCategory("Hair & barbers"), "barber");
    assert.equal(kindForCategory("Beauty & nails"), "salon");
    // Case and stray spacing are not the business's problem.
    assert.equal(kindForCategory("  RESTAURANTS "), "restaurant");
    // Anything we have no buttons for is still Something else.
    assert.equal(kindForCategory("Bakeries"), "other");
});
