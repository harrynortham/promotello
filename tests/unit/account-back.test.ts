import assert from "node:assert/strict";
import { test } from "node:test";

import { accountBack } from "@/lib/account-back";

// The back chevron used to be a link to /dashboard, which sent an
// owner who had opened their account from the business dashboard into
// the customer area. These are the cases it has to tell apart.

const ORIGIN = "https://promotello.app";
const owner = (id: string) => ({ id, role: "owner" });

test("came from somewhere of ours, so go back to it", () => {
    assert.deepEqual(
        accountBack(`${ORIGIN}/business/dashboard`, ORIGIN, [owner("a"), owner("b")]),
        { kind: "history" },
    );
});

test("came from another site, so go where they belong", () => {
    assert.deepEqual(accountBack("https://mail.google.com/", ORIGIN, [owner("a")]), {
        kind: "href",
        href: "/business/a",
    });
});

test("opened cold, with no referrer at all", () => {
    assert.deepEqual(accountBack("", ORIGIN, []), { kind: "href", href: "/dashboard" });
});

// Moving between You, Emails and Privacy is not somewhere to go back
// to: the chevron leaves the area rather than walking the three pages
// backwards one at a time.
test("came from another account page, so leave the area", () => {
    assert.deepEqual(accountBack(`${ORIGIN}/account/emails`, ORIGIN, [owner("a")]), {
        kind: "href",
        href: "/business/a",
    });
});

test("one place, several places, no place", () => {
    assert.equal(accountBack("", ORIGIN, [owner("a")]).kind, "href");
    assert.deepEqual(accountBack("", ORIGIN, [owner("a")]), { kind: "href", href: "/business/a" });
    assert.deepEqual(accountBack("", ORIGIN, [owner("a"), owner("b")]), {
        kind: "href",
        href: "/business/dashboard",
    });
    assert.deepEqual(accountBack("", ORIGIN, []), { kind: "href", href: "/dashboard" });
});

// Somebody on a team lands where their job is, the same as signing in.
test("an admin counts as running the place", () => {
    assert.deepEqual(accountBack("", ORIGIN, [{ id: "a", role: "admin" }]), {
        kind: "href",
        href: "/business/a",
    });
});

test("a member is not an owner, so they go to their own things", () => {
    assert.deepEqual(accountBack("", ORIGIN, [{ id: "a", role: "member" }]), {
        kind: "href",
        href: "/dashboard",
    });
});
