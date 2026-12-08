import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import path from "node:path";

// H4. "Make a poster for this card" linked to ?for=stampCard while the
// poster wizard only knows "stamp_card". An unknown value is not an
// error there -- it falls through to the offer -- so the sheet that
// came out of the printer was an offer poster whose code opened the
// offer page, from a button that said "for this card".
//
// Nothing shouts when the two spellings drift, so this does.

// The values the wizard builds its options from
// (posters/new/page.tsx). An offer id is the other legal value, and a
// uuid is told apart from these by shape.
const TARGETS = new Set(["offer", "stamp_card", "business", "follow", "review"]);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function filesUnder(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);

        if (entry.isDirectory()) return entry.name === "node_modules" ? [] : filesUnder(full);

        return /\.tsx?$/.test(entry.name) ? [full] : [];
    });
}

test("every poster link asks for a target the wizard knows", () => {
    const wrong: string[] = [];

    for (const file of [...filesUnder("app"), ...filesUnder("components")]) {
        const source = fs.readFileSync(file, "utf8");

        for (const [, value] of source.matchAll(/posters\/new\?for=([^"'`&\s]+)/g)) {
            // A value built from a variable is checked where it is
            // built, not here.
            if (value.startsWith("${")) continue;

            if (!TARGETS.has(value) && !UUID.test(value)) {
                wrong.push(`${file}: ?for=${value}`);
            }
        }
    }

    assert.deepEqual(wrong, [], `poster links asking for something the wizard cannot use:\n${wrong.join("\n")}`);
});
