import assert from "node:assert/strict";
import { test } from "node:test";

import {
    MOST_SHOPS_SHOWN,
    accountMenu,
    dashboardFor,
    myPageFor,
    type MenuReader,
    type MenuShop,
} from "@/lib/account-menu";

// The five situations in docs/ACCOUNT-MENU.md. Written as tests
// because every bug this menu has had was a case that was not the
// author's own account: an owner shown the customer list, three
// dashboards on one menu, a deduplication that removed the wrong row,
// and somebody on a team who had never been thought about at all.
// None of those survive a list of what each person should see.

const shop = (over: Partial<MenuShop> = {}): MenuShop => ({
    id: "shop-1",
    name: "Odd Sock Coffee",
    handle: "oddsockcoffee",
    stillSettingUp: false,
    role: "owner",
    ...over,
});

const reader = (over: Partial<MenuReader> = {}): MenuReader => ({
    shops: [],
    holdsCards: false,
    holdsVouchers: false,
    ...over,
});

const labels = (menu: ReturnType<typeof accountMenu>) =>
    menu.flatMap((group) => group.rows.map((row) => row.label));

const hrefOf = (menu: ReturnType<typeof accountMenu>, label: string) => {
    const row = menu.flatMap((group) => group.rows).find((one) => one.label === label);
    return row && row.kind === "link" ? row.href : null;
};

test("a customer with no place is offered their own things, and one way into running one", () => {
    const menu = accountMenu(reader());

    assert.deepEqual(labels(menu), [
        "My stamp cards",
        "My offers",
        "Notifications",
        "Account settings",
        "Claim your free page",
    ]);

    // The question is the disambiguation: "Claim your free page" alone
    // is what a stranger is told, and to somebody signed in it reads
    // as the page they already have.
    assert.equal(menu.at(-1)?.label, "Run a business?");
    assert.equal(hrefOf(menu, "Claim your free page"), "/business/register");

    // Nothing of the owner's menu leaks in.
    assert.equal(labels(menu).includes("Dashboard"), false);
    assert.equal(labels(menu).includes("View my page"), false);
});

test("an owner with one place gets it, named, and their page", () => {
    const menu = accountMenu(reader({ shops: [shop()] }));

    assert.equal(menu[0].label, "Odd Sock Coffee");
    assert.deepEqual(menu[0].rows.map((row) => row.label), ["Dashboard", "View my page"]);
    assert.equal(hrefOf(menu, "Dashboard"), "/business/shop-1");
    assert.equal(hrefOf(menu, "View my page"), "/@oddsockcoffee");

    // The handle is shown under it, so they can see what they are
    // about to open.
    const page = menu[0].rows.find((row) => row.label === "View my page");
    assert.equal(page?.kind === "link" ? page.note : null, "@oddsockcoffee");

    // And nothing invites them to claim a page they have.
    assert.equal(labels(menu).includes("Claim your free page"), false);
});

test("a place still being built offers the next thing to do, not a dashboard", () => {
    const menu = accountMenu(reader({ shops: [shop({ stillSettingUp: true })] }));

    assert.deepEqual(menu[0].rows.map((row) => row.label), ["Finish setting up"]);
    assert.equal(hrefOf(menu, "Finish setting up"), "/business/setup/shop-1");

    // No "View my page" while it is not one worth opening.
    assert.equal(labels(menu).includes("View my page"), false);
    assert.equal(labels(menu).includes("Dashboard"), false);
});

test("several places are listed by name, with where each has got to", () => {
    const menu = accountMenu(
        reader({
            shops: [
                shop({ id: "a", name: "Odd Sock Coffee" }),
                shop({ id: "b", name: "Odd Sock Bakehouse", stillSettingUp: true, handle: "bakehouse" }),
            ],
        }),
    );

    assert.equal(menu[0].label, "Your places");
    assert.deepEqual(menu[0].rows.map((row) => row.label), [
        "Odd Sock Coffee",
        "Odd Sock Bakehouse",
        "All my places",
        "And add another",
    ]);

    const states = menu[0].rows.map((row) => (row.kind === "link" ? row.note : null));
    assert.deepEqual(states.slice(0, 2), ["Live", "Still setting up"]);

    // Each opens the right thing for its state.
    assert.equal(hrefOf(menu, "Odd Sock Coffee"), "/business/a");
    assert.equal(hrefOf(menu, "Odd Sock Bakehouse"), "/business/setup/b");
    assert.equal(hrefOf(menu, "And add another"), "/business/setup/new");

    // No "my page" with several: there is not one to open.
    assert.equal(labels(menu).includes("View my page"), false);
});

