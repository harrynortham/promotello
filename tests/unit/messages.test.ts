import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// The rules in docs/restyle/DESIGN.md under Messages, enforced.
//
// A message styled by hand is a message that stops matching the
// other four kinds the moment one of them changes, and a banner
// built out of a coloured div is a message nobody can find when the
// rules change. Both used to be everywhere: 122 Alerts, 54 of them
// setting their own colours, and 76 hand-rolled boxes beside them.

function filesUnder(dir: string, out: string[] = []) {
    for (const name of readdirSync(dir)) {
        if (name === "node_modules" || name === ".next") continue;
        const path = join(dir, name);
        if (statSync(path).isDirectory()) filesUnder(path, out);
        else if (path.endsWith(".tsx")) out.push(path);
    }
    return out;
}

// product-visuals draws pictures of the product: the captions inside
// its phone frames are illustration, not messages about anybody's
// state, and an "INFO" label on one would be nonsense.
const DRAWS_PICTURES = ["components/product-visuals.tsx"];

const pages = [...filesUnder("app"), ...filesUnder("components")].filter(
    (path) => !path.startsWith("components/ui/") && !DRAWS_PICTURES.includes(path),
);

test("every Alert says which kind it is", () => {
    const missing: string[] = [];

    for (const path of pages) {
        const src = readFileSync(path, "utf8");

        for (const match of src.matchAll(/<Alert\b([^>]*)>/g)) {
            if (!match[1].includes("kind=")) {
                missing.push(`${path}: ${match[0].slice(0, 60)}`);
            }
        }
    }

    assert.deepEqual(missing, [], `An Alert must choose a kind:\n${missing.join("\n")}`);
});

test("no Alert sets its own colours", () => {
    const painted: string[] = [];

    for (const path of pages) {
        const src = readFileSync(path, "utf8");

        for (const match of src.matchAll(/<Alert\b([^>]*)>/g)) {
            // Literal or expression: an Alert that picks its colour
            // with a ternary is still an Alert picking its colour.
            const className = /className=(?:"([^"]*)"|\{([^}]*)\})/.exec(match[1]);
            const given = className && (className[1] ?? className[2]);

            const colour = /\b(?:bg|text|border)-(?:white|black|\[#|(?:red|amber|emerald|orange|yellow|green|slate|zinc|gray|neutral|stone|brand-[a-z-]+)\b)/;

            if (given && colour.test(given)) {
                painted.push(`${path}: ${given.slice(0, 60)}`);
            }
        }
    }

    assert.deepEqual(painted, [], `The kind owns the colours:\n${painted.join("\n")}`);
});

// The shapes that were replaced: a rounded box in a message colour,
// built by hand where an Alert belongs.
test("nothing outside components/ui builds a banner by hand", () => {
    const rolled: string[] = [];

    // The shape that was replaced: a coloured box with padding,
    // holding a message. An icon circle in a message colour has no
    // padding, and a status chip is a Badge -- neither is a banner,
    // and neither should fail this.
    const byHand = /<(p|div)[^>]*className="([^"]*)"/g;

    for (const path of pages) {
        const src = readFileSync(path, "utf8");

        for (const match of src.matchAll(byHand)) {
            const tag = match[1];
            const classes = match[2];
            // A message does not have to be loud. Seven of these were
            // built in white with a thin border, which the first
            // sweep walked past because it only looked for colour.
            // A white box with a border is usually a card, so the
            // quiet shape only counts as a message on a <p>: one
            // paragraph of words, which is what all seven were.
            // A dashed outline is how an empty place says it is
            // empty -- "Nothing scheduled yet" is the absence of
            // content, not a message about anybody's state.
            const emptyState = /\bborder-dashed\b/.test(classes);

            const coloured =
                /\bbg-(?:red|amber|emerald|orange|yellow|green)-\d{2,3}\b/.test(classes) ||
                (tag === "p" &&
                    !emptyState &&
                    /\bbg-white\b/.test(classes) &&
                    /\bborder-brand-ink\/\d+\b/.test(classes));
            const padded = /\bp[xy]?-\d/.test(classes);
            // A pill says what something is, not what just happened.
            const pill = /\brounded-full\b/.test(classes) && /\binline-flex\b/.test(classes);

            if (coloured && padded && !pill) rolled.push(`${path}: ${classes.slice(0, 60)}`);
        }
    }

    assert.deepEqual(rolled, [], `Use Alert instead:\n${rolled.join("\n")}`);
});
