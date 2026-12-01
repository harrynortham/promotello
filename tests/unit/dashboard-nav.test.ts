import assert from "node:assert/strict";
import { test } from "node:test";

import {
    dashboardTabs,
    itemForPath,
    sectionOf,
    tabForPath,
    type DashboardTab,
} from "@/lib/dashboard-nav";

// The five tabs, the fourteen screens under them, and which of the two
// navigations lights up where (docs/restyle/mockups/88).

const owner = dashboardTabs({ canManage: true, eventsEnabled: false });
const staff = dashboardTabs({ canManage: false, eventsEnabled: false });

const tab = (tabs: DashboardTab[], id: DashboardTab["id"]) => {
    const found = tabs.find((item) => item.id === id);
    assert.ok(found, `no ${id} tab`);
    return found;
};

test("a tab opens on its first screen, whatever the order says", () => {
    // Written down once. More was reordered to Team, Billing, Settings
    // and the tab has to follow the items rather than keep pointing at
    // the screen that used to be first.
    for (const item of owner) {
        assert.equal(item.path, item.items[0].path, `${item.id} opens somewhere else`);
    }

    assert.equal(tab(owner, "more").path, "/team");
    assert.equal(tab(owner, "customers").path, "/customers");
    assert.equal(tab(owner, "today").path, "");
});

test("the names are the ones on the map, not the old ones", () => {
    const labels = (id: DashboardTab["id"]) => tab(owner, id).items.map((item) => item.label);

    // Home, not Today: it is the screen somebody presses to get
    // back to the start, and the heading on it says hello by name.
    assert.deepEqual(labels("today"), ["Home"]);
    assert.deepEqual(labels("offers"), ["Offers", "Used and stamped"]);
    assert.deepEqual(labels("customers"), [
        "Customers",
        "Stamp card",
        "On autopilot",
        "How it's going",
    ]);
    assert.deepEqual(labels("page"), ["Your page", "Business profile", "Photos", "QR posters"]);
    assert.deepEqual(labels("more"), ["Team", "Billing", "Settings"]);
});

test("the Customers tab opens on the people, not the card", () => {
    // Mockup 88 draws a "Customers" screen first, and it exists now.
    // The tab's own path comes from its first item, so this is also
    // what the sidebar link and the phone tab open.
    const customers = tab(owner, "customers");

    assert.equal(customers.items[0].label, "Customers");
    assert.equal(customers.items[0].path, "/customers");
    assert.equal(customers.path, "/customers");

    // And the card is still there, second.
    assert.equal(customers.items[1].label, "Stamp card");
});

test("Events stays behind its switch", () => {
    const off = tab(dashboardTabs({ canManage: true, eventsEnabled: false }), "offers");
    const on = tab(dashboardTabs({ canManage: true, eventsEnabled: true }), "offers");

    assert.ok(!off.items.some((item) => item.path === "/events"));
    assert.ok(on.items.some((item) => item.path === "/events"));
});

// Every write on the business side is gated on 'admin' in the
// database, so the tabs a member used to be shown were screens where
// every button fails. They get the day and the counter.
test("somebody who cannot manage the place gets Home and the record, and nothing else", () => {
    assert.deepEqual(staff.map((tab) => tab.id), ["today", "offers"]);

    // And the one tab they keep opens on the counter, named for what
    // it is rather than for the offers they cannot write.
    const counter = staff.find((tab) => tab.id === "offers");
    assert.equal(counter?.label, "Used and stamped");
    assert.deepEqual(counter?.items.map((item) => item.path), ["/used-and-stamped"]);

    for (const gone of ["more", "customers", "page"]) {
        assert.ok(!staff.some((tab) => tab.id === gone), gone);
    }
});

test("the rail lights up the right tab on a screen deeper than the pills", () => {
    // The point of the change: /offers/new is still Offers, and
    // /stamp-card/<id>/edit is still Customers.
    assert.equal(tabForPath(owner, "/offers"), "offers");
    assert.equal(tabForPath(owner, "/offers/new"), "offers");
    assert.equal(tabForPath(owner, "/offers/abc-123/edit"), "offers");
    assert.equal(tabForPath(owner, "/used-and-stamped"), "offers");

    assert.equal(tabForPath(owner, "/stamp-card"), "customers");
    assert.equal(tabForPath(owner, "/stamp-card/new"), "customers");
    assert.equal(tabForPath(owner, "/stamp-card/abc-123/edit"), "customers");

    assert.equal(tabForPath(owner, "/posters/new"), "page");
    assert.equal(tabForPath(owner, "/settings/notifications"), "more");
    assert.equal(tabForPath(owner, "/billing/cancel"), "more");
});

test("the profile's own screens light up My page, though they have no pill", () => {
    // /address and the rest are fields of Business profile on screens
    // of their own. Before, nothing in the rail lit up on them.
    for (const path of ["/address", "/cover", "/description", "/hours", "/logo"]) {
        assert.equal(tabForPath(owner, path), "page", path);
        assert.equal(itemForPath(owner, path), null, `${path} should have no pill`);
    }
});

test("the overview matches only itself", () => {
    assert.equal(tabForPath(owner, ""), "today");

    // An empty item path must not swallow every other screen.
    assert.equal(tabForPath(owner, "/offers"), "offers");
});

test("a path that is nobody's belongs to nobody", () => {
    assert.equal(tabForPath(owner, "/nothing-here"), null);

    // A screen whose name merely starts the same way is not a match.
    assert.equal(tabForPath(owner, "/offersomething"), null);
    assert.equal(tabForPath(owner, "/teamwork"), null);
});

test("the pill row belongs to the tab's own screens and no others", () => {
    const here = itemForPath(owner, "/used-and-stamped");
    assert.equal(here?.tab.id, "offers");
    assert.equal(here?.item.label, "Used and stamped");

    // One level deeper keeps its back link instead.
    assert.equal(itemForPath(owner, "/offers/new"), null);
    assert.equal(itemForPath(owner, "/stamp-card/abc-123/edit"), null);
    assert.equal(itemForPath(owner, "/settings/notifications"), null);
});

test("Today has one screen, so it has no row to draw", () => {
    const here = itemForPath(owner, "");

    assert.equal(here?.tab.id, "today");
    assert.equal(here?.tab.items.length, 1);
});

test("the section is what is left after the business", () => {
    assert.equal(sectionOf("/business/abc/offers/new", "abc"), "/offers/new");
    assert.equal(sectionOf("/business/abc", "abc"), "");
    assert.equal(sectionOf("/dashboard", "abc"), "");
});
