import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";

import { suggestedWords } from "@/app/(business)/business/(business-dashboard)/[businessId]/posters/suggested-words";

// M5. Step 2 previewed "COLLECT 4 STAMPS / Get a free coffee" with the
// card drawn on the sheet. What printed was "COLLECT 4 STAMPS / See
// what's on at <place>" with offer wording underneath -- "Claim it
// free on Promotello, then show your code when you pay" -- and no card.
//
// Two causes. The preview passed the card's headline by faking an
// offer, which the print page did not do, and the print page passed
// card={null} outright. suggestedWords() exists so the placeholder and
// the sheet cannot drift; only its eyebrow was ever handed to the
// poster.

const CARD = { stamps_required: 4, reward: "A free coffee" };

test("a stamp card's suggested words are about the card", () => {
    const words = suggestedWords({
        target: "stamp_card",
        businessName: "Odd Sock Coffee",
        card: CARD,
    });

    assert.equal(words.eyebrow, "Collect 4 stamps");
    assert.equal(words.headline, "Get a free coffee");
    // Not the business-page line, which is what printed.
    assert.doesNotMatch(words.headline, /See what's on/);
});

// Both callers have to hand the poster the same two fallbacks, or the
// sheet drifts from the preview again.
const POSTER = "components/qr-poster.tsx";
const PRINT =
    "app/(business)/business/(business-dashboard)/[businessId]/posters/[codeId]/print/page.tsx";
const PREVIEW =
    "app/(business)/business/(business-dashboard)/[businessId]/posters/poster-preview.tsx";

test("the poster takes a headline fallback, not just an eyebrow", () => {
    const source = fs.readFileSync(POSTER, "utf8");

    assert.match(source, /headlineFallback\?: string \| null;/);
    // Used in the title, ahead of the component's own guesses.
    assert.match(source, /headline\?\.trim\(\) \|\|\s*\n\s*headlineFallback\?\.trim\(\)/);
});

test("the print page sends the card and both fallbacks", () => {
    const source = fs.readFileSync(PRINT, "utf8");

    assert.match(source, /eyebrowFallback=\{words\.eyebrow\}/);
    assert.match(source, /headlineFallback=\{words\.headline\}/);
    // The card itself, which was hard-coded null.
    assert.doesNotMatch(source, /card=\{null\}/);
    assert.match(source, /stampsRequired: data\.stampCard\.stamps_required/);
});

test("the preview no longer dresses a card up as an offer", () => {
    const source = fs.readFileSync(PREVIEW, "utf8");

    assert.match(source, /headlineFallback=\{headlineFallback\}/);
});

test("a card poster's scan line is about joining, not claiming", () => {
    const source = fs.readFileSync(POSTER, "utf8");

    assert.match(source, /Scan to start collecting/);
    // The offer wording is still there for offers.
    assert.match(source, /Claim it free on Promotello/);
});
