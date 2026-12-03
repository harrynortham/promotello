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
