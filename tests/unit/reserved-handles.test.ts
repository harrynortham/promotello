import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";

import { RESERVED_HANDLES, REVIEW_HANDLES, checkHandle } from "@/lib/reserved-handles";

// The live rule is handle_is_reserved() in the database. This file is
// where the list is written down, and the migration's arrays were
// generated from it, so the one thing worth testing is that the two
// have not drifted apart since.
const MIGRATION = "supabase/migrations/20270326090000_the_longer_reserved_list.sql";
const sql = readFileSync(MIGRATION, "utf8");

// Squashed exactly as the comparison squashes a candidate. A hyphen in
// the list can never match, because what arrives has had its hyphens
// taken out -- which is how 16 of these silently stopped matching the
// first time the arrays were generated.
const squash = (value: string) => value.replace(/[._\-\s]/g, "");

test("every reserved name is in the migration, in the form that can match", () => {
    for (const name of RESERVED_HANDLES) {
        assert.ok(sql.includes(`'${squash(name)}'`), `${name} missing from ${MIGRATION}`);
    }
});

test("every held chain is in the migration too", () => {
    for (const name of REVIEW_HANDLES) {
        assert.ok(sql.includes(`'${squash(name)}'`), `${name} missing from ${MIGRATION}`);
    }
});

test("nothing in the list is stored with a separator", () => {
    // Both sides squash, so a hyphenated entry is dead weight that
    // looks like cover and is not.
    const arrays = sql.split("array[").slice(1).join("array[");
    assert.ok(!/\n\s+'[a-z0-9]*-[a-z0-9-]*'/.test(arrays), "a hyphenated entry is in an array");
});

test("the obvious ways round it are closed", () => {
    for (const dodge of ["admin", "a-d-m-i-n", "adm1n", "ADMIN", "@admin"]) {
        assert.equal(checkHandle(dodge).ok, false, dodge);
    }

    assert.equal(checkHandle("promotello-uk").ok, false, "anything starting with our name");
});

test("a chain is held rather than refused for good", () => {
    const greggs = checkHandle("greggs");

    assert.equal(greggs.ok, false);
    assert.equal(greggs.ok === false && greggs.reason, "needs_review");
});

// The check the plan asks for before this list goes live, kept so it
// keeps being true: no handle anybody already has becomes unusable.
test("no handle in use would now be blocked", () => {
    const live = [
        "dublinpub", "eldiablo", "fernfig", "fornorosso", "francosbarberinglounge",
        "granitegrip", "harbourgrind", "hawabarbers", "hobbshousebakery", "jinzu",
        "joesbakery", "littleloaf", "lockboxescaperooms", "loopvintage", "northsidebarbers",
        "pizzarova", "quaysidecoffee", "scooptheory", "secondspinrecords", "spokechain",
        "stillpointyoga", "sudssnips", "superstarfishbar", "thebluelagooncafebar",
        "thedrapersarms", "thefoldedpage", "thelanternrooms", "thereelroom",
        "thewharfhouse", "tidewatertaproom", "willowskinrooms",
    ];

    for (const handle of live) {
        assert.equal(checkHandle(handle).ok, true, handle);
    }
});
