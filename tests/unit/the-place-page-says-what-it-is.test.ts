import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The line across the top of a place's page (212, 213) and the column
// behind it.

test("the tagline is capped where the migration caps it", () => {
    const migration = readFileSync(
        "supabase/migrations/20270530090000_a_place_says_what_it_is_in_a_line.sql",
        "utf8",
    );
    const form = readFileSync(
        "app/(business)/business/(business-dashboard)/[businessId]/edit/edit-business-form.tsx",
        "utf8",
    );

    assert.match(migration, /char_length\(bio_tagline\) <= 60/);
    assert.match(form, /tagline: optionalText\("The line", 60\)/);
    // And the field itself stops them at the same number, so the
    // database is never the thing that says no.
    assert.match(form, /id="tagline"[\s\S]{0,200}maxLength=\{60\}/);
});

test("a place with no line of its own shows its name there", () => {
    const header = readFileSync("components/place-page-header.tsx", "utf8");

    // 215 draws the name in that slot for a page nobody has filled in.
    assert.match(header, /\{tagline \?\? name\}/);
});
