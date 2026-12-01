import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";

// A sitemap that lists redirects is a sitemap asking to be ignored,
// which app/sitemap.ts says twice in its own comments. It said it
// about /categories and then listed the six pages under it anyway,
// outside the check that hides them, so while the directory was off
// Google was handed six 307s.
//
// Checked by position, not by name: the first version of this test
// asked whether the address appeared inside the switch, which a
// second copy outside it answered yes to.

const sitemap = readFileSync("app/sitemap.ts", "utf8");

test("every /categories address is behind the directory switch", () => {
    const opens = sitemap.indexOf("DIRECTORY_ENABLED");
    const closes = sitemap.indexOf(": []),", opens);

    assert.ok(opens > -1 && closes > opens, "the switch is still in the file");

    const found = [...sitemap.matchAll(/"(\/categories[^"]*)"/g)];
    assert.ok(found.length > 0, "the category addresses are still in the file");

    for (const one of found) {
        const at = one.index ?? -1;

        assert.ok(
            at > opens && at < closes,
            `${one[1]} is listed outside the DIRECTORY_ENABLED check, so it ships while the directory is hidden`,
        );
    }
});
