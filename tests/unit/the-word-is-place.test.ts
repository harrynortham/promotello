import assert from "node:assert/strict";
import { test } from "node:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// Promotello is for every high-street trade. "Your shop" tells a
// restaurant, a pub, a salon, a gym and a barber that the product was
// built for somebody else, and there were 135 of them in the copy.
//
// docs/VOICE.md has the rule and the replacements. This is the half a
// person forgets: it fails on the banned phrasings in anything a
// customer or an owner reads, and holds the allow-list for the cases
// where "shop" is literally a shop.

const roots = ["app", "lib", "components"];

// Lists of trades and icon keywords. Every "shop" in them is a trade
// a business might pick -- "diy shop", "cake shop" -- and none of it
// is a sentence anybody reads.
const DATA = /google-places|cover-icon-shapes|cover-colours|reserved-handles/;
const SKIP = /node_modules|\.next|tests?\//;

// The generic uses. "Shops" plural in a list of trades is allowed by
// LITERAL below; this catches it standing in for "businesses".
const BANNED = /\bshops?\b|\bshop's\b|\bat the counter\b|\bat the till\b/i;

// Where "shop" is the trade, not the product's word for a business.
// A barber shop is a barber shop whoever is reading.
const LITERAL =
    /coffee shop|barber shop|barber's shop|print[ -]shop|butcher shop|chip shop|fish and chip shop|farm shop|sweet shop|pet shop|charity shop|bike shop|bicycle shop|cycle shop|record shop|book shop|gift shop|toy shop|vape shop|wine shop|bottle shop|sandwich shop|kebab shop|dessert shop|craft shop|plant shop|watch shop|vintage shop|workshop|shopping|shopify|shopfront|zero waste shop|head shop/i;

// Lists of trades, where shops are one of several and belong.
const TRADE = "cafes?|caf[\u00e9e]s?|restaurants?|salons?|barbers?|pubs?|gyms?|businesses";
const A_LIST_OF_TRADES = new RegExp(
    `(${TRADE})[^.]{0,80}\\bshops\\b|\\bshops\\b[^.]{0,80}(${TRADE})`,
    "i",
);

function files(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);

        if (SKIP.test(path)) return [];
        if (statSync(path).isDirectory()) return files(path);

        return /\.tsx?$/.test(path) ? [path] : [];
    });
}

test("the word for a business is not \"shop\"", () => {
    const offenders: string[] = [];

    for (const root of roots) {
        for (const path of files(root)) {
            // This file quotes the phrasings it bans.
            if (path.includes("the-word-is-place")) continue;
            if (DATA.test(path)) continue;

            // Block comments run over many lines, and the lines in
            // the middle do not start with anything.
            let inBlockComment = false;

            readFileSync(path, "utf8")
                .split("\n")
                .forEach((line, i) => {
                    // Comments explain the code; nobody reads them in
                    // the product. Identifiers are not words either --
                    // shop.id and useMyShops() stay (docs/VOICE.md is
                    // about what a person reads).
                    const opens = /\{?\/\*/.test(line);
                    const closes = /\*\//.test(line);

                    if (inBlockComment) {
                        if (closes) inBlockComment = false;
                        return;
                    }

                    if (opens && !closes) {
                        inBlockComment = true;
                        return;
                    }

                    if (/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(line) || (opens && closes)) return;

                    // The whole line, not just text that happens
                    // to sit between its tags on one line. The first
                    // version read `>text<` and quoted strings only,
                    // so JSX prose on a line of its own -- which is
                    // most of the copy on a marketing page -- was
                    // invisible to it. Six live strings on the home
                    // page went through that gap.
                    const code =
                        /^\s*(import|export|const|let|var|function|return|type|interface|await|async|if|for|while)\b/.test(
                            line,
                        ) ||
                        /[{}();=,:]\s*$/.test(line.trim()) ||
                        /\$\{|=>|^\s*[\w"']+\s*:/.test(line) ||
                        // A bare expression: `shop.stillSettingUp` on
                        // a line of its own is a ternary's condition,
                        // not a sentence.
                        /^\s*[\w$]+(\.[\w$]+)+\s*$/.test(line);

                    const copy = code
                        ? [
                              ...[...line.matchAll(/"([^"]{4,})"|'([^']{4,})'|`([^`]{4,})`/g)]
                                  .flatMap((m) => [m[1], m[2], m[3]])
                                  .filter(Boolean),
                              ...[...line.matchAll(/>([^<>{}]{4,})</g)].map((m) => m[1]),
                          ]
                        : [line.replace(/<[^>]*>/g, " ")];

                    for (const raw of copy) {
                        // What is interpolated is code, not copy.
                        const text = raw.replace(/\$\{[^}]*\}/g, " ");

                        if (!BANNED.test(text)) continue;
                        if (LITERAL.test(text)) continue;
                        if (A_LIST_OF_TRADES.test(text)) continue;
                        // An import path, a class list or a bare
                        // identifier is not a sentence. Checked by
                        // what it looks like rather than by how many
                        // words it has: the first version skipped
                        // anything under three words, which quietly
                        // swallowed "Founding shops" on the pricing
                        // page.
                        if (!/\s/.test(text)) continue;
                        if (/^[\w-]+(\/[\w-]+)+$/.test(text)) continue;
                        if (/(^|\s)(text|bg|border|rounded|flex|grid|px|py|mt|mb|gap|size|font)-/.test(text)) continue;

                        offenders.push(`${path}:${i + 1}  ${text.trim().slice(0, 88)}`);
                    }
                });
        }
    }

    assert.deepEqual(
        offenders,
        [],
        `"shop" is standing in for "business", or a counter is being pointed at.\n` +
            `docs/VOICE.md has the replacements.\n${offenders.join("\n")}`,
    );
});
