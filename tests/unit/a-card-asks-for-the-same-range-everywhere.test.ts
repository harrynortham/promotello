import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";

// M2. The new-card wizard offered 4, 5, 6, 8 or 10 stamps. The editor
// offered 3 to 20, and so did the action that validates a save -- so a
// business that wanted twelve stamps could not make that card, only
// build a ten and change it afterwards.
//
// Three places have to agree on the range. Read from the files rather
// than restated here, so a change in one of them fails rather than
// quietly drifting again.

const read = (path: string) => fs.readFileSync(path, "utf8");

const WIZARD =
    "app/(business)/business/(business-dashboard)/[businessId]/stamp-card/new-card-steps.tsx";
const EDITOR = "app/(business)/business/(business-dashboard)/[businessId]/stamp-card/program-form.tsx";
const ACTION = "app/(business)/business/(business-dashboard)/[businessId]/stamp-card/actions.ts";

test("the wizard can reach every count the editor offers", () => {
    const wizard = read(WIZARD);
    const editor = read(EDITOR);

    // Both build their list the same way: length 18 from 3.
    // [\s\S] rather than the s flag, which this target does not allow.
    const shape = /length:\s*18\s*\}[\s\S]*index\s*\+\s*3/;

    assert.match(wizard, shape, "the wizard offers 3 to 20");
    assert.match(editor, shape, "the editor offers 3 to 20");
});

test("the action allows exactly that range", () => {
    const action = read(ACTION);

    assert.match(action, /stampsRequired >= 3/, "three at the least");
    assert.match(action, /stampsRequired <= 20/, "twenty at the most");
});

test("the five common counts are still offered as shortcuts", () => {
    assert.match(read(WIZARD), /COMMON_COUNTS = \[4, 5, 6, 8, 10\]/);
});
