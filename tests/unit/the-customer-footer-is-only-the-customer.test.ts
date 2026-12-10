import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The footer that goes with the customer header (mockup 209). It is not
// the marketing footer, and the difference is the point: six columns of
// what Promotello sells a business become one line, and only on a page
// a stranger might be reading.
//
// Read as source rather than imported, because the links and the one
// business line are in the component itself. The header's list is its
// own module and has its own test next door.

const source = readFileSync(
    new URL("../../components/site/customer-footer.tsx", import.meta.url),
    "utf8",
);

// Comments in this file quote the words it must not show, so they are
// stripped before the file is searched -- the same trap two other tests
// in this folder fell into.
const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

// Added 9 Dec 2026, after it shipped without them: the registered
// name, number and office. 209 does not draw them, and these pages
// carried them until the marketing footer was taken off them.
test("it still says who runs Promotello", () => {
    assert.ok(code.includes("companyDisclosure"), "the disclosure comes from lib/legal.ts");
    assert.ok(
        !code.includes("17546946"),
        "the company number is never typed out: lib/legal.ts is the one place it lives",
    );
});

test("the marketing footer's columns are not in it", () => {
    // Its six column headings and what hangs off them. "How it works",
    // "Help" and "Contact" are in both, and belong in both.
    for (const phrase of [
        "Features",
        "Pricing",
        "FAQ",
        "Blog",
        "About",
        "Getting started",
        "QR posters",
        "Your page",
        "Restricted businesses",
        "Refunds",
    ]) {
        assert.ok(
            !code.includes(phrase),
            `"${phrase}" belongs to the marketing footer, not this one`,
        );
    }
});

test("there is no sign-up form and no social icon", () => {
    for (const phrase of ["<form", "newsletter", "Subscribe", "@promotello", "twitter", "instagram", "FiTwitter", "FiInstagram"]) {
        assert.ok(!code.toLowerCase().includes(phrase.toLowerCase()), `"${phrase}" is not in this footer`);
    }
});

test("the only business link is Claim your free page", () => {
    // Every href in the file, and where each one goes.
    const hrefs = [...code.matchAll(/href="([^"{]+)"/g)].map((m) => m[1]);

    for (const href of hrefs) {
        assert.ok(
            !href.startsWith("/business"),
            `${href} is the business side: the only business link here is Claim your free page, which goes to /`,
        );
        assert.ok(!href.startsWith("/admin"), `${href} is not in this footer`);
    }

    assert.ok(code.includes("Claim your free page"), "the public version keeps the one business line");
});

test("the customer area's version has no business line at all", () => {
    // The line is behind forStrangers, which is variant === "public".
    // If that guard goes, the area version starts selling a page to
    // somebody who already signed up.
    assert.match(code, /const forStrangers = variant === "public"/);
    const business = code.indexOf("Claim your free page");
    const guard = code.lastIndexOf("forStrangers &&", business);

    assert.ok(
        guard !== -1 && business - guard < 700,
        "Claim your free page is not behind the public-only guard any more",
    );
});

test("the links go where the routes actually are", () => {
    // 209 draws Terms at /terms and Privacy at /privacy, which have
    // never existed in this app -- they are under /legal. Help and
    // How it works are the customer's own, under /me: /help and
    // /how-it-works are the business half.
    assert.ok(code.includes('href: "/legal/terms"'));
    assert.ok(code.includes('href: "/legal/privacy"'));
    assert.ok(code.includes('href: "/me/help"'));
    assert.ok(!code.includes('href: "/terms"'), "/terms is a 404");
    assert.ok(!code.includes('href: "/privacy"'), "/privacy is a 404");
});

// Every link in it lands inside the customer's own half of the site.
// Help and Contact used to go to the marketing pages, which put the
// business header and footer around somebody writing in about a stamp
// card.
test("help and contact are the customer's own, not the business ones", () => {
    assert.ok(code.includes('href: "/me/help"'));
    assert.ok(code.includes('href: "/me/contact"'));
    assert.ok(!code.includes('href: "/contact"'), "/contact is the business one");
    assert.ok(!code.includes('href: "/help"'), "/help is the business one");
});
