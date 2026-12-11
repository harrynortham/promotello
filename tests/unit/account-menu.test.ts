import assert from "node:assert/strict";
import { test } from "node:test";

import {
    MOST_SHOPS_SHOWN,
    SHOPS_SHOWN_WHEN_MANY,
    accountMenu,
    dashboardFor,
    myPageFor,
    type MenuReader,
    type MenuShop,
} from "@/lib/account-menu";

// The five situations in docs/ACCOUNT-MENU.md, drawn in mockup 211.
// Written as tests because every bug this menu has had was a case that
// was not the author's own account: an owner shown the customer list,
// three dashboards on one menu, a deduplication that removed the wrong
// row, and somebody on a team who had never been thought about at all.
// None of those survive a list of what each person should see.

const shop = (over: Partial<MenuShop> = {}): MenuShop => ({
    id: "shop-1",
    name: "Odd Sock Coffee",
    handle: "oddsockcoffee",
    stillSettingUp: false,
    role: "owner",
    ...over,
});

const reader = (over: Partial<MenuReader> = {}): MenuReader => ({ shops: [], ...over });

type Menu = ReturnType<typeof accountMenu>;

const labels = (menu: Menu) => menu.flatMap((group) => group.rows.map((row) => row.label));
const groupLabels = (menu: Menu) => menu.map((group) => group.label ?? null);
const rowOf = (menu: Menu, label: string) =>
    menu.flatMap((group) => group.rows).find((one) => one.label === label) ?? null;
const hrefOf = (menu: Menu, label: string) => rowOf(menu, label)?.href ?? null;

// Their own five, in order, which everybody gets wherever they are.
const THEIR_THINGS = ["Home", "Stamp cards", "Offers", "Places", "What's new"];
const THEIR_ACCOUNT = ["Your account", "Help"];

test("a customer with no place sees their own things and nothing else", () => {
    const menu = accountMenu(reader());

    assert.deepEqual(labels(menu), [...THEIR_THINGS, ...THEIR_ACCOUNT]);

    // The row a signed-in customer on the marketing pages was missing.
    assert.equal(hrefOf(menu, "Home"), "/dashboard");
    assert.equal(hrefOf(menu, "What's new"), "/notifications");
    assert.equal(rowOf(menu, "What's new")?.unread, true);

    // No label over their own things: there is nothing above them for
    // it to tell them apart from (mockup 211).
    assert.deepEqual(groupLabels(menu), [null, null]);
});

test("nothing about business reaches somebody who has no place", () => {
    const menu = accountMenu(reader());

    for (const row of menu.flatMap((group) => group.rows)) {
        assert.ok(
            !row.href.startsWith("/business") && !row.href.startsWith("/admin"),
            `"${row.label}" points at ${row.href}`,
        );
    }

    const words = [...labels(menu), ...groupLabels(menu)].join(" ").toLowerCase();

    for (const phrase of ["claim your free page", "dashboard", "my page", "business", "pricing"]) {
        assert.ok(!words.includes(phrase), `a customer is offered "${phrase}"`);
    }
});

test("an owner with one place gets it first, named, and their page", () => {
    const menu = accountMenu(reader({ shops: [shop()] }));

    assert.deepEqual(groupLabels(menu), ["Odd Sock Coffee", "As a customer", null]);
    assert.deepEqual(labels(menu), [
        "Business dashboard",
        "View my page",
        ...THEIR_THINGS,
        ...THEIR_ACCOUNT,
    ]);

    assert.equal(hrefOf(menu, "Business dashboard"), "/business/shop-1");
    assert.equal(hrefOf(menu, "View my page"), "/@oddsockcoffee");
    // The address as it is printed everywhere else: no scheme, no www.
    assert.equal(rowOf(menu, "View my page")?.note, "promotello.com/@oddsockcoffee");
});

