import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";

import { automationDetails } from "@/lib/automations";
import { planComparison } from "@/lib/plan-features";

// Phase 4. The marketing pages each kept their own idea of which plan
// a feature was on, and disagreed:
//
//   Team          Features: Free        How it works: Pro
//   Scan counts   plan table: Free      both pages: "Scan counts on Pro"
//   Automations   Features: Pro         How it works: Growth
//
// lib/plan-features.ts is the one list (CLAUDE.md), and the product
// itself is the arbiter: nothing in the invitation path is gated on a
// plan, and poster-list.tsx draws the scan count with no plan check.

// Comments stripped first. These files explain what the old claims
// were and why they were wrong, so a test reading the raw text finds
// its own quarry quoted back at it -- which is how this one failed the
// first time I ran it.
const claimsIn = (path: string) =>
    fs
        .readFileSync(path, "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");

const HOW_IT_WORKS = claimsIn("app/(marketing)/how-it-works/page.tsx");
const FEATURES = claimsIn("app/(marketing)/features/page.tsx");

const rowFor = (feature: string) => {
    const row = planComparison.find((one) => one.feature === feature);

    assert.ok(row, `${feature} is not in planComparison`);

    return row!;
};

test("the one list still says Team and scan counts are on Free", () => {
    // If this ever changes, the pages are wrong again rather than
    // right -- which is the point of reading it here.
    assert.ok(rowFor("Team accounts for your staff").free);
    assert.ok(rowFor("QR posters with scan counts").free);
});

test("no page claims scan counts are on Pro", () => {
    for (const [name, source] of [
        ["how it works", HOW_IT_WORKS],
        ["features", FEATURES],
    ] as const) {
        assert.doesNotMatch(source, /Scan counts on Pro/, `${name} still says it`);
    }
});

test("no page puts Team behind a plan", () => {
    // The entry, and whatever follows it up to the next one.
    for (const [name, source] of [
        ["how it works", HOW_IT_WORKS],
        ["features", FEATURES],
    ] as const) {
        const at = source.indexOf('title: "Team"');

        if (at === -1) continue;

        const entry = source.slice(at, at + 600);
        const upToNext = entry.slice(0, entry.indexOf("title:", 14) + 1 || undefined);

        assert.doesNotMatch(upToNext, /plan: "(Pro|Growth)"/, `${name} puts Team on a plan`);
    }
});

test("automations are described as both plans, because they are", () => {
    const plans = new Set(Object.values(automationDetails).map((one) => one.plan));

    assert.deepEqual([...plans].sort(), ["growth", "pro"], "four each, last I counted");

    // So neither "Pro" alone nor "Growth" alone is the truth.
    for (const [name, source] of [
        ["how it works", HOW_IT_WORKS],
        ["features", FEATURES],
    ] as const) {
        const at = source.indexOf('title: "Automations"');

        assert.ok(at > -1, `${name} has no Automations entry`);

        assert.match(
            source.slice(at, at + 800),
            /plan: "Pro, more on Growth"/,
            `${name} names only one plan`,
        );
    }
});

test("the mocked-up voucher code is the shape a real one is", () => {
    const pictures = fs.readFileSync("app/(marketing)/features/product-pictures.tsx", "utf8");

    // upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))
    // in 20261012130000_offer_redemptions.sql: ten upper-case hex
    // characters, no space.
    assert.match(pictures, /\b[0-9A-F]{10}\b/, "no code of the right shape in the mock-up");
    assert.doesNotMatch(pictures, /ODD 4F7K/, "the old eight-character one with a space");
});
