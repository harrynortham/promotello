import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { CARD_MAX_WIDTH, CARD_PALETTE } from "@/lib/card-design";

// An offer and a stamp card are one design
// (docs/restyle/mockups/214-offer-and-stamp-card-the-one-design.html),
// drawn by components/cards and measured by lib/card-design.ts.
//
// They were drawn in fifteen places, each with its own copy of the
// colours, its own tear line and its own row of stamps, and they had
// drifted: a dotted grey tear on /me against a dashed ink one on an
// offer's page, three copies of the same card in the marketing
// pictures, two lists of the same eight hexes. This fails the build if
// a new copy appears.

const ROOTS = ["app", "components", "lib"];

// Where the design itself lives, and may say these things.
const ALLOWED = [
    "components/cards/",
    "lib/card-design.ts",
    // The palette's own home, which reads the list from card-design.
    "lib/stamp-card-design.ts",
];

function files(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);

        if (/node_modules|\.next/.test(path)) return [];
        if (statSync(path).isDirectory()) return files(path);

        return /\.tsx?$/.test(path) ? [path] : [];
    });
}

const sources = ROOTS.flatMap(files)
    .filter((path) => !ALLOWED.some((allowed) => path.includes(allowed)))
    .map((path) => ({
        path,
        // Comments explain; they do not draw.
        code: readFileSync(path, "utf8")
            .replace(/\/\*[\s\S]*?\*\//g, "")
            .replace(/^\s*\/\/.*$/gm, ""),
    }));

// Three of the eight are older than the card palette and mean
// something else as well: lime is the brand's accent, coral is the
// danger fill and sunshine is the warning fill, each with its own
// token. The other five only ever mean "a place's colour", so those
// are the ones a file outside the cards has no business writing out.
const CARD_ONLY = (["mint", "bubblegum", "sky", "lilac", "tangerine"] as const).map(
    (name) => CARD_PALETTE[name],
);

test("nothing outside the cards writes a card colour out", () => {
    const hexes = CARD_ONLY;
    const offenders = sources.flatMap(({ path, code }) =>
        hexes.filter((hex) => code.toUpperCase().includes(hex.toUpperCase())).map((hex) => `${path}: ${hex}`),
    );

    assert.deepEqual(
        offenders,
        [],
        `the eight live in lib/card-design.ts. These write one out:\n  ${offenders.join("\n  ")}`,
    );
});

test("nothing outside the cards draws its own tear line", () => {
    // The bite out of each side and the dashed rule between them.
    const offenders = sources
        .filter(({ code }) => /border(-top)?:?\s*['"]?\d+px\s+dashed/i.test(code) || /border-t-\[?\d*px?\]?\s*border-dashed/.test(code))
        .map(({ path }) => path);

    assert.deepEqual(offenders, [], `a tear line is the card's: ${offenders.join(", ")}`);
});

// Two round things that are not a card's stamps, each for a reason.
const NOT_THE_CARD = [
    // The poster's own layouts -- Classic and Strip -- draw stamps in
    // the poster's idiom: dashed rings, a gift in the reward slot, and
    // em sizes that scale with the sheet. The poster's *card* layout
    // renders the real card (CardOnPoster), so the thing a customer
    // will carry cannot drift from the picture of it.
    "components/qr-poster.tsx",
    // 10px dots in a table row, saying how far each issued card has
    // got. A progress indicator that happens to be round, in a list
    // of thirty of them, where a card would not fit.
    "stamp-card/cards-issued.tsx",
];

test("nothing outside the cards draws its own row of stamps", () => {
    const offenders = sources
        .filter(({ path }) => !NOT_THE_CARD.some((one) => path.includes(one)))
        .filter(({ code }) =>
            /repeat\(\s*\$\{?\w*stamps?\w*/i.test(code) ||
            /Array\.from\(\s*\{\s*length:\s*\w*(stamps|required)\w*/i.test(code),
        )
        .map(({ path }) => path);

    assert.deepEqual(offenders, [], `a row of stamps is the card's: ${offenders.join(", ")}`);
});

// The cap belongs to the card, not to the pages that draw one.
//
// It went missing once, and nothing failed: the gallery laid out like
// 214 drew its cards at 548px, and because every size inside a card is
// in cqw, the corners, the band and the headline grew with the column.
// The number is the sheet's, so this is where it is kept honest.
test("a card is never wider than the sheet draws it", () => {
    assert.equal(CARD_MAX_WIDTH, 500);

    const shell = readFileSync("components/cards/parts.tsx", "utf8");

    // Applied by the shell every card is built on, rather than left to
    // whichever page remembers.
    assert.match(shell, /maxWidth: CARD_MAX_WIDTH/);
});

test("the stamp card editor draws its card at the width it holds at", () => {
    // CARD_HELD_AT is where a share of the width stops growing, so it
    // is the width at which the card is 214's drawing at full size and
    // no larger. The editor's preview column was 320px, which drew the
    // card small while the single-line fields beside it ran to 776px
    // on a wide screen.
    const design = readFileSync("lib/card-design.ts", "utf8");
    const heldAt = design.match(/const CARD_HELD_AT = (\d+);/)?.[1];

    assert.ok(heldAt, "CARD_HELD_AT is not written where this can read it");

    const steps = readFileSync(
        "app/(business)/business/(business-dashboard)/[businessId]/stamp-card/new-card-steps.tsx",
        "utf8",
    );

    assert.match(
        steps,
        new RegExp(`lg:grid-cols-\\[minmax\\(0,1fr\\)_${heldAt}px\\]`),
        `the preview column is not ${heldAt}px`,
    );
});
