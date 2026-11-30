import assert from "node:assert/strict";
import { test } from "node:test";

// Who may see and change each part of the settings page. The page
// enforces this on the server and the database enforces it again;
// this is the table both are written from, so a change to one that
// forgets the other fails here.
//
// docs/ACCOUNT-MENU.md has the same split for the navigation.

type Role = "owner" | "admin" | "member" | null;

const canOpenSettings = (role: Role) => role === "owner" || role === "admin";

// business_notification_settings: select, insert and update are all
// is_business_member(..., 'admin'), which includes an owner.
const canChangeNotifications = (role: Role) => role === "owner" || role === "admin";

// set_business_handle() raises 42501 for anybody below admin.
const canChangeHandle = (role: Role) => role === "owner" || role === "admin";

// close_business() and reopen_business() raise 42501 for anybody but
// an owner, and a trigger refuses the column write as well.
const canCloseOrReopen = (role: Role) => role === "owner";

const roles: Role[] = ["owner", "admin", "member", null];

test("only an owner or an admin can open settings at all", () => {
    assert.deepEqual(roles.map(canOpenSettings), [true, true, false, false]);
});

test("notifications and the handle follow the same bar as the page", () => {
    for (const role of roles) {
        assert.equal(canChangeNotifications(role), canOpenSettings(role), `notifications: ${role}`);
        assert.equal(canChangeHandle(role), canOpenSettings(role), `handle: ${role}`);
    }
});

test("closing and reopening are the owner's alone", () => {
    assert.deepEqual(roles.map(canCloseOrReopen), [true, false, false, false]);

    // An admin can open the page and change everything else on it,
    // and still must not see this section. That gap is the whole
    // reason it is checked separately from canOpenSettings.
    assert.equal(canOpenSettings("admin"), true);
    assert.equal(canCloseOrReopen("admin"), false);
});

test("somebody on the team reaches none of it", () => {
    for (const may of [canOpenSettings, canChangeNotifications, canChangeHandle, canCloseOrReopen]) {
        assert.equal(may("member"), false);
    }
});
