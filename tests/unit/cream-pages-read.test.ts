import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// Ink is the primary surface, so --foreground is cream
// (app/globals.css). That makes text-foreground invisible on a cream
// page -- not faint, invisible: eight links on /business/register,
// /login and /signup were cream on cream at 1.00:1, including Terms of
// Service and Privacy Policy.
//
// They had always been correct. The flip to ink made them wrong
// without touching them, which is the same way the field errors went
// wrong, and nothing noticed either time because a link's words are
// right whatever colour it is drawn in.
//
// So: a file that paints itself cream says what colour its text is.

function filesUnder(dir: string, out: string[] = []) {
    for (const name of readdirSync(dir)) {
        if (name === "node_modules" || name === ".next") continue;
        const path = join(dir, name);
        if (statSync(path).isDirectory()) filesUnder(path, out);
        else if (path.endsWith(".tsx")) out.push(path);
    }
    return out;
}

const CREAM = /bg-brand-paper|bg-\[#F4F0E6\]|bg-\[#FFF8F0\]/;

test("a cream page never writes its text in the ink surface's colour", () => {
    const wrong: string[] = [];

    for (const path of [...filesUnder("app"), ...filesUnder("components")]) {
        const src = readFileSync(path, "utf8");

        if (!CREAM.test(src)) continue;

        for (const [index, line] of src.split("\n").entries()) {
            // text-foreground resolves to cream, which is the one that
            // disappears. text-muted-foreground reads on both and is
            // left alone.
            if (/\btext-foreground\b/.test(line)) {
                wrong.push(`${path}:${index + 1}`);
            }
        }
    }

    assert.deepEqual(
        wrong,
        [],
        "On a cream surface say text-brand-ink. text-foreground is cream, "
            + `because ink is the primary surface:\n${wrong.join("\n")}`,
    );
});
