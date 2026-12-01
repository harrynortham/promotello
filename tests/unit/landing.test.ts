import assert from "node:assert/strict";
import { test } from "node:test";

import { landingFor, type Membership } from "@/lib/landing";

// Where an unasked sign-in puts somebody. The role matters: Today is
// the owner's screen -- a setup checklist with steps a member cannot
// do, and a plan they do not buy -- so somebody on the team lands at
// the counter instead (docs/ACCOUNT-MENU.md, mockup 123).

const user = (app_metadata: Record<string, unknown> = {}) =>
    ({ app_metadata }) as unknown as Parameters<typeof landingFor>[0];

const at = (role: string, business_id = "shop-1"): Membership => ({ business_id, role });

test("an owner of one place lands on its dashboard", () => {
    assert.equal(landingFor(user(), [at("owner")]), "/business/shop-1");
});

test("an admin of one place lands there too: they run it with them", () => {
    assert.equal(landingFor(user(), [at("admin")]), "/business/shop-1");
});

test("somebody on the team lands where the scanner is", () => {
    // Today, since the scanner moved there and Used and stamped
    // became a record they cannot act on. Today opens with the
    // scanner already up for a member and without the owner's
    // checklist or the button to write an offer.
    assert.equal(landingFor(user(), [at("member")]), "/business/shop-1");
});

test("several places still need the chooser, whatever the roles", () => {
    assert.equal(landingFor(user(), [at("member", "a"), at("owner", "b")]), "/business/dashboard");
});

test("no place, and no half-finished sign-up, is the customer area", () => {
    assert.equal(landingFor(user(), []), "/dashboard");
});

test("signed up to run a business but never finished goes back to finishing it", () => {
    assert.equal(
        landingFor(user({ business_signup_at: "2026-11-30T09:00:00Z" }), []),
        "/business/setup/new",
    );
});
