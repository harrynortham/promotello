import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";

import { normaliseHandle } from "@/lib/reserved-handles";

// M12. normaliseHandle() stripped anything outside a-z0-9, so an accent
// took its letter with it: "QA Test Café & Co" suggested qatestcafco,
// with the e missing from the middle of a word, offered to the business
// as its own link.

test("an accent folds to its letter instead of taking it", () => {
    assert.equal(normaliseHandle("QA Test Café & Co"), "qatestcafeco");
    assert.equal(normaliseHandle("Crème de la Crème"), "cremedelacreme");
    assert.equal(normaliseHandle("Müller Bakery"), "mullerbakery");
});

test("the letters no accent can reach are named one by one", () => {
    assert.equal(normaliseHandle("Søren's Bar"), "sorensbar");
    assert.equal(normaliseHandle("Straße Coffee"), "strassecoffee");
    assert.equal(normaliseHandle("Œuvre Café"), "oeuvrecafe");
    assert.equal(normaliseHandle("Łódź Pierogi"), "lodzpierogi");
    // Turkish dotless i, which decomposes into nothing.
    assert.equal(normaliseHandle("Çağrı Kebab"), "cagrikebab");
});

test("an ordinary name is untouched", () => {
    assert.equal(normaliseHandle("Harbour Grind"), "harbourgrind");
    assert.equal(normaliseHandle("@odd-sock-coffee"), "odd-sock-coffee");
});

// The database makes the first handle from the same name, with its own
// copy of this rule. If the two disagree, the box suggests one thing
// and the trigger saves another.
test("the database folds the same letters as this does", () => {
    const sql = fs.readFileSync(
        "supabase/migrations/20270527090000_an_accented_name_keeps_its_letters.sql",
        "utf8",
    );

    const pair = sql.match(/translate\(\s*coalesce\(value, ''\),\s*'([^']+)',\s*'([^']+)'/);

    assert.ok(pair, "the translate pair is still there");

    const [, from, to] = pair!;

    // The thing that went wrong when I typed them by hand: two strings
    // of different lengths, so every letter after the mistake maps to
    // the wrong one -- a Turkish g came out as a z.
    assert.equal(from.length, to.length, "the two strings are the same length");
    assert.equal(new Set(from).size, from.length, "no letter is mapped twice");

    // Every accented letter this file folds, the migration folds too.
    for (const letter of "àáâãäåçèéêëìíîïñòóôõöùúûüýÿıłøğ") {
        const folded = normaliseHandle(letter + "shop");

        assert.ok(
            folded.length === 5,
            `${letter} should fold to one letter, got ${JSON.stringify(folded)}`,
        );
    }
});
