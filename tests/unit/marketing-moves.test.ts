import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";

import { MARKETING_MOVES, MOVED_PAGES } from "@/lib/marketing-moves";

// The old addresses are in outreach emails, a posted letter, printed
// posters and whatever anybody has bookmarked. A redirect that points
// at a page which does not exist is a 404 with extra steps.
test("every move lands on a page that exists", () => {
    for (const [, to] of MARKETING_MOVES) {
        const page =
            to === "/"
                ? "app/(marketing)/page.tsx"
                : `app/(marketing)${to}/page.tsx`;

        assert.ok(existsSync(page), `${to} has no page at ${page}`);
    }
});

test("every move starts under /business and leaves it", () => {
    for (const [from, to] of MARKETING_MOVES) {
        assert.ok(from === "/business" || from.startsWith("/business/"), from);
        assert.ok(!to.startsWith("/business"), `${from} still points under /business`);
    }
});

// A page that moved but is not listed keeps working by accident until
// somebody deletes the folder it no longer has.
test("the pages that moved are all listed", () => {
    const listed = new Set(MARKETING_MOVES.map(([from]) => from));

    for (const page of [
        "/business",
        "/business/about",
        "/business/contact",
        "/business/demo",
        "/business/faq",
        "/business/features",
        "/business/getting-started",
        "/business/help",
        "/business/how-it-works",
        "/business/pricing",
        "/business/product",
        "/business/testimonials",
        "/business/waitlist",
    ]) {
        assert.ok(listed.has(page), `${page} moved without a redirect`);
    }
});

// What stays behind: the dashboard, setup, register and a preview
// link somebody was emailed. A redirect on any of those would break
// the thing outreach is pointing at.
test("nothing that stayed under /business is redirected away", () => {
    for (const [from] of MARKETING_MOVES) {
        for (const stays of [
            "/business/dashboard",
            "/business/register",
            "/business/setup",
            "/business/preview",
        ]) {
            assert.notEqual(from, stays, `${stays} must keep working`);
        }
    }
});

// The same promise for the pages that moved for their own reasons:
// the destination is a real page, and the old address is not one.
test("every other move lands on a page that exists too", () => {
    for (const [from, to] of MOVED_PAGES) {
        const page = existsSync(`app${to}/page.tsx`)
            ? `app${to}/page.tsx`
            : `app/(marketing)${to}/page.tsx`;

        assert.ok(existsSync(page), `${to} has no page`);

        // And the page it came from is gone, or the redirect never
        // fires and both addresses answer.
        assert.ok(
            !existsSync(`app${from}/page.tsx`) && !existsSync(`app/(marketing)${from}/page.tsx`),
            `${from} still has a page of its own`,
        );
    }
});
