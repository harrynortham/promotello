import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { BRAND_ACCENT, BRAND_INK, BRAND_PAPER } from "@/lib/brand";

// The brand colours live in two places because they have to: CSS for
// pages, constants for emails and generated images, which cannot read a
// CSS variable. This is what keeps the two the same.
const css = readFileSync("app/globals.css", "utf8");

function variable(name: string) {
    const match = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(css);

    assert.ok(match, `--${name} is not a hex colour in app/globals.css`);

    return match[1].toUpperCase();
}

test("the brand colours in CSS and in code are the same", () => {
    assert.equal(variable("promotello-ink"), BRAND_INK.toUpperCase());
    assert.equal(variable("promotello-coral"), BRAND_ACCENT.toUpperCase());
    assert.equal(variable("promotello-cream"), BRAND_PAPER.toUpperCase());
});