test("a place still being built offers the next thing to do, not a dashboard", () => {
    const menu = accountMenu(reader({ shops: [shop({ stillSettingUp: true })] }));

    assert.deepEqual(labels(menu), ["Finish setting up", ...THEIR_THINGS, ...THEIR_ACCOUNT]);
    assert.equal(hrefOf(menu, "Finish setting up"), "/business/setup/shop-1");
    // A page nobody can open yet is not worth offering.
    assert.equal(rowOf(menu, "View my page"), null);
});

test("a place with no handle yet offers no page", () => {
    const menu = accountMenu(reader({ shops: [shop({ handle: null })] }));

    assert.equal(rowOf(menu, "View my page"), null);
    assert.equal(hrefOf(menu, "Business dashboard"), "/business/shop-1");
});

test("several places are listed by name, with where each has got to", () => {
    const menu = accountMenu(
        reader({
            shops: [
                shop({ id: "a", name: "Odd Sock Coffee" }),
                shop({ id: "b", name: "Odd Sock Bakery", stillSettingUp: true }),
            ],
        }),
    );

    assert.deepEqual(groupLabels(menu), ["Your places", "As a customer", null]);
    assert.deepEqual(labels(menu), [
        "Odd Sock Coffee",
        "Odd Sock Bakery",
        "All my places",
        ...THEIR_THINGS,
        ...THEIR_ACCOUNT,
    ]);

    assert.equal(rowOf(menu, "Odd Sock Coffee")?.state, "live");
    assert.equal(hrefOf(menu, "Odd Sock Coffee"), "/business/a");
    assert.equal(rowOf(menu, "Odd Sock Bakery")?.state, "settingUp");
    // One that is not finished opens where the work is.
    assert.equal(hrefOf(menu, "Odd Sock Bakery"), "/business/setup/b");
    assert.equal(hrefOf(menu, "All my places"), "/business/dashboard");

    // With several there is no "my page" to open, and picking one
    // would be picking wrong most of the time.
    assert.equal(rowOf(menu, "View my page"), null);
});

test("somebody on a team goes straight to scanning, and nowhere else", () => {
    const menu = accountMenu(
        reader({ shops: [shop({ name: "Sharp Barbers", role: "member" })] }),
    );

    assert.deepEqual(groupLabels(menu), ["Sharp Barbers", "As a customer", null]);
    assert.deepEqual(labels(menu), ["Scan a customer", ...THEIR_THINGS, ...THEIR_ACCOUNT]);
    assert.equal(hrefOf(menu, "Scan a customer"), "/business/shop-1");

    // Why there is one row and not six. It is a line, not a link.
    assert.equal(menu[0].note, "You're on the team here.");

    // None of the settings they cannot change.
    assert.equal(rowOf(menu, "Business dashboard"), null);
    assert.equal(rowOf(menu, "View my page"), null);
    assert.equal(rowOf(menu, "All my places"), null);
});

test("nobody but a team member is told why their group is short", () => {
    for (const shops of [[], [shop()], [shop({ stillSettingUp: true })], [shop({ id: "a" }), shop({ id: "b" })]]) {
        for (const group of accountMenu(reader({ shops }))) {
            assert.equal(group.note, undefined);
        }
    }
});

test("a member of one place who owns another is an owner there", () => {
    const menu = accountMenu(
        reader({
            shops: [
                shop({ id: "theirs", name: "Sharp Barbers", role: "member" }),
                shop({ id: "mine", name: "Odd Sock Coffee", role: "owner" }),
            ],
        }),
    );

    // Their own place, not the one they help at.
    assert.deepEqual(groupLabels(menu)[0], "Odd Sock Coffee");
    assert.equal(hrefOf(menu, "Business dashboard"), "/business/mine");
    assert.equal(rowOf(menu, "Scan a customer"), null);
});

