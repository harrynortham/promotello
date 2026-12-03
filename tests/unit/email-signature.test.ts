import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { SIGNATURE_HTML, signatureText } from "@/lib/email-signature";
import { companyDisclosure } from "@/lib/legal";
import { socialProfiles } from "@/lib/site";
import { asHtml, withSignature } from "@/lib/outreach-queue";

// The file is what a person edits; the constant is what the server
// sends. Inlined because a file read from the repo is not something a
// server bundle can be relied on to carry — so this is the thing that
// notices when the two stop matching.
test("the inlined signature is the file", () => {
    const file = readFileSync("marketing/email/signature.html", "utf8").trim();

    assert.equal(SIGNATURE_HTML, file);
});

test("the registered office appears once, in each part", () => {
    // It used to be appended to the body on its own. The signature
    // carries it now, and printing both would have put the company
    // number in twice on every cold email.
    const body = withSignature("Hi Sam,\n\nHave a look at your page.");
    const html = asHtml(body);

    const count = (value: string, needle: string) => value.split(needle).length - 1;

    assert.equal(count(body, "17546946"), 1, "once in the text part");
    assert.equal(count(html, "17546946"), 1, "once in the HTML part");
});

test("the HTML carries the real signature, not the written-out one", () => {
    const html = asHtml(withSignature("Hi Sam,\n\nHave a look at your page."));

    assert.ok(html.includes(SIGNATURE_HTML), "the markup is there");
    assert.ok(html.includes("Have a look at your page"), "and so is the letter");

    // The plain-text stand-in is taken back off, or the name would be
    // printed above the picture of itself.
    assert.ok(!html.includes("Promotello — Local offers, real customers"), "no text sign-off left in");
});

test("the letter is still the letter", () => {
    const body = withSignature("Hi Sam,\n\nHave a look.");

    assert.ok(body.startsWith("Hi Sam,"), "it opens with the letter");
    assert.ok(body.includes("Harry Northam"), "and ends signed");
});

// The five social icons are gone: they were Google Drive images, which
// arrive blocked or broken often enough not to be worth it, and the
// social row is off everywhere else until there is a following to send
// anybody to (see emailSocialRow() in lib/email.ts). Instagram stays
// as a text link, and the URL has to be the one the rest of the site
// uses -- the HTML file cannot import, so this is what keeps them in
// step.
test("the only social link is Instagram, at the address the site uses", () => {
    const instagram = socialProfiles.find((profile) => profile.network === "instagram");

    assert.ok(instagram, "there is no Instagram profile to match against");
    assert.ok(SIGNATURE_HTML.includes(`href="${instagram.url}"`));

    // Nothing from Drive, and no other network.
    assert.ok(!SIGNATURE_HTML.includes("googleusercontent.com"));

    for (const profile of socialProfiles) {
        if (profile.network === "instagram") continue;
        assert.ok(
            !SIGNATURE_HTML.includes(profile.url),
            `${profile.network} is still on the signature`,
        );
    }
});

// The company line is typed into the signature, because the HTML file
// cannot call anything. This is what stops it drifting from the one
// every other page and email prints.
test("the signature's company line is the one companyDisclosure() gives", () => {
    const line = companyDisclosure();

    // The HTML wraps it across lines, so compare on collapsed spaces.
    const flat = SIGNATURE_HTML.replace(/\s+/g, " ");

    assert.ok(flat.includes(line), "the signature's company line has drifted");
    assert.ok(signatureText().includes(line), "the text version has drifted");
});

// The signature names its own ink rather than leaving the colour to
// the client. That is a deliberate choice and the opposite of the one
// the transactional emails make, so it is worth pinning: a client that
// honours dark mode darkens the page and leaves a set colour alone,
// which is a trade Harry made with his eyes open after seeing it.
//
// If this ever needs to go back to letting the client flip the text,
// the change is to drop these colours and put color:inherit back on
// the two links -- not to quietly edit one of the two files.
test("the signature sets its own ink, on the text and on the links", () => {
    const ink = "#151412";

    // The wrapper, so anything inside starts from it.
    assert.ok(SIGNATURE_HTML.includes(`color: ${ink}`));

    // Both links, which Gmail would otherwise paint its own blue.
    const links = [...SIGNATURE_HTML.matchAll(/<a\b[^>]*style="([^"]*)"/g)].map((m) => m[1]);
    assert.equal(links.length, 2, "there should be two links");

    for (const style of links) {
        assert.ok(style.includes(`color: ${ink}`), "a link does not set its colour");
        assert.ok(style.includes("text-decoration: none"), "a link is underlined");
        assert.ok(style.includes("font-weight: bold"), "a link is not bold");
    }

    // No lime: it goes murky when a client recolours for dark mode.
    assert.ok(!SIGNATURE_HTML.toUpperCase().includes("C8F53C"));
});

// The icon is the one with the thin white border, which is what keeps
// it readable on a dark background, and it is served from the site
// because the HTML gets pasted into Gmail, outside the app.
test("the icon is the white tile, absolute and sized both ways", () => {
    assert.ok(
        SIGNATURE_HTML.includes(
            "https://www.promotello.com/brand/promotello-email-icon-white-120.png",
        ),
    );

    // Attributes and inline sizes, because clients honour different ones.
    assert.ok(SIGNATURE_HTML.includes('width="56"'));
    assert.ok(SIGNATURE_HTML.includes('height="56"'));
    assert.ok(SIGNATURE_HTML.includes("width: 56px"));
    assert.ok(SIGNATURE_HTML.includes("height: 56px"));

    // One image, and nothing served from Drive.
    assert.equal(SIGNATURE_HTML.match(/<img\b/g)?.length, 1);
});
