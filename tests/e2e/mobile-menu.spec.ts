import { test, expect } from "@playwright/test";
import { BUSINESS_AUTH, CUSTOMER_AUTH } from "../global-setup";

test.use({ viewport: { width: 390, height: 844 } });

// The marketing menu is the whole screen in ink now
// (docs/restyle/mockups/117 and 122), not the sheet the signed-in
// areas still use. It opens from a pill marked Menu, and it is a
// dialog: focus goes in, Escape and the close button come out, the
// page behind does not scroll, and following a link shuts it.
test("on a phone, the marketing menu fills the screen and closes after choosing a page", async ({
    page,
}) => {
    await page.goto("/");

    // The inline navigation is hidden on small screens.
    await expect(page.getByRole("navigation", { name: "Primary navigation" })).toBeHidden();

    const pill = page.getByRole("button", { name: "Menu", exact: true });
    await expect(pill).toHaveAttribute("aria-expanded", "false");
    await pill.click();

    const menu = page.getByRole("dialog", { name: "Menu" });
    await expect(menu).toBeVisible();
    await expect(pill).toHaveAttribute("aria-expanded", "true");

    // The whole screen, not a panel down one side.
    const box = await menu.boundingBox();
    expect(box!.width, "as wide as the phone").toBeGreaterThan(380);
    expect(box!.x, "starting at the left edge").toBeLessThan(2);

    // The page behind it does not move while it is open.
    expect(
        await page.evaluate(() => getComputedStyle(document.body).overflow),
        "the page behind is held still",
    ).toBe("hidden");

    // "Offers" and "Explore" are the directory's, which is switched off
    // (lib/features.ts). Three links are always there, and the one you
    // are reading carries a dot.
    await menu.getByRole("link", { name: "How it works", exact: true }).click();
    await page.waitForURL("**/how-it-works");
    await expect(page.getByRole("dialog", { name: "Menu" })).toHaveCount(0);

    // And the page behind is free again.
    expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe("hidden");
});

test("Escape closes the menu and puts the focus back on the pill", async ({ page }) => {
    await page.goto("/");

    const pill = page.getByRole("button", { name: "Menu", exact: true });
    await pill.click();
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Menu" })).toHaveCount(0);
    await expect(pill).toBeFocused();
});

test("the page you are on is marked, and the small links are real pages", async ({ page }) => {
    await page.goto("/pricing");
    await page.getByRole("button", { name: "Menu", exact: true }).click();

    const menu = page.getByRole("dialog", { name: "Menu" });
    await expect(menu.getByRole("link", { name: /^Pricing/ })).toHaveAttribute(
        "aria-current",
        "page",
    );

    // Demo, FAQ, Help and Contact, each of which exists: a menu that
    // offers a page we do not have is worse than a shorter one.
    for (const [label, href] of [
        ["See a demo page", "/demo"],
        ["FAQ", "/faq"],
        ["Help", "/help"],
        ["Contact", "/contact"],
    ] as const) {
        const link = menu.getByRole("link", { name: label, exact: true });
        await expect(link, label).toHaveAttribute("href", href);
        expect((await page.request.get(href)).status(), href).toBe(200);
    }
});

// Signed out, the bottom of the menu is what the site is asking for,
// in the words the home page hero uses (docs/VOICE.md).
test("signed out, the menu ends with the sticker, the main button and a way back in", async ({
    page,
}) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Menu", exact: true }).click();

    const menu = page.getByRole("dialog", { name: "Menu" });

    await expect(menu.getByText("Free to start")).toBeVisible();
    await expect(menu.getByRole("link", { name: "Claim your free page" })).toHaveAttribute(
        "href",
        "/business/register",
    );
    await expect(menu.getByRole("link", { name: "Sign in" })).toBeVisible();

    // Nothing of the signed-in version leaks in.
    await expect(menu.getByRole("button", { name: "Sign out" })).toHaveCount(0);
    await expect(menu.getByRole("link", { name: "View my page" })).toHaveCount(0);
});

test("signed in, the menu ends with who you are and a way to your place", async ({ page, browser }) => {
    await page.goto("/pricing");
    await page.getByRole("button", { name: "Menu", exact: true }).click();

    // Scoped to the menu: the page behind it says the same thing in
    // three other places, which is the one-wording rule working.
    const signedOut = page.getByRole("dialog", { name: "Menu" });
    await expect(signedOut.getByRole("button", { name: "Sign out" })).toHaveCount(0);
    await expect(signedOut.getByRole("link", { name: "Claim your free page" })).toBeVisible();

    const owner = await (
        await browser.newContext({ storageState: BUSINESS_AUTH, viewport: { width: 390, height: 844 } })
    ).newPage();

    await owner.goto("/pricing");
    // Not /menu/i: signed in, that also matches "Open account menu for …".
    await owner.getByRole("button", { name: "Menu", exact: true }).click();

    // The card at the bottom: who they are, and a way out
    // (docs/restyle/mockups/122). No sticker -- they have started.
    const menu = owner.getByRole("dialog", { name: "Menu" });
    await expect(menu.getByRole("button", { name: "Sign out" })).toBeVisible();
    await expect(menu.getByText("Free to start")).toHaveCount(0);

    const dashboard = menu.getByRole("link", { name: /dashboard|Finish setting up/ });
    await expect(dashboard).toBeVisible();

    await dashboard.click();
    // One business goes straight to it, several to the chooser; either way
    // it leaves the sales pages behind.
    await owner.waitForURL((url) => !url.pathname.startsWith("/pricing"), { timeout: 20_000 });
    await expect(owner.getByRole("dialog")).toBeHidden();

    // A customer reading the same page has no dashboard behind that line,
    // so it isn't offered — they would land on "let's set up your
    // business", which is not what "yours" promised.
    const customer = await (
        await browser.newContext({ storageState: CUSTOMER_AUTH, viewport: { width: 390, height: 844 } })
    ).newPage();

    await customer.goto("/pricing");
    await customer.getByRole("button", { name: "Menu", exact: true }).click();
    // Given a moment, in case the check is still in flight.
    await customer.waitForTimeout(1_500);

    // Their own area, not a business dashboard they have not got -- and
    // beside it the offer, which names the condition rather than
    // telling them to claim a page for a shop they may not run
    // (docs/VOICE.md).
    const theirs = customer.getByRole("dialog", { name: "Menu" });
    await expect(theirs.getByRole("link", { name: "My stamp cards and offers" })).toBeVisible();
    await expect(theirs.getByRole("link", { name: "View my page" })).toHaveCount(0);

    await owner.close();
});