test("everybody can reach their account, their help and what is new", () => {
    for (const shops of [
        [],
        [shop()],
        [shop({ stillSettingUp: true })],
        [shop({ id: "a" }), shop({ id: "b" })],
        [shop({ role: "member" })],
    ]) {
        const menu = accountMenu(reader({ shops }));

        assert.equal(hrefOf(menu, "Your account"), "/account");
        // The customer's help, not /help, which opens the business
        // side's articles first. It moved under /me so the header and
        // footer around it stay the customer's.
        assert.equal(hrefOf(menu, "Help"), "/me/help");
        assert.equal(hrefOf(menu, "What's new"), "/notifications");

        // The same five, in the same order, for all five people.
        assert.deepEqual(labels(menu).slice(-7), [...THEIR_THINGS, ...THEIR_ACCOUNT]);
    }
});

test("a platform admin gets the one door into /admin, and nobody else does", () => {
    // The admin area carries no header of its own, so this menu is the
    // way back into it from the rest of the site. The row only links;
    // /admin enforces access.
    const admin = accountMenu(reader({ isAdmin: true }));

    assert.equal(hrefOf(admin, "Platform admin"), "/admin");
    // Last, under the account rows, not among their own things.
    assert.deepEqual(admin.at(-1)?.rows.map((row) => row.label), [
        "Your account",
        "Help",
        "Platform admin",
    ]);

    for (const shops of [[], [shop()], [shop({ role: "member" })]]) {
        assert.equal(rowOf(accountMenu(reader({ shops })), "Platform admin"), null);
    }
});

test("nobody is sold a free page from inside the menu", () => {
    for (const shops of [[], [shop()], [shop({ role: "member" })]]) {
        const menu = accountMenu(reader({ shops }));

        assert.ok(
            !labels(menu).some((label) => label.toLowerCase().includes("claim your free page")),
            "the marketing pages say it, and the customer footer has the one line",
        );
        assert.equal(hrefOf(menu, "Claim your free page"), null);
    }
});

// More than two and the menu names one, not a list it has trimmed:
// four of twenty-one still pushed Your account and Sign out off the
// bottom of a phone.
test("a long list of places names one, and says what it is holding back", () => {
    const many = Array.from({ length: 5 }, (_, index) =>
        shop({ id: `shop-${index}`, name: `Place ${index}` }),
    );
    const menu = accountMenu(reader({ shops: many }));
    const named = menu[0].rows.filter((row) => row.label.startsWith("Place "));

    assert.equal(named.length, SHOPS_SHOWN_WHEN_MANY);
    assert.equal(rowOf(menu, "All my places")?.note, "4 more");
});

test("exactly two are both named", () => {
    const two = [shop({ id: "a", name: "Place A" }), shop({ id: "b", name: "Place B" })];
    const menu = accountMenu(reader({ shops: two }));
    const named = menu[0].rows.filter((row) => row.label.startsWith("Place "));

    assert.equal(named.length, MOST_SHOPS_SHOWN);
});

test("a short list is not capped, and says nothing about more", () => {
    const menu = accountMenu(reader({ shops: [shop({ id: "a" }), shop({ id: "b" })] }));

    assert.equal(rowOf(menu, "All my places")?.note, undefined);
});

test("the button says what it opens", () => {
    assert.deepEqual(dashboardFor([]), {
        label: "My stamp cards and offers",
        href: "/dashboard",
    });
    assert.deepEqual(dashboardFor([shop()]), {
        label: "Go to my dashboard",
        href: "/business/shop-1",
    });
    assert.deepEqual(dashboardFor([shop({ stillSettingUp: true })]), {
        label: "Finish setting up",
        href: "/business/setup/shop-1",
    });
    assert.deepEqual(dashboardFor([shop({ id: "a" }), shop({ id: "b" })]), {
        label: "Go to my dashboard",
        href: "/business/dashboard",
    });
});

test("my page is only ever one page", () => {
    assert.equal(myPageFor([shop()]), "/@oddsockcoffee");
    assert.equal(myPageFor([shop({ handle: null })]), null);
    assert.equal(myPageFor([]), null);
    assert.equal(myPageFor([shop({ id: "a" }), shop({ id: "b" })]), null);
});
