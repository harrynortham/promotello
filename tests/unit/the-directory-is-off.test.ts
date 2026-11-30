import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { DIRECTORY_ENABLED } from "@/lib/features";

// docs/VOICE.md: copy does not claim the product does something it
// does not do, and names this exact sentence as one of the four it
// caught -- "You're also listed in the Bristol directory", to a
// business that was not.
//
// It came back. Seven sentences told businesses their offers were
// on a directory, including the outreach page we use to win them,
// which said "Your page sits in the Bristol directory, under
// Bakeries, where people look for somewhere to go." While
// DIRECTORY_ENABLED is false those addresses send a visitor to the
// home page, so nobody is browsing anything.

function filesUnder(dir: string, out: string[] = []) {
    for (const name of readdirSync(dir)) {
        if (name === "node_modules" || name === ".next") continue;
        const path = join(dir, name);
        if (statSync(path).isDirectory()) filesUnder(path, out);
        else if (path.endsWith(".tsx") || path.endsWith(".ts")) out.push(path);
    }
    return out;
}

// Admin pages describe what a suspension does to staff, who know
// what is switched on. This is about what a customer or a business
// is told.
//
// The directory's own pages are exempt for a different reason: while
// the flag is false those addresses send a visitor to the home page,
// so their words are never read. They would all have to be rewritten
// the day it is switched on, which is the day their copy is true
// again.
const BEHIND_THE_FLAG = /app\/\(marketing\)\/(offers|businesses|explore|categories)\//;

const INTERNAL = (path: string) =>
    path.startsWith("app/admin/") || BEHIND_THE_FLAG.test(path);

test("no copy promises a directory while it is switched off", () => {
    if (DIRECTORY_ENABLED) return;

    const promises: string[] = [];

    for (const path of [...filesUnder("app"), ...filesUnder("components")]) {
        if (INTERNAL(path)) continue;

        // A JSX comment runs over several lines and only the first
        // carries the /*, so the rest have to be tracked rather than
        // matched -- that is where two of these were hiding.
        let inComment = false;

        for (const line of readFileSync(path, "utf8").split("\n")) {
            if (inComment) {
                if (line.includes("*/")) inComment = false;
                continue;
            }

            if (/\/\*/.test(line) && !line.includes("*/")) inComment = true;
            const code = line.replace(/\/\/.*$/, "").replace(/\/\*.*$/, "");
            if (!/directory/i.test(code)) continue;
            // The flag itself, and the routes it guards, are not copy.
            if (/DIRECTORY_ENABLED|from "@\/lib\/features"/.test(code)) continue;
            // Prose in JSX is not quoted, which is how "We check
            // every page before it goes on the directory" survived
            // the first pass. Any line that still says the word
            // counts; \b at both ends keeps identifiers like
            // directorySheet out of it.
            if (!/\bdirectory\b/i.test(code)) continue;

            promises.push(`${path}: ${code.trim().slice(0, 72)}`);
        }
    }

    assert.deepEqual(promises, [], `The directory is off:\n${promises.join("\n")}`);
});
