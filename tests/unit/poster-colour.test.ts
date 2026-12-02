import assert from "node:assert/strict";
import { test } from "node:test";

import { cardColourChoice, cardTheme } from "@/lib/stamp-card-design";
import {
    isHexColour,
    lightnessOf,
    posterTheme,
    readableInk,
    startingCustom,
} from "@/lib/poster-colour";

test("only a six-digit hex is a colour", () => {
    assert.equal(isHexColour("#FF593F"), true);
    assert.equal(isHexColour("#ff593f"), true);

    for (const wrong of ["#FFF", "FF593F", "#GG593F", "", null, undefined, "red"]) {
        assert.equal(isHexColour(wrong as string), false, String(wrong));
    }
});

test("what can be read on a colour is worked out, not assumed", () => {
    // The extremes, and the new accent.
    assert.equal(readableInk("#17233B"), "#FFFFFF", "a dark navy");
    assert.equal(readableInk("#000000"), "#FFFFFF");
    assert.equal(readableInk("#FFFFFF"), "#151412");
    assert.equal(readableInk("#C8F53C"), "#151412", "lime");

    // The case this exists for: a pale brand colour, where white type
    // would disappear.
    assert.equal(readableInk("#FFE14D"), "#151412", "yellow");
    assert.equal(readableInk("#BFE3C6"), "#151412", "mint");

    assert.ok(lightnessOf("#FFFFFF") > lightnessOf("#151412"));
});

test("a named palette is still a named palette", () => {
    const lime = posterTheme({ colour: "lime" });

    assert.equal(lime.header, "#C8F53C");
    assert.equal(lime.ink, "#151412", "ink on every one of the eight");

    // Nothing stored, or a name we have since retired -- which now
    // includes the six dark ones the restyle replaced.
    assert.deepEqual(posterTheme({}), lime);
    assert.deepEqual(posterTheme({ colour: "navy" }), lime);
    assert.deepEqual(posterTheme({ colour: "sunset" }), lime);
});

test("a custom palette is theirs, with readable type on it", () => {
    const theme = posterTheme({ colour: "custom", header: "#FFE14D", accent: "#2B2B2B" });

    assert.equal(theme.header, "#FFE14D");
    assert.equal(theme.accent, "#2B2B2B");
    assert.equal(theme.ink, "#151412", "dark type on a yellow band");
    assert.equal(theme.accentInk, "#FFFFFF");
});

test("half a custom palette is not one", () => {
    // The database refuses this, so it can only arrive from an older row
    // or somebody writing by hand. It reads as navy rather than as a
    // poster with no colour at all.
    const navy = posterTheme({ colour: "navy" });

    assert.deepEqual(posterTheme({ colour: "custom", header: "#FFE14D" }), navy);
    assert.deepEqual(posterTheme({ colour: "custom", header: "nonsense", accent: "#2B2B2B" }), navy);
});

test("the picker opens on whatever they were looking at", () => {
    assert.deepEqual(startingCustom("mint"), { header: "#7CE0D3", accent: "#151412" });
    assert.deepEqual(startingCustom(null), { header: "#C8F53C", accent: "#151412" });
});

test("a card is drawn in the business's own colours, or one of the eight", () => {
    // A named colour stamps in its own colour: mockup 133 draws all
    // eight that way, and ink circles drew the same black card
    // whichever one a business picked.
    assert.deepEqual(cardTheme({ colour: "lime" }), {
        header: "#C8F53C",
        stamp: "#C8F53C",
        ink: "#151412",
    });

    // Their own pair, with ink that can be read on it.
    assert.deepEqual(cardTheme({ colour: "custom", header: "#0B5FFF", accent: "#FFD400" }), {
        header: "#0B5FFF",
        stamp: "#FFD400",
        ink: "#FFFFFF",
    });

    // A pale band takes dark type.
    assert.equal(cardTheme({ colour: "custom", header: "#FFD400", accent: "#111111" }).ink, "#151412");

    // Half a palette is no palette: back to the name it was saved under.
    assert.deepEqual(cardTheme({ colour: "custom", header: "#0B5FFF", accent: null }), {
        header: "#C8F53C",
        stamp: "#C8F53C",
        ink: "#151412",
    });

    // And a card saved as custom still reads as custom in the picker.
    assert.equal(cardColourChoice("custom"), "custom");
    assert.equal(cardColourChoice("mint"), "mint");
    // A retired name, which now includes the six dark ones, falls back
    // to the house colour rather than to nothing.
    assert.equal(cardColourChoice("forest"), "lime");
    assert.equal(cardColourChoice("nonsense"), "lime");
});
