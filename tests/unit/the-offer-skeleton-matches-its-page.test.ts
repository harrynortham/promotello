import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";

// The offer editor's loading fallback.
//
// docs/DASHBOARD-PAGES.md: "A page whose fallback does not match it
// does not fade in, it rearranges", and "Skeleton's bg-muted is a
// light-theme token. On #151412 it is a pale slab."
//
// Both of these were true at once of the two offer pages: the skeleton
// was the old white single-card form -- a photo row, category beside
// type, a radio grid -- on a page that has been three dark panels since
// the rebuild from mockup 57.
//
// So this holds the two together by reading the strings out of both,
// rather than restating them here where they could drift.

const SKELETONS = fs.readFileSync("components/dashboard-skeletons.tsx", "utf8");
const SECTION = fs.readFileSync("components/offer-editor-fields.tsx", "utf8");
const SHELL = fs.readFileSync("components/offer-editor-shell.tsx", "utf8");

// Just the offer part of the file: other pages in it are cream, and
// are allowed their white cards.
const offerSkeleton = SKELETONS.slice(
    SKELETONS.indexOf("// The offer editor, as it is now."),
    SKELETONS.indexOf("// The business's own details:"),
)
    // Comments stripped, because they explain what the old colours
    // were -- "Skeleton's own bg-muted is a light-theme token" -- and a
    // test grepping for banned words finds its own quarry quoted back.
    // That is the second time in this brief, so it is worth saying out
    // loud: a test that reads source has to know a claim from an
    // explanation of a claim.
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

test("the skeleton's panel is the editor's panel, string for string", () => {
    const panel = SECTION.match(/className="(flex flex-col gap-\[\d+px\] rounded-3xl bg-\[#[0-9A-Fa-f]{6}\] p-\[\d+px\])"/);

    assert.ok(panel, "the editor still has a Section with that shape");
    assert.ok(
        offerSkeleton.includes(panel![1]),
        `the skeleton should use the same string: ${panel![1]}`,
    );
});

test("the skeleton's columns are the shell's columns", () => {
    for (const column of [
        "flex min-w-0 flex-[3_1_420px] flex-col gap-4",
        "flex min-w-0 flex-[2_1_320px] flex-col gap-4 lg:sticky lg:top-5",
        "mt-7 flex flex-wrap items-start gap-7",
        "flex flex-wrap items-center justify-end gap-2 pt-1",
    ]) {
        assert.ok(SHELL.includes(column), `the shell still uses: ${column}`);
        assert.ok(offerSkeleton.includes(column), `the skeleton should too: ${column}`);
    }
});

test("three panels, because the page draws three", () => {
    const drawn = (SECTION.match(/<Section title="/g) ?? []).length;
    const stood = (offerSkeleton.match(/<OfferSectionSkeleton/g) ?? []).length;

    assert.equal(drawn, 3, "the editor draws three sections");
    assert.equal(stood, drawn, "the skeleton stands in for each one");
});

test("nothing in it is a light-theme colour", () => {
    // The page is ink. bg-muted is the light token, and bg-white and a
    // paper fill belong to the cream pages further down this file.
    assert.doesNotMatch(offerSkeleton, /bg-muted/);
    assert.doesNotMatch(offerSkeleton, /bg-white/);
    assert.doesNotMatch(offerSkeleton, /text-brand-ink"/);

    // The blocks tint from the paper, which is what the doc asks
    // for. BLOCK is that tint, shared by every ink skeleton in the
    // file since 11 Dec 2026.
    assert.match(offerSkeleton, /BLOCK|bg-brand-paper\/10/);
    assert.match(offerSkeleton, /bg-brand-paper\/15/);
});

test("the back link is in it, so the heading does not move", () => {
    // "Include whatever is always in the same place, such as the
    // page's one button. Leaving it out moves the heading when the
    // page lands."
    assert.match(offerSkeleton, /h-11 w-24/);
});
