import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// A back button with the next thing jammed against it.
//
// On the new stamp card page "1 of 3" sat flush against the notice
// above it, and against the back button itself on a business making
// its first card, because the steps carried no top margin and the
// spacing was a margin on whichever thing happened to be second. The
// page spaces its own children now.
const page = readFileSync(
    "app/(business)/business/(business-dashboard)/[businessId]/stamp-card/new/page.tsx",
    "utf8",
);

test("the page spaces its children, not the second one of them", () => {
    assert.match(page, /<div className="flex flex-col gap-6 text-brand-paper">/);

    // The notice used to carry the only gap on the page, which left
    // nothing between it and the steps under it.
    assert.doesNotMatch(page, /<Alert kind="info" className="mt-8">/);
});

test("the back link stays on the left, at its own width", () => {
    // A flex column stretches its children across, so the button went
    // full width and its own justify-center put "Stamp cards" in the
    // middle of the page. Only the button opts out: the notice and
    // the steps do want the width.
    assert.match(page, /<Button className="self-start" render=\{<Link href=\{back\} \/>\}/);
    assert.doesNotMatch(page, /className="flex flex-col gap-6 text-brand-paper items-start"/);
});

test("the steps are a child of that column, under the notice", () => {
    const column = page.slice(page.indexOf('className="flex flex-col gap-6'));

    const button = column.indexOf("Stamp cards");
    const notice = column.indexOf('<Alert kind="info">');
    const steps = column.indexOf("<NewCardSteps");

    assert.ok(button > -1 && notice > button, "the notice is not under the back button");
    assert.ok(steps > notice, "the steps are not under the notice");

    // And nothing between them reintroduces a margin of its own.
    assert.doesNotMatch(column.slice(button, steps), /className="[^"]*\bmt-\d/);
});

test("the edit page next door keeps the gap it already had", () => {
    // mt-6 under the same back button, which is where the 24px came
    // from rather than a number picked here.
    const edit = readFileSync(
        "app/(business)/business/(business-dashboard)/[businessId]/stamp-card/[programId]/edit/page.tsx",
        "utf8",
    );

    assert.match(edit, /<header className="mt-6 /);
});
