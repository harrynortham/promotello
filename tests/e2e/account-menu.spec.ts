import { test, expect } from "@playwright/test";
import { CUSTOMER_AUTH, BUSINESS_AUTH } from "../global-setup";

// One avatar menu for the whole site now (mockup 211), so what is in
// it has to be decided by who is signed in. These are the two ends of
// that: somebody who signed up to grab an offer, and somebody who runs
// places. Both are read on the marketing home page, which is where the
// two menus used to differ most.
//
// docs/ACCOUNT-MENU.md is the five situations; tests/unit/account-menu
// holds all five. This is the pair that needs a real session.

const open = async (page: import("@playwright/test").Page) => {
    await page.goto("/");
    await page.getByRole("button", { name: /^Your account/ }).click();
    return page.getByRole("menu");
};

test("a customer's account menu has no business in it", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();
    const menu = await open(page);

    // Their own things, which a signed-in customer on the marketing
    // pages had no row to at all before 211.
    await expect(menu.getByRole("menuitem", { name: "Home", exact: true })).toBeVisible();
    await expect(menu.getByRole("menuitem", { name: "Offers", exact: true })).toBeVisible();

    // Given a moment to arrive, in case the places are still in flight.
    await page.waitForTimeout(1_500);

    for (const row of ["Business dashboard", "View my page", "All my places", "Scan a customer"]) {
        await expect(menu.getByRole("menuitem", { name: row, exact: true })).toHaveCount(0);
    }
    await expect(menu.getByText("As a customer")).toHaveCount(0);
});

// With one place the menu names it and offers its dashboard; with
// several it lists them and points at the chooser
// (docs/ACCOUNT-MENU.md). The E2E account runs several.
test("somebody who runs places gets them, and their own things under them", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();
    const menu = await open(page);

    await expect(
        menu.getByRole("menuitem", { name: /^(Business dashboard|All my places)/ }),
    ).toBeVisible({ timeout: 10_000 });

    // Their own things are still there, under a label that says whose
    // they are.
    await expect(menu.getByText("As a customer")).toBeVisible();
    await expect(menu.getByRole("menuitem", { name: "Stamp cards", exact: true })).toBeVisible();

    // And nothing sells them a page they already have.
    await expect(menu.getByRole("menuitem", { name: /Claim your free page/ })).toHaveCount(0);
});
