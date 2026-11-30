import assert from "node:assert/strict";
import { test } from "node:test";

import { actionLabel, headlineFor, type Standing } from "@/lib/billing-state";
import { plans } from "@/lib/billing";

// The top of the billing page, in every state it has. Money is the
// one place the product must not guess: each of these asserts the
// date and the figure are the real ones, and that a state with
// nothing true to say says nothing.

const standing = (over: Partial<Standing> = {}): Standing => ({
    status: "active",
    planKey: "pro_monthly",
    tier: "pro",
    cancelAtPeriodEnd: false,
    hasPaymentMethod: true,
    trialEnd: null,
    periodEnd: "24 February 2027",
    founding: false,
    ...over,
});

test("no subscription is Free, and the next step is to look at Pro", () => {
    const head = headlineFor(null);

    assert.equal(head.title, "Free");
    assert.equal(head.action, "see_pro");
    assert.equal(actionLabel(head.action), "See Pro");
    assert.equal(head.pastDue, false);
});

test("a trial with no card says it stops, not that it charges", () => {
    const head = headlineFor(
        standing({ status: "trialing", hasPaymentMethod: false, trialEnd: "24 February 2027", periodEnd: null }),
    );

    assert.equal(head.title, "Pro, free until 24 February 2027");
    assert.match(head.detail!, /stops on 24 February 2027 unless you add one/);
    assert.doesNotMatch(head.detail!, /payment is taken/);
    assert.equal(head.action, "add_card");
});

test("a trial with a card names the date and the amount", () => {
    const head = headlineFor(
        standing({ status: "trialing", hasPaymentMethod: true, trialEnd: "24 February 2027", periodEnd: null }),
    );

    assert.equal(head.title, "Pro, free until 24 February 2027");
    assert.equal(head.detail, `Your first payment of ${plans.pro_monthly.price} a month is taken on 24 February 2027.`);
    assert.equal(head.action, "update_card");
});

test("active names the next payment, and the price comes from lib/billing", () => {
    const head = headlineFor(standing());

    assert.equal(head.title, "Pro, next payment 24 February 2027");
    assert.equal(head.detail, `${plans.pro_monthly.price} a month, on 24 February 2027.`);
});

test("cancelling says what they keep and that nothing more is charged", () => {
    const head = headlineFor(standing({ cancelAtPeriodEnd: true }));

    assert.equal(head.title, "Pro until 24 February 2027");
    assert.match(head.detail!, /You keep everything until then/);
    assert.match(head.detail!, /nothing more is charged/);
    // Nothing to press: they have already decided.
    assert.equal(head.action, null);
});

test("past due is the one state that shouts, and asks for the card", () => {
    for (const status of ["past_due", "unpaid"]) {
        const head = headlineFor(standing({ status }));

        assert.equal(head.pastDue, true, status);
        assert.equal(head.action, "update_card", status);
        assert.match(head.title, /payment overdue/, status);
    }
});

test("a founding member keeps the pill, whatever the state", () => {
    for (const over of [
        { status: "trialing", trialEnd: "1 March 2027", hasPaymentMethod: false },
        { status: "active" },
        { cancelAtPeriodEnd: true },
        { status: "past_due" },
    ]) {
        const head = headlineFor(standing({ ...over, planKey: "pro_founding_monthly", founding: true }));

        assert.equal(head.foundingPill, true, JSON.stringify(over));
        // And the headline is the plan, not the billing label.
        assert.doesNotMatch(head.title, /founding member/);
    }
});

// Most real subscriptions carry no price id and no period end -- 20
// of 21 in production when this was written -- so "we have no date"
// is the ordinary case. The card still has to say something.
test("every state says something, even without a date", () => {
    for (const over of [
        { status: "active", periodEnd: null },
        { status: "trialing", trialEnd: null, periodEnd: null },
        { status: "incomplete", periodEnd: null },
        { status: "paused", periodEnd: null },
    ]) {
        const head = headlineFor(standing(over));

        assert.ok(head.detail, `${over.status} said nothing`);
        assert.ok(head.detail!.length > 10, `${over.status} said almost nothing`);
    }
});

test("active without a date still says it renews", () => {
    const head = headlineFor(standing({ periodEnd: null }));

    assert.match(head.detail!, /renew/i);
    // And it does not invent a date.
    assert.doesNotMatch(head.detail!, /\d{1,2} [A-Z][a-z]+/);
});

test("a status we have no sentence for names the status rather than guessing", () => {
    const head = headlineFor(standing({ status: "incomplete", periodEnd: null }));

    assert.equal(head.title, "Pro");
    assert.match(head.detail!, /incomplete/);
});

// A subscription whose price id we cannot map -- an older price, one
// made by hand in Stripe, seeded data -- must never read as Free. It
// did: the sample business was active on Pro with a null price_id,
// and the page told it that it was on the free plan.
test("a plan we cannot name is still not Free", () => {
    const head = headlineFor(standing({ planKey: null, tier: "pro" }));

    assert.equal(head.title, "Pro, next payment 24 February 2027");
    assert.notEqual(head.title, "Free");
    // And no price, because we do not know which one it is.
    assert.doesNotMatch(head.detail!, /£/);
});

test("no tier either still says something true, and never Free", () => {
    const head = headlineFor(standing({ planKey: null, tier: null }));

    assert.match(head.title, /^Your plan/);
    assert.doesNotMatch(head.title, /Free/);
});

test("no price or date is ever written out by hand", () => {
    const head = headlineFor(standing({ planKey: "pro_founding_monthly", founding: true }));

    assert.match(head.detail!, new RegExp(plans.pro_founding_monthly.price.replace("£", "\\£")));
});
