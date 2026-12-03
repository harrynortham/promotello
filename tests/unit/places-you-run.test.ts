import { strict as assert } from "node:assert";
import { test } from "node:test";

import { placesYouRun } from "@/lib/previews";

// An admin builds previews for outreach, and the business row behind
// each one is theirs until somebody claims it. They are not places
// they run, and two screens have to agree about that.
//
// They did not. The chooser at /business/dashboard dropped unclaimed
// previews; the "Switch place" count in the avatar menu counted raw
// business_members rows. An admin with one shop and nine previews saw
// "Switch place · 10 places", pressed it, and landed back on the shop
// they were already on -- the chooser found one real place and
// redirected straight to it.

const shop = { id: "shop-1", name: "Odd Sock Coffee", business_previews: null };
const claimed = {
    id: "shop-2",
    name: "The Cosy Corner",
    business_previews: { claimed_at: "2026-11-01T00:00:00Z" },
};
const unclaimed = {
    id: "lead-1",
    name: "Somewhere We Drew",
    business_previews: { claimed_at: null },
};

test("a preview nobody has claimed is not a place you run", () => {
    const seats = [{ businesses: shop }, { businesses: unclaimed }];

    assert.equal(placesYouRun(seats).length, 1);
});

test("a preview someone claimed is a place like any other", () => {
    const seats = [{ businesses: shop }, { businesses: claimed }];

    assert.equal(placesYouRun(seats).length, 2);
});

test("the count the menu shows matches the list the chooser builds", () => {
    // One shop, nine previews: what the admin who hit this actually had.
    const seats = [
        { businesses: shop },
        ...Array.from({ length: 9 }, (_, index) => ({
            businesses: { ...unclaimed, id: `lead-${index}` },
        })),
    ];

    // Not ten. Offering ten and then redirecting to the one is the bug.
    assert.equal(placesYouRun(seats).length, 1);
});

test("a membership with no business on it does not count", () => {
    // PostgREST gives null when the row is gone or unreadable.
    const seats = [{ businesses: shop }, { businesses: null }, { businesses: undefined }];

    assert.equal(placesYouRun(seats).length, 1);
});

test("an embedded array is read the same as an embedded object", () => {
    // Which one PostgREST sends is not something a page should have an
    // opinion about; lib/previews.ts took the dashboard down over this.
    assert.equal(placesYouRun([{ businesses: [shop] }]).length, 1);
    assert.equal(placesYouRun([{ businesses: [unclaimed] }]).length, 0);
});

test("nothing at all is no places, not a crash", () => {
    assert.equal(placesYouRun(null).length, 0);
    assert.equal(placesYouRun(undefined).length, 0);
    assert.equal(placesYouRun([]).length, 0);
});
