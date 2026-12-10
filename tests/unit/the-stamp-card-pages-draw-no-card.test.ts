import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

import { CARD_PALETTE } from "@/lib/card-design";

// Every card on the stamp card pages is the shared one (76, 221,
// 214), reached through components/stamp-card.tsx. Nothing here
// draws a card, a stamp grid or a QR frame of its own.
//
// Two files used to: group-page.tsx and wallet.tsx, which drew the
// filter tabs and a grid for a group of the wallet. 76 has no
// filters, so nothing imported them any more.

function filesIn(dir: string): string[] {
    return existsSync(dir)
        ? readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
            entry.isDirectory()
                ? filesIn(join(dir, entry.name))
                : entry.name.endsWith(".tsx")
                  ? [join(dir, entry.name)]
                  : [],
        )
        : [];
}

test("nothing under the stamp card pages draws a card of its own", () => {
    const colours = Object.values(CARD_PALETTE);

    for (const file of [...filesIn("app/dashboard/stamp-cards"), ...filesIn("app/stamp-card")]) {
        const code = readFileSync(file, "utf8");

        for (const colour of colours) {
            assert.ok(!code.includes(colour), `${file} writes the card colour ${colour}`);
        }

        assert.ok(!code.includes("#FBF8F1"), `${file} draws a card body`);

        // The tear is a dashed rule across the card. The dashed box
        // in 159 and 160 is a whole border round a panel, which is
        // why this looks for a top edge rather than for "dashed".
        assert.doesNotMatch(code, /2px dashed|border-t-2 border-dashed/, `${file} draws a tear line`);

        // A stamp grid is five to a row, and it belongs to the card.
        assert.doesNotMatch(code, /grid-cols-5|repeat\(5,/, `${file} draws a stamp grid`);
    }
});

test("the card's own page hands its QR to the card, rather than framing one", () => {
    const page = readFileSync("app/stamp-card/[programId]/page.tsx", "utf8");

    // The code staff scan is built here and passed in; the white
    // box it sits in is the card's (214).
    assert.match(page, /qr=\{/);
});

test("the two files that drew the wallet's groups are gone", () => {
    for (const file of ["app/dashboard/stamp-cards/group-page.tsx", "app/dashboard/stamp-cards/wallet.tsx"]) {
        assert.ok(!existsSync(file), `${file} is still here`);
    }
});

test("the list is the shared card, with the button inside it", () => {
    const parts = readFileSync("app/dashboard/stamp-cards/card-parts.tsx", "utf8");

    assert.match(parts, /from "@\/components\/stamp-card"/);
    // 76 draws the button in the card's body, not stacked under it.
    assert.match(parts, /action=\{/);
    assert.match(parts, /Show it when you pay/);
    assert.match(parts, /Open my card/);
    // Ink when there is a reward waiting, the soft pill otherwise.
    assert.match(parts, /variant=\{full \? "ink" : "soft"\}/);
});

test("the band's name is a handle, not a slug", () => {
    const cards = readFileSync("app/dashboard/stamp-cards/cards.ts", "utf8");

    // /@slug is a 404 for every place whose name was ever taken.
    assert.match(cards, /business_handles/);
    assert.doesNotMatch(cards, /\/@\$\{[^}]*slug/, "the card links to a slug");
});

test("a card's own page says how far along, and the list says what to do", async () => {
    const { cardFaceLine, cardPageLine } = await import("@/lib/stamp-card-state");

    // 224 and 226, word for word.
    assert.equal(cardPageLine(3, 5), "2 more and it's yours.");
    assert.equal(cardPageLine(5, 5), "Card full. Show this when you pay and it's yours.");
    assert.equal(cardPageLine(0, 5), "Show it when you pay for your first stamp.");

    // The list's and the staff page's sentence is its own: there the
    // reward has not just been said above it.
    assert.match(cardFaceLine(3, 5), /on the house/);
});

test("the card's own page draws what is stored, and leaves out what is not", () => {
    const page = readFileSync("app/stamp-card/[programId]/page.tsx", "utf8");

    // 224 draws a third line under the dates -- the card's own rule.
    // Nothing stores one, so it is not drawn.
    assert.doesNotMatch(page, /One stamp per visit/);

    // The dates it does have.
    assert.match(page, /Started \$\{STARTED\.format/);
    assert.match(page, /card\.lastStampedAt/);

    // Terms open under the card, and only when there are some.
    assert.match(page, /card\.terms &&/);
    assert.match(page, /footLinks=\{false\}/);
});

test("a reward waiting sorts above the rest, then the most recent stamp", async () => {
    const { byLatestStamp } = await import("@/lib/stamp-card-state");

    const card = (rewardReady: boolean, lastStampedAt: string | null) =>
        ({ rewardReady, lastStampedAt }) as Parameters<typeof byLatestStamp>[0];

    const full = card(true, "2026-01-01");
    const fresh = card(false, "2026-12-09");
    const stale = card(false, "2026-06-01");
    const never = card(false, null);

    assert.deepEqual(
        [stale, never, full, fresh].sort(byLatestStamp),
        [full, fresh, stale, never],
        "a full card first, then by the most recent stamp",
    );
});