test("on a phone, the customer area carries a row of pills for its pages", async ({ browser }) => {
    const page = await (
        await browser.newContext({ storageState: CUSTOMER_AUTH, viewport: { width: 390, height: 844 } })
    ).newPage();

    await page.goto("/dashboard");
    const pills = page.getByRole("navigation", { name: "Your account pages" });
    await expect(pills.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");

    await pills.getByRole("link", { name: "My vouchers" }).click();
    await page.waitForURL("**/dashboard/redemptions");

    // Only the page you're on, even though everything is under /dashboard.
    await expect(pills.locator('[aria-current="page"]')).toHaveCount(1);
    await expect(pills.getByRole("link", { name: "My vouchers" })).toHaveAttribute("aria-current", "page");

    // Off the right of a narrow screen, so it is scrolled into view.
    const box = (await pills.getByRole("link", { name: "My vouchers" }).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
});

test("on a desktop the row is left to the account menu", async ({ browser }) => {
    const page = await (
        await browser.newContext({ storageState: CUSTOMER_AUTH, viewport: { width: 1280, height: 900 } })
    ).newPage();

    await page.goto("/dashboard");
    await expect(page.getByRole("navigation", { name: "Your account pages" })).toBeHidden();
});

// The navigation is centred in the header and the account button sits at
// the right, so the two can run into each other at the widths in between —
// they did, between the menu button disappearing and the window being wide
// enough for a name and an email beside four links.
test("the navigation and the account button never run into each other", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();

    for (const width of [700, 768, 820, 900, 1000, 1024, 1100, 1280, 1536]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto("/dashboard");

        const edges = await page.evaluate(() => {
            const onScreen = (el: Element | null) => {
                if (!el) return null;
                const box = el.getBoundingClientRect();
                return getComputedStyle(el).display === "none" || box.width === 0
                    ? null
                    : { left: box.left, right: box.right };
            };

            return {
                nav: onScreen(document.querySelector('nav[aria-label="Primary navigation"]')),
                account: onScreen(document.querySelector('[aria-label^="Open account menu"]')),
            };
        });

        if (edges.nav && edges.account) {
            expect(edges.nav.right, `at ${width}px`).toBeLessThanOrEqual(edges.account.left);
        }
    }
});

// The close is the twin of the button that opened the menu: same size,
// and on the same line as the logo rather than floating above it.
test("the menu's close button lines up with the logo", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Menu", exact: true }).click();

    const menu = page.getByRole("dialog", { name: "Menu" });
    const logo = await menu.locator("img").boundingBox();
    const close = await menu.getByRole("button", { name: "Close menu" }).boundingBox();

    expect(close, "the close is in the menu, not floating over it").toBeTruthy();
    expect(
        Math.abs(close!.y + close!.height / 2 - (logo!.y + logo!.height / 2)),
        "on the logo's line",
    ).toBeLessThanOrEqual(2);
    expect(close!.height, "big enough to hit").toBeGreaterThanOrEqual(44);

    await page.getByRole("button", { name: "Close menu" }).click();
    await expect(page.getByRole("dialog", { name: "Menu" })).toHaveCount(0);
});

// One header serves the whole public site now -- the home page and every
// marketing page under it -- so there is no separate business one, and
// no /business page for it to sit on. Three links, as the mockups draw
// it: Demo and Blog are a click away in the footer.
test("the marketing links are words, with an arrow each in the menu", async ({ page }) => {
    const labels = ["How it works", "Features", "Pricing"];

    // The row across the top is words with an underline under the one
    // you are on -- an icon beside each would be three pictures nobody
    // reads (docs/restyle/mockups/04).
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    const header = page.locator("header").filter({ has: page.getByRole("link", { name: "Pricing" }) }).first();

    for (const label of labels) {
        await expect(header.getByRole("link", { name: label }).locator("svg"), label).toHaveCount(0);
    }

    // In the menu they are the size of a headline, each with an arrow
    // saying it goes somewhere (mockup 117). Not the old icon set.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByRole("button", { name: "Menu", exact: true }).click();

    const menu = page.getByRole("dialog", { name: "Menu" });
    await expect(menu).toBeVisible();

    for (const label of labels) {
        const link = menu.getByRole("link", { name: new RegExp(`^${label}`) });
        await expect(link.locator("svg"), label).toHaveCount(1);
        await expect(link, label).toHaveCSS("min-height", "72px");
    }
});
