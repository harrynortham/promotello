import assert from "node:assert/strict";
import { test } from "node:test";

import { newOfferEmail } from "@/lib/new-offer-email";

const offer = {
    title: "Free pastry with any hot drink",
    slug: "free-pastry-with-any-hot-drink-a7d2kq",
    discount: "Free pastry",
    description: "Before 10am, any weekday.",
    expires_at: "2026-12-24",
    businesses: { name: "Little Loaf" },
};

// The email palette is pasted into style attributes inside template
// literals (lib/brand.ts). A hex moved into a plain string would send
// the characters "${BRAND_FAINT}" to an inbox, and tsc would not
// notice, because it is valid text.
test("no colour constant reaches an inbox as its own name", () => {
    const { html } = newOfferEmail(offer, "someone@example.com", "unsub-token");

    assert.doesNotMatch(html, /\$\{[A-Za-z_]+\}/);

    for (const stale of ["#17233B", "#45506a", "#6b7387", "#aab1c2"]) {
        assert.ok(!html.includes(stale), `${stale} is still in the offer email`);
    }
});

test("it carries the offer and a way out", () => {
    const { html, subject } = newOfferEmail(offer, "someone@example.com", "unsub-token");

    assert.match(html, /Free pastry/);
    // Every marketing email has to carry one.
    assert.match(html, /unsub-token/);
    assert.equal(subject, "Free pastry with any hot drink");
});

// docs/VOICE.md: "Free late checkout: Free late checkout" is invisible
// in source and obvious in an inbox. The guard here used to be exact
// equality, so a headline built from the same words as the offer got
// through it.
test("the subject says the discount once", () => {
    assert.equal(
        newOfferEmail(offer, "a@example.com", "t").subject,
        "Free pastry with any hot drink",
    );

    // Still joined when they are genuinely different things.
    assert.equal(
        newOfferEmail({ ...offer, title: "Thursday is pastry day" }, "a@example.com", "t").subject,
        "Free pastry: Thursday is pastry day",
    );
});

test("a business's own words replace the description, escaped", () => {
    const { html } = newOfferEmail(
        offer,
        "a@example.com",
        "t",
        "New at {business}: {offer}. Grab it <script>alert(1)</script>",
    );

    assert.match(html, /New at /);
    assert.doesNotMatch(html, /<script>/);
});

test("without their words the offer's description is used", () => {
    const { html } = newOfferEmail(offer, "a@example.com", "t", null);

    assert.match(html, new RegExp(offer.description.slice(0, 20)));
});
