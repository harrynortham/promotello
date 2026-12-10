import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// How it works, for customers (218, 219), and the links that now
// point at it.

const PAGE = readFileSync("app/me/how-it-works/page.tsx", "utf8");

test("the customer footer's How it works is the customer's one", () => {
    const footer = readFileSync("components/site/customer-footer.tsx", "utf8");
    const marketing = readFileSync("components/site/footers.tsx", "utf8");

    assert.match(footer, /href: "\/me\/how-it-works"/);
    assert.doesNotMatch(footer, /href: "\/how-it-works"/);

    // The marketing footer still points at the business page: that
    // one is for somebody deciding whether to run a place.
    assert.match(marketing, /href: "\/how-it-works"/);
});

test("/me links on to the long version", () => {
    assert.match(readFileSync("app/me/page.tsx", "utf8"), /More on how it works/);
});

test("it is indexable and in the sitemap", () => {
    assert.match(PAGE, /alternates: \{ canonical: "\/me\/how-it-works" \}/);
    assert.doesNotMatch(PAGE, /noindex/);
    assert.match(readFileSync("app/sitemap.ts", "utf8"), /"\/me\/how-it-works"/);
});

test("the two cards are pictures, leaning two degrees each way", () => {
    assert.equal(PAGE.match(/use="picture"/g)?.length, 2);
    assert.match(PAGE, /rotate-\[2deg\]/);
    assert.match(PAGE, /rotate-\[-2deg\]/);
    assert.match(PAGE, /aria-hidden="true"/);
});

test("nothing on it is addressed to a business", () => {
    // The footer's one line is the only mention, and it is not in
    // this file.
    for (const word of ["/business", "Claim your free page", "for business"]) {
        assert.doesNotMatch(PAGE, new RegExp(word), word);
    }
});

test("an offer's end date is not promised", () => {
    // expires_at is nullable (20270404090000): an offer can run until
    // the business stops it, so the page says some, not each.
    assert.match(PAGE, /Some offers have an end date/);

    // The comment above it quotes the mockup's line, so only the
    // copy itself is checked.
    assert.doesNotMatch(PAGE, /answer:\s*\n?\s*"Each offer has an end date/);
});