test("somebody on a team goes straight to scanning, and nowhere else", () => {
    const menu = accountMenu(reader({ shops: [shop({ role: "member" })] }));

    assert.equal(menu[0].label, "Odd Sock Coffee");
    assert.deepEqual(menu[0].rows.map((row) => row.label), [
        "Scan a customer",
        "You're on the team",
    ]);
    assert.equal(hrefOf(menu, "Scan a customer"), "/business/shop-1/redemptions");

    // The note is not a link: there is nowhere for it to go.
    assert.equal(menu[0].rows[1].kind, "note");

    // None of the owner's rows, and no invitation to claim a page --
    // they are already attached to one.
    for (const absent of ["Dashboard", "View my page", "All my places", "Claim your free page"]) {
        assert.equal(labels(menu).includes(absent), false, absent);
    }
});

// An owner is not a customer until they behave like one. Two empty
// screens at the top of the menu is worse than two fewer rows.
test("an owner sees their own cards only once they hold one", () => {
    const bare = accountMenu(reader({ shops: [shop()] }));
    assert.equal(labels(bare).includes("My stamp cards"), false);
    assert.equal(labels(bare).includes("My offers"), false);

    const collecting = accountMenu(reader({ shops: [shop()], holdsCards: true }));
    assert.equal(labels(collecting).includes("My stamp cards"), true);
    assert.equal(labels(collecting).includes("My offers"), false);

    // A customer is always offered both: that is what their account is.
    assert.equal(labels(accountMenu(reader())).includes("My stamp cards"), true);
});

test("everybody can reach their notifications and settings", () => {
    const people = [
        reader(),
        reader({ shops: [shop()] }),
        reader({ shops: [shop({ stillSettingUp: true })] }),
        reader({ shops: [shop({ id: "a" }), shop({ id: "b" })] }),
        reader({ shops: [shop({ role: "member" })] }),
    ];

    for (const one of people) {
        const shown = labels(accountMenu(one));
        assert.equal(shown.includes("Notifications"), true);
        assert.equal(shown.includes("Account settings"), true);
    }
});

// The header's one button answers the same question as the first row.
test("the button says what it opens", () => {
    assert.deepEqual(dashboardFor([]), {
        label: "My stamp cards and offers",
        href: "/dashboard",
    });
    assert.equal(dashboardFor([shop()]).href, "/business/shop-1");
    assert.equal(dashboardFor([shop({ stillSettingUp: true })]).label, "Finish setting up");
    assert.equal(dashboardFor([shop({ id: "a" }), shop({ id: "b" })]).href, "/business/dashboard");
});

test("my page is only ever one page", () => {
    assert.equal(myPageFor([shop()]), "/@oddsockcoffee");
    assert.equal(myPageFor([shop({ handle: null })]), null);
    assert.equal(myPageFor([shop({ id: "a" }), shop({ id: "b" })]), null);
    assert.equal(myPageFor([]), null);
});

// The mockup draws two shops. The sample account runs twenty-one, and
// a menu that names them all pushes Sign out off the screen.
test("a long list of places is capped, and says what it is holding back", () => {
    const many = Array.from({ length: 21 }, (_, i) =>
        shop({ id: `s${i}`, name: `Shop ${i}` }),
    );
    const menu = accountMenu(reader({ shops: many }));
    const names = menu[0].rows.filter((row) => row.label.startsWith("Shop "));

    assert.equal(names.length, MOST_SHOPS_SHOWN);

    const all = menu[0].rows.find((row) => row.label === "All my places");
    assert.equal(all?.kind === "link" ? all.note : null, `${21 - MOST_SHOPS_SHOWN} more`);

    // And the tail is still reachable, which is the point of the cap.
    assert.equal(labels(menu).includes("Account settings"), true);
});

test("a short list is not capped, and says nothing about more", () => {
    const menu = accountMenu(
        reader({ shops: [shop({ id: "a" }), shop({ id: "b", name: "Second" })] }),
    );
    const all = menu[0].rows.find((row) => row.label === "All my places");
    assert.equal(all?.kind === "link" ? (all.note ?? null) : "x", null);
});
