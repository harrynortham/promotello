import assert from "node:assert/strict";
import { test } from "node:test";

import { offerIsOnNow } from "@/lib/offer-on-now";

// The badge says "On now" only when somebody standing in the shop could
// use the offer. Saying it on a Tuesday about a Friday offer costs
// somebody a walk.
//
// The same reading as offer_available_now() in the database, which is
// what actually refuses the claim.

// A Friday, 3pm UTC. December, so London is GMT.
const friday3pm = new Date("2026-12-11T15:00:00Z");
const tuesday3pm = new Date("2026-12-08T15:00:00Z");
// Half past midnight, inside a window that ends at 1am. Not 01:00
// itself: the end is exclusive, the same as the database's
// `local::time < ends`, so at exactly 1am it has closed.
const friday0030 = new Date("2026-12-11T00:30:00Z");

test("an offer with no window at all is always on", () => {
    assert.equal(offerIsOnNow({ days: null, from: null, until: null }, friday3pm), true);
    assert.equal(offerIsOnNow({ days: [], from: null, until: null }, tuesday3pm), true);
});

test("a day it does not run on is not on now", () => {
    // 5 is Friday.
    assert.equal(offerIsOnNow({ days: [5], from: null, until: null }, friday3pm), true);
    assert.equal(offerIsOnNow({ days: [5], from: null, until: null }, tuesday3pm), false);
});

test("inside and outside the hours", () => {
    const lunch = { days: null, from: "12:00", until: "14:00" };

    assert.equal(offerIsOnNow(lunch, friday3pm), false);
    assert.equal(offerIsOnNow(lunch, new Date("2026-12-11T13:00:00Z")), true);
});

test("one open end still reads", () => {
    assert.equal(offerIsOnNow({ days: null, from: "09:00", until: null }, friday3pm), true);
    assert.equal(offerIsOnNow({ days: null, from: null, until: "10:00" }, friday3pm), false);
});

test("a window past midnight is on after midnight", () => {
    // Happy hour, 6pm until 1am (H8).
    const overnight = { days: null, from: "18:00", until: "01:00" };

    assert.equal(offerIsOnNow(overnight, new Date("2026-12-11T19:00:00Z")), true);
    assert.equal(offerIsOnNow(overnight, friday0030), true);
    // And the boundary itself is out, as the database has it.
    assert.equal(offerIsOnNow(overnight, new Date("2026-12-11T01:00:00Z")), false);
    assert.equal(offerIsOnNow(overnight, friday3pm), false);
});

test("it reads the shop's clock, not the reader's", () => {
    const morning = { days: null, from: "09:00", until: "11:00" };

    // 23:30 UTC is 10:30 the next morning in Sydney.
    const late = new Date("2026-12-10T23:30:00Z");

    assert.equal(offerIsOnNow(morning, late, "Europe/London"), false);
    assert.equal(offerIsOnNow(morning, late, "Australia/Sydney"), true);
});
