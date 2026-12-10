import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { CARD_SMALL } from "@/lib/card-design";

// The third size of the shared cards (230, 231, 232), drawn on a
// place's own page and nowhere else.

test("the small row is fixed px, never scaled", () => {
    // A row is as wide as its column. cqw would make a 19px headline
    // something else in a narrower one, and 232 measures these off
    // the page.
    const said = JSON.stringify(CARD_SMALL);

    assert.doesNotMatch(said, /cqw/, "a small value is scaling with the width");

    // The sizes 232 writes down.
    assert.equal(CARD_SMALL.headline.fontSize, "19px");
    assert.equal(CARD_SMALL.line.fontSize, "14px");
    assert.equal(CARD_SMALL.label.fontSize, "11px");
    assert.equal(CARD_SMALL.button.minHeight, "44px");
    assert.equal(CARD_SMALL.stamp.size, "24px");
    assert.equal(CARD_SMALL.radius, "16px");
    assert.equal(CARD_SMALL.tear.bite, "24px");
});

// The label inherited the page's 1.5 leading and made every row 2.5px
// taller than 231 draws it.
test("the label keeps the font's own leading", () => {
    assert.equal(CARD_SMALL.label.lineHeight, "normal");
});

test("light and full are still container units", () => {
    const design = readFileSync("lib/card-design.ts", "utf8");
    const before = design.slice(0, design.indexOf("export const CARD_SMALL"));

    // Everything the other two sizes use is still held(), which is
    // what makes one drawing work at any width. The small block is
    // the only px in the file.
    assert.match(before, /export const CARD_BAND[\s\S]*?held\(/);
    assert.match(before, /export const CARD_STAMPS[\s\S]*?held\(/);
});

test("only a place's page draws the small size", () => {
    const places = ["components/place-page.tsx", "components/place-offers.tsx", "app/admin/cards/page.tsx"];

    for (const file of places) {
        assert.match(readFileSync(file, "utf8"), /size="small"/, `${file} should draw it`);
    }

    // The customer's own screens keep the light and full cards.
    for (const file of [
        "app/dashboard/offers/offer-list.tsx",
        "app/dashboard/stamp-cards/card-parts.tsx",
        "app/dashboard/page.tsx",
    ]) {
        assert.doesNotMatch(readFileSync(file, "utf8"), /size="small"/, `${file} should not`);
    }
});

test("a spent offer has nothing to press", () => {
    const card = readFileSync("components/cards/offer-card.tsx", "utf8");

    // 232 draws "Done" and "None left" as words in the stub, not as
    // buttons: there is nothing left to do with either.
    assert.match(card, /spent \? \(\s*<SmallSaid>\{state === "used" \? "Done" : "None left"\}<\/SmallSaid>/);
    assert.match(card, /colour=\{spent \? null : band\}/);
});

test("the stamp card's small row has no tear, and its stamps go in the stub", () => {
    const card = readFileSync("components/cards/stamp-card.tsx", "utf8");
    const small = card.slice(card.indexOf('if (size === "small")'), card.indexOf("return (\n        <CardShell"));

    assert.doesNotMatch(small, /SmallTear/, "a card is not torn off anything");
    assert.match(small, /<SmallStub[\s\S]*?<SmallStamps/, "the stamps sit in the stub");
});

// Read rather than imported: node --test runs this without a JSX
// loader, so a .tsx cannot be pulled in here.
test("three offers show, and the rest open in place", () => {
    const list = readFileSync("components/place-offers.tsx", "utf8");

    assert.match(list, /OFFERS_SHOWN = 3/);

    // 232's words, and a button rather than a link: the rest open
    // here, without a new page.
    assert.match(list, /Show \{more\} more \{more === 1 \? "offer" : "offers"\}/);
    assert.doesNotMatch(list, /href=\{[^}]*more/i);
});
