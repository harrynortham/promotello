import assert from "node:assert/strict";
import { test } from "node:test";

import { BIO_ACCENTS, inkOn } from "@/lib/bio-sections";

// Mockup 143 draws the offer box and the stamp card band in all eight
// colours. A business picks one and never sees the other seven, so
// the only way to know every one of them reads is to check all eight
// here rather than look at the one in front of you.

const INK = "#151412";
const PAPER = "#F4F0E6";
const WHITE = "#FFFFFF";

function luminance(hex: string) {
    const parts = [1, 3, 5]
        .map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
        .map((channel) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));

    return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2];
}

function contrast(a: string, b: string) {
    const [lighter, darker] = [luminance(a), luminance(b)].sort((one, two) => two - one);

    return (lighter + 0.05) / (darker + 0.05);
}

test("every word on a coloured box clears 4.5 to 1, in all eight colours", () => {
    for (const { label, hex } of BIO_ACCENTS) {
        const ink = inkOn(hex);

        assert.ok(
            contrast(ink, hex) >= 4.5,
            `${label}: text on the colour is ${contrast(ink, hex).toFixed(2)} to 1`,
        );

        // The button inside the box: filled with the ink the box
        // chose, lettered in the opposite.
        const onButton = contrast(ink === INK ? PAPER : INK, ink);

        assert.ok(
            onButton >= 4.5,
            `${label}: the button's letters are ${onButton.toFixed(2)} to 1`,
        );
    }
});

test("the fixed colours of the page read as well", () => {
    const quiet = "#4F4A42";

    for (const [what, on] of [
        ["cream", PAPER],
        ["the stamp card's white body", WHITE],
    ] as const) {
        assert.ok(
            contrast(quiet, on) >= 4.5,
            `the muted text on ${what} is ${contrast(quiet, on).toFixed(2)} to 1`,
        );
    }

    assert.ok(contrast(INK, PAPER) >= 4.5);
    // The soft button, mockup 142's second action.
    assert.ok(contrast(INK, "#E7E2D6") >= 4.5);
});

// What is deliberately not checked here: the thin line between
// sections (#D3CDBF on cream, 1.39) and the empty stamp rings
// (#B9B2A2 on white, 2.11). Both are the mockup's values and both are
// decoration -- the sections carry text labels, and the ring row
// carries its own count as an aria-label ("6 of 10 stamps") with the
// same words written underneath it. 1.4.11 is about things that carry
// meaning, and the meaning here is in the text, not the ring.
