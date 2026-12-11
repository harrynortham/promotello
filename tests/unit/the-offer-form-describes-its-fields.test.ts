import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// What the offer form tells a person about a field, and whether
// anybody but a sighted reader is told it.
//
// Read rather than imported: the unit runner loads plain TypeScript
// and these are .tsx files.
const form = readFileSync("components/offer-editor-fields.tsx", "utf8");
const page = readFileSync("app/(marketing)/offers/[slug]/page.tsx", "utf8");

// Every hint on the form, in the order it is written.
const hints = [...form.matchAll(/hint=(?:"([^"]*)"|\{`([^`]*)`\})/g)].map(
    (found) => found[1] ?? found[2],
);

test("a hint names a heading the offer's own page actually has", () => {
    // The description's hint said "The line under the offer on the
    // card." for as long as the old browse card put it there. Since
    // the one design (214) the card has one line under its headline
    // and that line is when the offer can be used, so the description
    // appeared nowhere the hint sent anyone looking.
    assert.ok(
        hints.some((hint) => /under "What you get" on the offer's own page/.test(hint)),
        `no hint names "What you get":\n${hints.join("\n")}`,
    );
    assert.ok(
        hints.some((hint) => /under "Offer terms" on the offer's own page/.test(hint)),
        `no hint names "Offer terms":\n${hints.join("\n")}`,
    );

    // And the page has both headings, so neither hint is a promise
    // the page stopped keeping.
    assert.match(page, />\s*What you get\s*</);
    assert.match(page, />\s*Offer terms\s*</);
});

test("no hint still sends a person to the card", () => {
    for (const hint of hints) {
        assert.doesNotMatch(
            hint,
            /line under the offer/,
            `"${hint}" points at a line the card does not draw`,
        );
    }
});

test("two fields never claim the same place", () => {
    const said = hints.map((hint) => hint.trim());

    assert.equal(
        new Set(said).size,
        said.length,
        `two fields share a hint:\n${said.join("\n")}`,
    );
});

test("the hint and the mistake are announced with the control", () => {
    // They were a span and an alert sitting beside the field with
    // nothing pointing at them: a screen reader read the label and
    // the box and stopped, so "Leave it empty if there isn't one."
    // -- the line whose whole job is to say a required-looking field
    // is optional -- was never heard.
    assert.match(form, /const hintId = hint \? `\$\{base\}-hint` : undefined;/);
    assert.match(form, /<span id=\{hintId\}/);
    assert.match(form, /const described = \[hintId, errorId\]/);
    assert.match(form, /"aria-describedby":/);
});

test("a field with a mistake says so, which is what draws 245's coral", () => {
    // The dark field carries aria-invalid:border-[#FF6B4A] and
    // nothing on this form was setting it, so the coral border it
    // was built for could never appear.
    assert.match(form, /"aria-invalid": error \? true : props\["aria-invalid"\]/);

    const field = readFileSync("components/dark-field.tsx", "utf8");
    assert.match(field, /aria-invalid:border-\[#FF6B4A\]/);
});

test("the attributes go to the control the label points at", () => {
    // A Field may hold more than one child -- the expiry date has a
    // pill beside its input -- and one wrapping a picker or a group
    // has no single control at all, so this is by id, never by
    // position.
    assert.match(form, /if \(props\.id !== htmlFor\) return child;/);
    assert.match(form, /htmlFor\s*\?\s*Children\.map\(children/);
});
