import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// /me is the page a customer lands on from the logo in the customer
// header, wherever they tap it (mockups 196 to 199). It is the one
// public page about Promotello that is written for the person holding
// the phone, so the rule the header and the footer each have a test for
// applies here too: nothing about running a place, except the single
// line the footer carries.
//
// Read as source, because what matters is what the file can reach.
// Comments are stripped first -- this one names the routes it forbids.
const source = readFileSync(new URL("../../app/me/page.tsx", import.meta.url), "utf8");
const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

test("the page sends nobody to the business side", () => {
    for (const phrase of ["/business", "/pricing", "/features", "Claim your free page", "/admin"]) {
        assert.ok(
            !code.includes(phrase),
            `/me reaches ${phrase}: the only business words on this page are the footer's one line`,
        );
    }
});

test("it wears the customer header and the customer footer", () => {
    assert.ok(code.includes("CustomerHeader"), "/me must use the shared customer header");
    assert.ok(
        code.includes('<CustomerFooter variant="public" />'),
        "/me is a page a stranger may be reading, so the footer is the public one",
    );
    // The marketing chrome is for somebody deciding whether to sell
    // through Promotello, and it carries Pricing and Features.
    for (const wrong of ["MarketingHeader", "MarketingFooter", "SiteHeader"]) {
        assert.ok(!code.includes(wrong), `/me must not wear ${wrong}`);
    }
});

test("it is a page search engines may have", () => {
    assert.ok(!code.includes("noindex") && !code.includes("robots"), "the placeholder's noindex is gone");
    assert.ok(/alternates:\s*\{\s*canonical:\s*"\/me"\s*\}/.test(code), "it says which address it is");
    assert.ok(/description:\s*\n?\s*"/.test(code), "it has a description of its own");

    const sitemap = readFileSync(new URL("../../app/sitemap.ts", import.meta.url), "utf8");
    assert.ok(/"\/me"/.test(sitemap), "and the sitemap offers it");
});

test("the two cards are pictures, not controls", () => {
    // 196 to 199 draw them as drawings of a stamp card and an offer.
    // They were a card with a lime "Show it when you pay" button on
    // it, which read as a thing to press on a page where the only
    // thing to press is the headline's button.
    //
    // The cards are components/cards now, so what this file has to get
    // right is which use it asks for and that it adds nothing of its
    // own: "picture" is the default, and it is the one that renders
    // role="img" with nothing focusable.
    const pictures = readFileSync(new URL("../../app/me/pictures.tsx", import.meta.url), "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");

    for (const control of ["<button", "<a ", "<Link", "href", "onClick", "tabIndex", "hover:", "action="]) {
        assert.ok(!pictures.includes(control), `the pictures contain ${control}: they are drawings`);
    }

    assert.ok(!/use=["{]/.test(pictures), "picture is the default use, and the one with nothing to press");

    // The colours are the palette's names, not hexes copied out of it.
    assert.ok(!/#[0-9A-Fa-f]{6}/.test(pictures), "no card colour is written out here");
    assert.ok(
        pictures.includes('colour="mint"') && pictures.includes('colour="tangerine"'),
        "the two the mockups draw",
    );

    // Each leans on a wrapper, not on the card: a rotated box is the
    // wrong box for a container query to measure.
    assert.ok(
        pictures.includes('transform: "rotate(-2deg)"') && pictures.includes('transform: "rotate(2deg)"'),
        "the pair lean opposite ways",
    );
});

test("the button is the one thing the page asks for, and it goes to the customer area", () => {
    assert.ok(code.includes('variant="ink"'), "on cream, the button that finishes the page is ink");
    assert.ok(code.includes('"/login?next=/dashboard"'), "signed out it signs in, then goes to their things");
    assert.ok(code.includes('user ? "/dashboard"'), "signed in it goes straight there");
    assert.ok(
        code.includes("Go to my offers and stamp cards") && code.includes("You're signed in as"),
        "and it says so in the mockup's words",
    );
});
