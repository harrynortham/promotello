import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import path from "node:path";

// M2. The "Stamps needed" select in the stamp card editor was
// near-black text on a near-black background -- unreadable, on a cream
// card, in the middle of a form whose other fields were fine.
//
// The cause was bg-background on the control. It resolves to the ink
// surface whatever it sits on, so a select wearing it on a cream card
// paints an ink box and leaves the inherited ink text on top of it.
//
// nativeSelectClassName is the shared answer: bg-transparent, so the
// surface shows through, and no colour of its own, so the text is
// whatever the surface already set. Five selects were wearing the wrong
// one -- the editor's, the poster designer's, "point this code
// somewhere else", and both in the announcement bar.

function filesUnder(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);

        if (entry.isDirectory()) return entry.name === "node_modules" ? [] : filesUnder(full);

        return /\.tsx$/.test(entry.name) ? [full] : [];
    });
}

test("no form control paints its own surface with bg-background", () => {
    const wrong: string[] = [];

    for (const file of [...filesUnder("app"), ...filesUnder("components")]) {
        const source = fs.readFileSync(file, "utf8");

        // A control's own className, not a page or a panel: the height
        // utilities are what every field in this project sets.
        for (const [match] of source.matchAll(/className="[^"]*\bbg-background\b[^"]*"/g)) {
            if (/\bh-(?:9|10|11|12|14)\b/.test(match)) wrong.push(`${file}: ${match.slice(0, 70)}`);
        }
    }

    assert.deepEqual(
        wrong,
        [],
        `these controls paint an ink box whatever they sit on; use nativeSelectClassName:\n${wrong.join("\n")}`,
    );
});

test("the shared select class brings no surface and no colour of its own", () => {
    const source = fs.readFileSync("components/category-select.tsx", "utf8");
    const declared = source.match(/export const nativeSelectClassName =\s*"([^"]*)"/);

    assert.ok(declared, "the shared class is still exported");

    const classes = declared![1];

    assert.match(classes, /bg-transparent/, "the surface shows through");
    assert.doesNotMatch(classes, /\bbg-background\b/);
    // No text colour, so it inherits whatever the surface set. A colour
    // here would be right on one surface and wrong on the other.
    assert.doesNotMatch(classes, /(?:^|\s)text-(?:brand-|foreground|white|black)/);
});
