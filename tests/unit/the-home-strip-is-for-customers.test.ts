import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The strip above the home page (mockup 210). Where it is drawn and
// where it leads are both rules, so both are tests: it is the home
// page only, it goes to /me, and it says nothing about running a place
// on a page that is already covered in that.
const source = readFileSync(
    new URL("../../components/site/customer-strip.tsx", import.meta.url),
    "utf8",
);
const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

test("the strip leads to /me and nowhere else", () => {
    const hrefs = [...code.matchAll(/href=\{?"?([^"}\s]+)"?\}?/g)].map((m) => m[1]);

    assert.ok(code.includes("CUSTOMER_HOME"), "it uses the one name for the customer's page");
    for (const href of hrefs) {
        assert.ok(
            href === "CUSTOMER_HOME" || href === "/me",
            `the strip links to ${href}: the only thing on it is the way to /me`,
        );
    }
});

test("it is drawn on the home page only, and only once we know", () => {
    assert.match(
        code,
        /pathname !== "\/"/,
        "every other marketing page is for somebody deciding whether to sell through Promotello",
    );
    assert.match(
        code,
        /isLoading \|\| user/,
        "it waits for the session, so it never flashes at somebody signed in",
    );
});

test("it says nothing of lime, and has nothing to close", () => {
    for (const wrong of ["brand-accent", "C8F53C", "onClick", "Dismiss", "Close", "useState"]) {
        assert.ok(!code.includes(wrong), `the strip has ${wrong} in it; 210 draws a quiet line`);
    }
});

test("the public header mounts it above the bar, not inside it", () => {
    const header = readFileSync(
        new URL("../../components/site/public-header.tsx", import.meta.url),
        "utf8",
    );

    assert.ok(header.includes("<HomeCustomerStrip />"), "the public header draws the strip");
    // Above the sticky bar, as its own element, or it could not scroll
    // away while the bar stays.
    assert.match(
        header.replace(/\s+/g, " "),
        /<HomeCustomerStrip \/> <MarketingHeader \/>/,
        "the strip comes before the header, and is not part of it",
    );
});
