import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { accountMenu } from "@/lib/account-menu";
import { CUSTOMER_LINKS, CUSTOMER_HOME } from "@/lib/customer-menu";

// The customer header (mockup 206) and the one menu behind the avatar
// (mockup 211).
//
// This test held a stricter rule until 211: that nothing about running
// a place could appear in this header or its menu, for anybody. The
// menu is shared with the marketing pages now, and somebody who runs a
// place sees their place in it, wherever they are. The rule that
// survives -- the one docs/ACCOUNT-MENU.md is a list of failures of --
// is that a person is shown their own situation and nobody else's:
//
//   nothing about business reaches somebody who has no place.
//
// So the bar is still customer-only for everyone, and the menu is
// customer-only for a customer. tests/unit/account-menu.test.ts holds
// the other four situations.

const header = readFileSync(
    new URL("../../components/site/customer-header.tsx", import.meta.url),
    "utf8",
);

test("the bar beside the logo is the same four links for everybody", () => {
    assert.deepEqual(
        CUSTOMER_LINKS.map((link) => link.label),
        ["Home", "Stamp cards", "Offers", "Places"],
    );
    // "You" was a fifth tab pointing at /account. It is "Your account"
    // in the menu now, and nothing else should have taken its place.
    assert.deepEqual(
        CUSTOMER_LINKS.map((link) => link.short),
        ["Home", "Cards", "Offers", "Places"],
    );

    for (const link of CUSTOMER_LINKS) {
        assert.ok(
            !link.href.startsWith("/business") && !link.href.startsWith("/admin"),
            `"${link.label}" points at ${link.href}: the bar never links to the business side`,
        );
    }

    assert.ok(!CUSTOMER_HOME.startsWith("/business"), "the logo never goes to the business home page");
});

test("the bar cannot find out whether the person runs a place", () => {
    // The bar is the same for everybody, so nothing in it may ask.
    // The menu asks -- in lib/account-menu.ts, where it is tested.
    for (const forbidden of ["useRunsABusiness", "useMyShops", "is_platform_admin", "accountLinks"]) {
        assert.ok(
            !header.includes(forbidden),
            `customer-header.tsx reads ${forbidden}, which is how a business row gets into the bar`,
        );
    }
});

test("the menu of somebody with no place holds nothing about business", () => {
    const menu = accountMenu({ shops: [] });
    const rows = menu.flatMap((group) => group.rows);

    for (const row of rows) {
        assert.ok(
            !row.href.startsWith("/business") && !row.href.startsWith("/admin"),
            `"${row.label}" points at ${row.href}: a customer's menu has no business in it`,
        );
    }

    const words = [...rows.map((row) => row.label), ...menu.map((group) => group.label ?? "")]
        .join(" ")
        .toLowerCase();

    for (const phrase of [
        "for business",
        "claim your free page",
        "pricing",
        "features",
        "view my page",
        "my dashboard",
        "business dashboard",
        "switch place",
        "your business",
        "scan a customer",
    ]) {
        assert.ok(!words.includes(phrase), `a customer is shown "${phrase}", which is not theirs`);
    }
});

// Signed out, the bar is the logo and one quiet Sign in button, on
// every width (mockup 206, scenario 1; the note under the customer
// header row in docs/restyle/DESIGN.md says why). It had a "How it
// works" link beside it, which took a reader of an offer's page away
// from the offer, so this is a test rather than a comment.
//
// Comments are stripped first, because the one above the button in the
// component quotes the words this looks for -- the trap two other tests
// in this folder fell into.
test("the signed-out bar sends nobody to the marketing pages", () => {
    const code = header.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

    for (const phrase of ["/how-it-works", "How it works", "/pricing", "/features"]) {
        assert.ok(
            !code.includes(phrase),
            `the customer header links to ${phrase}: signed out it is the logo and Sign in, nothing else`,
        );
    }
});
