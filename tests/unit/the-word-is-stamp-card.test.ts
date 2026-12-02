import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// docs/VOICE.md: the word "stamp card" is not used in this project.
//
// It used to be a wording rule with the database left to call it
// what it liked, which is how "stamp card card" kept turning up in
// copy: a developer who reads loyalty_cards all day writes it
// eventually. The names and the words are the same words now.

function filesUnder(dir: string, out: string[] = []) {
    for (const name of readdirSync(dir)) {
        if (name === "node_modules" || name === ".next") continue;
        const path = join(dir, name);
        if (statSync(path).isDirectory()) filesUnder(path, out);
        else if (/\.(ts|tsx)$/.test(path)) out.push(path);
    }
    return out;
}

// Two places may say it, and only these two.
//
// The reserved list must keep "stamp card" or somebody can claim
// @stamp card, which is exactly what that list exists to stop. And a
// migration already written is history: the file really is called
// 20261025100000_loyalty_cards.sql, so a comment citing it has to
// use its name.
const ALLOWED = (path: string, line: string) =>
    path === "lib/reserved-handles.ts"
    || /_loyalty_cards\.sql/.test(line)
    // Things in the database that were named before the rename and
    // still answer to it: the tables, and the indexes on them. A
    // comment quoting the schema has to quote what is really there,
    // or it is a comment about a different database.
    || /loyalty_(programs|cards)/.test(line)
    // A published blog address. The industry category is the one
    // exception docs/VOICE.md allows, and the post is already out
    // there under that address.
    || /digital-vs-paper-loyalty-cards/.test(line)
    // This file, which cannot ban a word without naming it.
    || path === "tests/unit/the-word-is-stamp-card.test.ts";

test("the word is not in the code", () => {
    const found: string[] = [];

    for (const path of [...filesUnder("app"), ...filesUnder("lib"), ...filesUnder("components"), ...filesUnder("tests")]) {
        const lines = readFileSync(path, "utf8").split("\n");

        lines.forEach((line, i) => {
            if (/loyalt/i.test(line) && !ALLOWED(path, line)) {
                found.push(`${path}:${i + 1}  ${line.trim().slice(0, 60)}`);
            }
        });
    }

    assert.deepEqual(found, [], `"stamp card" is not a word we use:\n${found.join("\n")}`);
});

// A file named after it is the same problem one level up.
test("nothing is named after it either", () => {
    const named = [...filesUnder("app"), ...filesUnder("lib"), ...filesUnder("components"), ...filesUnder("tests")]
        .filter((path) => /loyalt/i.test(path));

    assert.deepEqual(named, [], `rename these:\n${named.join("\n")}`);
});

// The rename had a second failure mode, which cost three rounds of
// finding it by eye: the identifier pass wrote stampCard into prose,
// where the words are two. It reached the screen as "Back to
// stampCard dashboard" and "a stampCard app can't give you".
//
// A name is camelCase on purpose. A sentence is not, so what is
// looked for here is stampCard with English either side of it.
test("stampCard is a name, never a sentence", () => {
    const prose = [
        // "a stampCard app", "the stampCard page"
        /\b(a|an|the|your|our|this|that|each|every|one)\s+stampCards?\b/,
        // "stampCard dashboard", "stampCard stamp"
        /\bstampCards?\s+(app|page|dashboard|card|stamp|wallet|program|programme|list|code|customers?)\b/,
        // "to stampCard", "on stampCard"
        /\b(to|on|in|for|with|from|about)\s+stampCards?\s+[a-z]/,
    ];

    const found: string[] = [];

    for (const path of [...filesUnder("app"), ...filesUnder("lib"), ...filesUnder("components"), ...filesUnder("tests")]) {
        // This file quotes the shapes it is looking for, so it would
        // always find itself.
        if (path === "tests/unit/the-word-is-stamp-card.test.ts") continue;

        readFileSync(path, "utf8")
            .split("\n")
            .forEach((line, i) => {
                if (prose.some((one) => one.test(line))) {
                    found.push(`${path}:${i + 1}  ${line.trim().slice(0, 64)}`);
                }
            });
    }

    assert.deepEqual(found, [], `two words in a sentence:\n${found.join("\n")}`);
});
