import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { CARD_PALETTE } from "@/lib/card-design";

// Every offer on these pages is the shared card (77, 220, 214).
//
// There were three hand-drawn ones before: an ink box on the Ready
// page and the home, a cream box for spent offers, and a third in
// voucher-list.tsx that nothing rendered any more. None of them had
// a band, a tear or a status label.

function filesIn(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory()
            ? filesIn(join(dir, entry.name))
            : entry.name.endsWith(".tsx")
              ? [join(dir, entry.name)]
              : [],
    );
}

// The voucher is a page-scale drawing of the same design, built from
// lib/card-design.ts, and 200-202 draw it in px rather than cqw.
const THE_VOUCHER_ITSELF = "voucher-card.tsx";

test("nothing under /dashboard/offers draws a card of its own", () => {
    // The eight, and not CARD_SPENT_BAND: #E8E2D3 is also the cream
    // note box 77 and 157 draw ("Want more?", "Spotted a poster?"),
    // so checking it would fail on the page rather than on a card.
    // The tear and the card body below are the things only a card
    // has.
    const colours = Object.values(CARD_PALETTE);

    for (const file of filesIn("app/dashboard/offers")) {
        if (file.endsWith(THE_VOUCHER_ITSELF)) continue;

        const code = readFileSync(file, "utf8");

        for (const colour of colours) {
            assert.ok(!code.includes(colour), `${file} writes the card colour ${colour}`);
        }

        // The tear line and the off-white body are the card's own.
        // The tear is 2px dashed ink; the dashed box in 157 and 158
        // is #CFC8B8, which is a panel and not a card.
        assert.doesNotMatch(code, /dashed #151412|dashed border-\[#151412\]/, `${file} draws a tear line`);
        assert.ok(!code.includes("#FBF8F1"), `${file} draws a card body`);
    }
});

test("the offers list is the shared card", () => {
    const list = readFileSync("app/dashboard/offers/offer-list.tsx", "utf8");

    assert.match(list, /from "@\/components\/cards\/offer-card"/);
    assert.match(list, /use="list"/);
});

test("the customer home draws the same card as the offers page", () => {
    const home = readFileSync("app/dashboard/page.tsx", "utf8");
    const parts = readFileSync("app/dashboard/home-parts.tsx", "utf8");

    // One row at a time rather than the whole list: 227 puts a
    // reward-ready card and a ready offer in the same grid under
    // "Ready to use", so the home mixes the two kinds itself.
    assert.match(home, /OfferItem/);
    assert.doesNotMatch(parts, /GrabbedOffer/, "the hand-drawn one is gone");
});

test("a spent card takes the grey band, not the place's colour", () => {
    const card = readFileSync("components/cards/offer-card.tsx", "utf8");

    // 214 draws used and ended with #E8E2D3: once an offer is spent
    // it is a record, and the colour is for something to do.
    assert.match(card, /state === "used" \|\| state === "ended"/);
    assert.match(card, /spent \? CARD_SPENT_BAND : cardColourOf/);
});
