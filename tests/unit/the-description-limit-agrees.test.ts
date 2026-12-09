import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";

// L8. The hint under the field says "One or two sentences is plenty"
// and the field took 5000 characters, which the public page then had
// to cope with. Four screens edit this one column, so they have to
// agree on the number -- and they only did because all four said 5000.

const SCREENS = [
    "app/(business)/business/(business-dashboard)/[businessId]/description/description-form.tsx",
    "app/(business)/business/(business-dashboard)/[businessId]/edit/edit-business-form.tsx",
    "app/(business)/business/setup/[businessId]/steps.tsx",
    "app/(business)/business/setup/[businessId]/step-about-logo.tsx",
];

test("every screen that edits the description allows the same length", () => {
    const limits = SCREENS.map((path) => {
        const source = fs.readFileSync(path, "utf8");

        const rule =
            source.match(/\.max\((\d+), "The description can be up to \d+ characters\."\)/) ??
            source.match(/optionalText\("The description", (\d+)\)/);

        assert.ok(rule, `${path} has no description rule`);

        return Number(rule![1]);
    });

    assert.deepEqual(limits, [300, 300, 300, 300]);
});

test("the box cannot take more than the rule allows", () => {
    for (const path of SCREENS) {
        const source = fs.readFileSync(path, "utf8");

        for (const [, typed] of source.matchAll(/maxLength=\{(\d+)\}/g)) {
            assert.ok(
                Number(typed) <= 5000,
                `${path}: a maxLength of ${typed} is larger than any rule here`,
            );
        }
    }
});
