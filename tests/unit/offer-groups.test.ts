import assert from "node:assert/strict";
import { test } from "node:test";

import { bestOffer, groupOf, groupOffers, whyNotLive } from "@/app/(business)/business/(business-dashboard)/[businessId]/offers/offer-groups";

const TODAY = "2026-11-27";

const base = {
    approval_status: "approved",
    expires_at: "2026-12-31",
    starts_at: null,
    draft_at: null,
    paused_at: null,
    plan_paused_at: null,
};

test("an offer out there working is live", () => {
    assert.equal(groupOf(base, TODAY), "live");
});

test("a date in the future is coming up, today is live", () => {
    assert.equal(groupOf({ ...base, starts_at: "2026-12-01" }, TODAY), "upcoming");
    assert.equal(groupOf({ ...base, starts_at: TODAY }, TODAY), "live");
    // Yesterday's start is not news.
    assert.equal(groupOf({ ...base, starts_at: "2026-11-01" }, TODAY), "live");
});

test("an expiry in the past is ended", () => {
    assert.equal(groupOf({ ...base, expires_at: "2026-11-26" }, TODAY), "ended");
    assert.equal(groupOf({ ...base, expires_at: TODAY }, TODAY), "live");
});

// A draft with a date that has been and gone is still a draft. It was
// never out there, so "ended" would be telling them it ran.
test("unfinished beats expired", () => {
    assert.equal(
        groupOf({ ...base, draft_at: "2026-10-01T00:00:00Z", expires_at: "2026-10-02" }, TODAY),
        "drafts",
    );
});

// The mockup has nowhere for these, and they are what a business
// looks for first when something is wrong.
test("rejected and suspended stay in the live list", () => {
    assert.equal(groupOf({ ...base, approval_status: "rejected" }, TODAY), "live");
    assert.equal(groupOf({ ...base, approval_status: "suspended" }, TODAY), "live");
});

test("every offer lands in exactly one pile", () => {
    const offers = [
        base,
        { ...base, paused_at: "2026-11-01T00:00:00Z" },
        { ...base, starts_at: "2026-12-05" },
        { ...base, expires_at: "2026-01-01" },
        { ...base, draft_at: "2026-11-01T00:00:00Z" },
    ];

    const groups = groupOffers(offers, TODAY);
    const total = Object.values(groups).reduce((n, list) => n + list.length, 0);

    assert.equal(total, offers.length);
    assert.deepEqual(
        Object.entries(groups).map(([name, list]) => [name, list.length]),
        [["live", 1], ["paused", 1], ["upcoming", 1], ["ended", 1], ["drafts", 1]],
    );
});

// M13. The filter said "Live (1)" about an offer nobody could claim,
// directly above a card reading "Paused by you". groupOf() never
// looked at either pause column.
test("a paused offer is not live, whoever paused it", () => {
    assert.equal(groupOf({ ...base, paused_at: "2026-11-01T00:00:00Z" }, TODAY), "paused");
    assert.equal(groupOf({ ...base, plan_paused_at: "2026-11-01T00:00:00Z" }, TODAY), "paused");
});

test("a draft that is also paused is still a draft", () => {
    // Unfinished beats everything, as it already did for an expiry.
    assert.equal(
        groupOf(
            { ...base, draft_at: "2026-11-01T00:00:00Z", paused_at: "2026-11-02T00:00:00Z" },
            TODAY,
        ),
        "drafts",
    );
});

test("an ended offer that was paused reads as ended", () => {
    // The date is the thing a business is looking for, and a paused
    // offer whose end date has gone by is over either way.
    assert.equal(
        groupOf({ ...base, expires_at: "2026-01-01", paused_at: "2026-11-01T00:00:00Z" }, TODAY),
        "ended",
    );
});

test("why it is not live, in the order it matters", () => {
    assert.equal(whyNotLive(base), null);
    // Unreachable since offers publish on creation
    // (20270401090000), and the label says that rather than implying
    // a queue.
    assert.equal(whyNotLive({ ...base, approval_status: "pending" }), "Not published");
    assert.equal(whyNotLive({ ...base, paused_at: "2026-11-01T00:00:00Z" }), "Paused by you");
    assert.match(whyNotLive({ ...base, plan_paused_at: "2026-11-01T00:00:00Z" })!, /Free plan/);

    // Ours before theirs: a business that un-pauses still has a plan.
    assert.match(
        whyNotLive({ ...base, paused_at: "x", plan_paused_at: "y" })!,
        /Free plan/,
    );
});

// It is a card that tells a shop what to do next, so it has to be
// right rather than present.
test("what worked best needs enough to compare", () => {
    const three = [
        { title: "a", used: 10 },
        { title: "b", used: 4 },
        { title: "c", used: 1 },
    ];

    assert.equal(bestOffer(three)?.title, "a");
    assert.equal(bestOffer(three.slice(0, 2)), null, "two is not a comparison");
    assert.equal(bestOffer([]), null);
});

test("offers nobody used are not a finding", () => {
    assert.equal(
        bestOffer([
            { title: "a", used: 0 },
            { title: "b", used: 0 },
            { title: "c", used: 3 },
        ]),
        null,
        "one offer with uses is not three",
    );
});

test("a tie has no winner", () => {
    assert.equal(
        bestOffer([
            { title: "a", used: 9 },
            { title: "b", used: 9 },
            { title: "c", used: 2 },
        ]),
        null,
    );
});
