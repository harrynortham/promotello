import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// The components an offer and a stamp card used to be drawn by, before
// they became one design (mockup 214). Each was deleted once nothing
// imported it, and this fails the build if one comes back -- by name,
// because the way these multiply is somebody needing "the card but
// slightly different" and writing a second one.
//
// What to do instead: components/cards/offer-card.tsx and
// components/cards/stamp-card.tsx take a size, a use, a state and a
// colour, and their buttons are slots. If none of those fits, the
// answer is a mockup, not a new file.

const GONE = [
    "components/place-offer-box",
    "components/place-stamp-card-box",
    "components/stamp-card-stamps",
    "components/offer-ticket",
    "StampCardBlock",
    "StampCardTile",
];

const ROOTS = ["app", "components", "lib", "tests"];

function files(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);

        if (/node_modules|\.next|test-results|playwright-report/.test(path)) return [];
        if (statSync(path).isDirectory()) return files(path);

        return /\.tsx?$/.test(path) ? [path] : [];
    });
}

test("none of the cards that were deleted is drawn again", () => {
    const offenders: string[] = [];

    for (const path of ROOTS.flatMap(files)) {
        // This file is the list of them.
        if (path.includes("the-old-cards-are-gone")) continue;

        const code = readFileSync(path, "utf8")
            .replace(/\/\*[\s\S]*?\*\//g, "")
            .replace(/^\s*\/\/.*$/gm, "");

        for (const name of GONE) {
            if (code.includes(name)) offenders.push(`${path}: ${name}`);
        }
    }

    assert.deepEqual(offenders, [], `these are gone:\n  ${offenders.join("\n  ")}`);
});
