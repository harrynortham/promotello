import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";

import { answersTo, editsApart, namesAreClose, placeKey, possibleDuplicates, slugWasEver } from "@/lib/places/similar";

test("a place key takes out everything that can vary", () => {
    assert.equal(placeKey("Headingley"), "headingley");
    assert.equal(placeKey("  headingley "), "headingley");
    assert.equal(placeKey("St Paul's"), "stpauls");
    assert.equal(placeKey("St. Pauls"), "stpauls");
    assert.equal(placeKey("Fern & Fig"), "fernandfig");
    assert.equal(placeKey("Fern and Fig"), "fernandfig");
    assert.equal(placeKey("Westbury-on-Trym"), "westburyontrym");
    assert.equal(placeKey("Ynys Môn"), "ynysmon");
    assert.equal(placeKey("   "), null);
    assert.equal(placeKey(null), null);
});

// The database matches on public.place_key(), which is slugify() with the
// dashes taken out. A form that thinks a name is known while the trigger
// does not is how a business gets a duplicate area.
test("the browser and the database reduce a name the same way", () => {
    const slugify = readFileSync("supabase/migrations/20261028090000_readable_urls.sql", "utf8");

    assert.ok(
        slugify.includes("replace(replace(replace(lower(coalesce(value, '')), '&', ' and ')"),
        "slugify() should still fold & into 'and' and lower the case",
    );

    const placeKeySql = readFileSync("supabase/migrations/20270508090000_a_city_makes_itself.sql", "utf8");

    assert.ok(
        placeKeySql.includes("select nullif(replace(public.slugify(value), '-', ''), '')"),
        "place_key() should still be slugify() with the dashes out",
    );
});

test("a place answers to its own name and to its old ones", () => {
    const bath = { name: "Bath", aliases: ["Bath and North East Somerset"] };

    assert.equal(answersTo(bath, "Bath"), true);
    assert.equal(answersTo(bath, "  bath "), true);
    assert.equal(answersTo(bath, "Bath and North East Somerset"), true);
    assert.equal(answersTo(bath, "bath and north east somerset"), true);
    assert.equal(answersTo(bath, "Bristol"), false);
    assert.equal(answersTo(bath, ""), false);
    assert.equal(answersTo({ name: "Leeds" }, "Leeds"), true);
});

test("a slug keeps working after a rename", () => {
    const bath = { slug: "bath", slugHistory: ["bath-and-north-east-somerset"] };

    assert.equal(slugWasEver(bath, "bath"), true);
    assert.equal(slugWasEver(bath, "bath-and-north-east-somerset"), true);
    assert.equal(slugWasEver(bath, "bristol"), false);
    assert.equal(slugWasEver({ slug: "leeds" }, "leeds"), true);
});

test("counting edits gives up as soon as it is too far", () => {
    assert.equal(editsApart("larkhall", "larkhal", 1), 1);
    assert.equal(editsApart("bedminster", "bedmister", 1), 1);
    assert.equal(editsApart("bristol", "bristol", 1), 0);
    // Further than we asked about, reported as "more than you asked".
    assert.equal(editsApart("bristol", "leeds", 1), 2);
    assert.equal(editsApart("a", "abcdefg", 1), 2);
});

test("names that are probably one place", () => {
    assert.equal(namesAreClose("Larkhall", "Larkhal"), true);
    assert.equal(namesAreClose("Headingley", "Headingly"), true);
    assert.equal(namesAreClose("Bedminster", "Bedmister"), true);
    // One is the whole of the other with a word on the end.
    assert.equal(namesAreClose("Clifton", "Clifton Village"), true);
    assert.equal(namesAreClose("Stokes Croft", "Stokes Croft "), false);
});

test("two real places that merely look alike are left alone", () => {
    // Four letters apart and both real. Short names are not guessed at.
    assert.equal(namesAreClose("Bow", "Box"), false);
    assert.equal(namesAreClose("Ely", "Esk"), false);
    // Two letters out is a different place, not a typo.
    assert.equal(namesAreClose("Redland", "Redcliffe"), false);
    assert.equal(namesAreClose("Southville", "Southmead"), false);
    assert.equal(namesAreClose("Bishopston", "Bedminster"), false);
    // The same name is not a duplicate of itself; it is one area.
    assert.equal(namesAreClose("Clifton", "clifton"), false);
});

test("a pair is offered once, to merge into the name more businesses used", () => {
    const areas = [
        { id: "a", name: "Larkhal", businesses: 0, leads: 1 },
        { id: "b", name: "Larkhall", businesses: 1, leads: 2 },
        { id: "c", name: "Keynsham", businesses: 3, leads: 9 },
    ];

    const pairs = possibleDuplicates(areas);

    assert.equal(pairs.length, 1);
    assert.equal(pairs[0].from.id, "a");
    assert.equal(pairs[0].into.id, "b");
});

test("nothing to merge is no pairs, not an empty-looking one", () => {
    assert.deepEqual(possibleDuplicates([]), []);
    assert.deepEqual(
        possibleDuplicates([
            { id: "a", name: "Clifton", businesses: 1, leads: 0 },
            { id: "b", name: "Bedminster", businesses: 1, leads: 0 },
        ]),
        [],
    );
});
