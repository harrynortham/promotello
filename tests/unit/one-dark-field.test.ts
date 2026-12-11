import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

// Read rather than imported: the unit runner loads plain TypeScript,
// and the field lives in a .tsx beside the components that use it.
const source = readFileSync("components/dark-field.tsx", "utf8");

function styleOf(name: string): string {
    const found = source.match(new RegExp(`export const ${name} =([^;]+);`));

    assert.ok(found, `dark-field.tsx has no ${name}`);

    return found[1];
}

const FIELD = styleOf("FIELD");
const AREA = styleOf("AREA");
const SELECT = styleOf("SELECT");
const BASE = source.match(/const BASE =([^;]+);/)?.[1] ?? "";
const LOCKED = source.match(/const LOCKED =([^;]+);/)?.[1] ?? "";

// FIELD and AREA are built from BASE, and SELECT from FIELD, so each
// one is read with what it is spread from.
const field = FIELD + BASE + LOCKED;
const area = AREA + BASE + LOCKED;
const select = SELECT + FIELD + BASE + LOCKED;

// One field style for every form in the business dashboard (mockups
// 243, 244 and 245). It replaced five separate definitions of a cream
// field and a second dark one inside location-fields.

test("the field is 245's, to the value", () => {
    assert.match(field, /bg-\[#2E2B27\]/);
    assert.match(field, /border-2/);
    assert.match(field, /border-\[#8C877D\]/);
    assert.match(field, /rounded-\[14px\]/);
    assert.match(field, /min-h-\[52px\]/);
    assert.match(field, /text-\[16px\]/);
    assert.match(field, /text-\[#F4F0E6\]/);
    assert.match(field, /placeholder:text-\[#A8A39A\]/);
});

test("the cursor turns it lime, with no glow", () => {
    assert.match(field, /focus-visible:border-\[#C8F53C\]/);

    // 245: "No glow, no shadow." The state is said on the outline, so
    // a field never leans on a ring the browser draws its own way.
    assert.doesNotMatch(field, /shadow/);

    // Input and Textarea draw a 3px ring on focus and when something
    // is wrong. Setting a colour does not take it off; ring-0 does.
    assert.match(field, /focus-visible:ring-0/);
    assert.match(field, /aria-invalid:ring-0/);
    assert.doesNotMatch(field, /ring-(?!0)/);
});

test("something wrong turns it coral", () => {
    assert.match(field, /aria-invalid:border-\[#FF6B4A\]/);
});

// A date, a time, a number, a checkbox, a radio, a select: the
// browser draws part of each one itself, out of the light theme
// unless it is told otherwise. The calendar and clock buttons came
// out black on a dark field.
test("the browser draws its own parts dark", () => {
    assert.match(field, /\[color-scheme:dark\]/);
});

test("a field nobody may change is dashed and dimmed", () => {
    assert.match(field, /disabled:border-dashed/);
    assert.match(field, /disabled:opacity-75/);
});

test("the longer answer and the list are the same field", () => {
    for (const one of [area, select]) {
        assert.match(one, /bg-\[#2E2B27\]/);
        assert.match(one, /border-\[#8C877D\]/);
        assert.match(one, /rounded-\[14px\]/);
    }

    // 245's minimum; it grows by the handle in the corner.
    assert.match(area, /min-h-\[104px\]/);
    // Room for the chevron drawn over it.
    assert.match(select, /appearance-none/);
    assert.match(select, /pr-12/);

    // The chevron sits the same 18px in as the text, not 245's 16,
    // which put it nearer the edge than anything else in the field.
    const chevron = source.slice(source.indexOf("function WithChevron"));

    assert.match(chevron, /right-\[18px\]/);
    assert.match(chevron, /width="20"/);
});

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

// It was defined in profile-form-parts, the page editor, the poster
// designer and the new-card steps, and again inside location-fields.
// Five drawings of one field is five chances for them to drift.
test("no dashboard form writes a field style of its own", () => {
    // components/ too, not only the route folder: the offer editor's
    // fields live in components/offer-editor-fields.tsx, and a guard
    // that watched the routes alone never saw the cream field there.
    // components/ui is the light primitives, which keep theirs.
    const watched = [
        ...filesIn("app/(business)/business/(business-dashboard)"),
        ...filesIn("components").filter((file) => !file.startsWith("components/ui/")),
    ];

    for (const file of watched) {
        if (file === "components/dark-field.tsx") continue;

        const code = readFileSync(file, "utf8");

        // By shape, not by name: it was called INPUT in the offer
        // editor, and a test that only knew FIELD and AREA let a
        // cream field sit on a dark page for a month.
        for (const [, name, value] of code.matchAll(/const ([A-Z_]+) =\s*\n?\s*"([^"]+)"/g)) {
            // The field's signature: a 14px corner and a set height.
            // A pill toggle is rounded-full, so it is not one.
            const looksLikeAField =
                /rounded-\[14px\]/.test(value) && /min-h-\[\d\dpx\]|h-\[\d\dpx\]/.test(value);

            assert.ok(
                !looksLikeAField,
                `${file} draws a field of its own, as ${name}`,
            );
        }

        // The wrapper that repainted LocationFields from outside, and
        // reached its checkbox: a 52px tick box the width of the panel.
        assert.doesNotMatch(code, /\[&_input\]:/, `${file} restyles inputs from outside`);
    }
});

test("the light pages keep the light field", () => {
    // Input and Textarea are shared with sign-in, the customer side,
    // admin and the setup flow's paper cards.
    const input = readFileSync("components/ui/input.tsx", "utf8");

    assert.match(input, /bg-white/);
    assert.doesNotMatch(input, /#2E2B27/);
});
