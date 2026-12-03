import { strict as assert } from "node:assert";
import { test } from "node:test";

import { brandedEmail, emailShell } from "@/lib/email";

// Dark mode in an email is three things that have to agree: the meta
// tags that tell a client we have both, the rules that repaint the
// shell, and a logo that is readable either way up.
//
// None of it shows in a screenshot of the light version, which is why
// it is worth a test: the dark half is only ever seen by somebody
// whose phone happens to be set that way.

test("the shell tells a client it has both schemes", () => {
    const html = emailShell({ rows: "<tr><td>Hello</td></tr>" });

    assert.ok(html.includes('<meta name="color-scheme" content="light dark">'));
    assert.ok(html.includes('<meta name="supported-color-schemes" content="light dark">'));

    // The rules themselves, and the Outlook.com copy of them.
    assert.ok(html.includes("@media (prefers-color-scheme:dark)"));
    assert.ok(html.includes("[data-ogsc]"));
});

test("the logo is an icon that works either way up, and a name that is text", () => {
    const html = emailShell({ rows: "" });

    // One file, not a light one and a dark one: the icon carries its
    // own ink tile, so it reads on paper and on ink alike. Gmail and
    // Outlook.com recolour an email without honouring the dark rules,
    // and they never recolour an image.
    assert.ok(html.includes("promotello-email-icon-paper-120.png"));
    assert.ok(!html.includes("promotello-email-logo-dark.png"));

    // The name is live text, so it follows the scheme and still reads
    // with images blocked.
    assert.ok(html.includes(">promotello<"));
    assert.ok(html.includes('class="p-text"'));

    // The icon is decorative beside it, so a screen reader hears the
    // name once rather than twice.
    assert.ok(!html.includes('alt="Promotello"'));
});

test("the card and the tiles carry the classes the dark rules need", () => {
    const { html } = brandedEmail({
        title: "Your sign-in code",
        paragraphs: ["Type this into the page you just came from."],
        code: "482915",
        footer: "You asked to sign in.",
    });

    for (const className of ["p-page", "p-card", "p-tile", "p-text", "p-muted"]) {
        assert.ok(html.includes(`class="${className}"`) || html.includes(`${className}"`),
            `${className} is not on anything`);
    }

    // Light stays inline, because Gmail drops the style block.
    assert.ok(html.includes('style="background:#FFFFFF;border-radius:18px'));
});

test("the button is ink with white on it, and flips in dark mode", () => {
    const { html } = brandedEmail({
        title: "Two for £5 is live",
        paragraphs: ["It is on your page now."],
        action: { label: "See it", url: "https://www.promotello.com/@oddsock" },
        footer: "You follow this place.",
    });

    // Lime was about 1.3:1 against white, and the clients that
    // recolour an email for dark mode turned it a murky green.
    assert.ok(!html.includes("background:#C8F53C;"), "the button is still lime");

    const button = html.slice(html.indexOf('class="email-button"'));
    assert.ok(button.includes("background:#151412"), "the button is not ink");
    assert.ok(button.includes("color:#FFFFFF"), "the button is not white on ink");

    // And the rule that flips it, in both places the shell repeats.
    assert.ok(html.includes(".email-button{background:#FFFFFF!important;color:#151412!important}"));
    assert.ok(html.includes("[data-ogsc] .email-button{background:#FFFFFF!important;color:#151412!important}"));

    // The link under it, for a client that strips the button.
    assert.ok(html.includes("Or open this link:"));
});
