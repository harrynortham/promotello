import assert from "node:assert/strict";
import { test } from "node:test";

import { invitableRoles, roleName, roleNamed, roles } from "@/lib/team-roles";

// The words, and the one rule that matters: an owner is not invited.

test("three roles, named the way a person would say them", () => {
    assert.deepEqual(roles.map((role) => role.key), ["member", "admin", "owner"]);
    assert.deepEqual(roles.map((role) => role.name), ["Staff", "Manager", "Owner"]);
});

test("only two can be invited, because an owner is handed the business", () => {
    assert.deepEqual(invitableRoles.map((role) => role.key), ["member", "admin"]);
    assert.equal(roleNamed("owner")!.invitable, false);
});

test("the stored names are untouched", () => {
    for (const key of ["member", "admin", "owner"]) {
        assert.ok(roleNamed(key), key);
    }

    // And nothing on screen says "member" or "admin" at a person.
    for (const role of roles) {
        assert.doesNotMatch(role.name, /member|admin/i);
    }
});

test("an unknown role still shows as something", () => {
    assert.equal(roleName("something_new"), "something_new");
});

test("what each role can do says what the code enforces", () => {
    // Staff scan and stamp, which is add_loyalty_stamp's bar.
    assert.match(roleNamed("member")!.can, /stamp/i);
    assert.match(roleNamed("member")!.summary, /scan/i);

    // A manager is the 'admin' bar: offers, the card, the page.
    assert.match(roleNamed("admin")!.can, /offers/i);
    // And not the team or the plan, which are owner-only.
    assert.match(roleNamed("admin")!.can, /Not the team/i);

    assert.match(roleNamed("owner")!.can, /handing the business over/i);
});
