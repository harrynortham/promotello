import { test, expect } from "@playwright/test";

import { CUSTOMER_AUTH } from "../global-setup";

// The one line on the home page addressed to a customer (mockup 210).
//
// The home page sells Promotello to a business. A customer who has
// grabbed an offer or started a stamp card lands there too, and this
// sends them to /me. Three things decide whether it is drawn, and each
// has gone wrong in something like it before: the page, the session,
// and the moment before we know which.

const WORDS = "Grabbed an offer or collecting stamps?";

test("signed out, the home page carries it, and it leads to /me", async ({ page }) => {
    await page.goto("/");

    const strip = page.getByText(WORDS);

    await expect(strip).toBeVisible({ timeout: 20_000 });

    const link = page.getByRole("link", { name: "Find yours →" });

    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", "/me");

    // 44px of tap area, whatever the words around it do.
    const box = await link.boundingBox();

    expect(box!.height, "the link is at least 44px tall").toBeGreaterThanOrEqual(44);

    await link.click();
    await expect(page).toHaveURL(/\/me$/);
});

test("signed in, it is not there at all", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();

    await page.goto("/");

    // The header's own signed-in link is how we know the session has
    // been read. The strip is drawn on the same answer, so by the time
    // this is on screen the strip would be too. (The avatar beside it
    // is named by its initials alone, which two accounts could share.)
    await expect(page.getByRole("link", { name: "My stamp cards and offers" })).toBeVisible({
        timeout: 20_000,
    });
    await expect(page.getByText(WORDS)).toHaveCount(0);

    await page.close();
});

test("it is the home page only", async ({ page }) => {
    await page.goto("/pricing");

    // Something the page itself draws, so this waits for the page rather
    // than for a missing thing.
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(WORDS)).toHaveCount(0);
});
