import assert from "node:assert/strict";
import { test } from "node:test";

import { initialsOf } from "@/lib/shop-initials";

test("two letters, from words that have them", () => {
    assert.equal(initialsOf("Odd Sock Coffee"), "OS");
    assert.equal(initialsOf("Fade Room"), "FR");
    assert.equal(initialsOf("Jinzu"), "J");
});

// The case that makes this different from initialsFor(): an ampersand
// is a word to a splitter, and "H&" is not a set of initials.
test("a word with no letters in it is skipped", () => {
    assert.equal(initialsOf("Harlow & Finch"), "HF");
    assert.equal(initialsOf("Spoke & Chain"), "SC");
    assert.equal(initialsOf("B & Q"), "BQ");
});

test("something is always shown", () => {
    assert.equal(initialsOf("   "), "?");
    assert.equal(initialsOf("8Ball"), "8");
});
