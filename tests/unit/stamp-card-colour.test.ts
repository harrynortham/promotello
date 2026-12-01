import assert from "node:assert/strict";
import { test } from "node:test";

import { cardColourChoice, startsAsPlaceColour } from "@/lib/stamp-card-design";

// Mockup 97 says "Starts as your place colour". It did not: a new
// card began at whatever the picker defaulted to, so the words on
// the screen were not true.

test("a new card starts as the place's colour", () => {
    assert.equal(cardColourChoice(null, "#FF8FC7"), "bubblegum");
    assert.equal(cardColourChoice(undefined, "#7CE0D3"), "mint");
});

test("the hex is matched however it is written", () => {
    assert.equal(startsAsPlaceColour("#ff8fc7"), "bubblegum");
    assert.equal(startsAsPlaceColour("  #FF8FC7  "), "bubblegum");
});

// A place whose colour is its own gets the card's default rather
// than a wrong name.
test("a colour that is not one of the eight falls back", () => {
    assert.equal(startsAsPlaceColour("#123456"), null);
    assert.equal(startsAsPlaceColour(null), null);
    assert.equal(cardColourChoice(null, "#123456"), cardColourChoice(null));
});

// A card that has chosen keeps its choice, whatever the place does.
test("a card that has picked a colour keeps it", () => {
    assert.equal(cardColourChoice("lime", "#FF8FC7"), "lime");
    assert.equal(cardColourChoice("custom", "#FF8FC7"), "custom");
});
