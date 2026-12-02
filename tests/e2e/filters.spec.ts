import { test, expect } from "@playwright/test";
import { CUSTOMER_AUTH } from "../global-setup";
import { DIRECTORY_ENABLED } from "../../lib/features";

// The filter choices live behind one pill rather than rows of them. Where
// they open from depends on the room there is: up from the bottom on a
// phone, in from the side on a desktop, where the results can stay on screen
// beside them.

const panel = "[data-slot=drawer-popup]";

type Page = import("@playwright/test").Page;

// Which panel the filter opens is decided in the browser, so until the page
// hydrates the trigger is the phone one. Waiting for the drawer's own
// trigger is waiting for that to settle.
async function filterTrigger(page: Page) {
    await expect(page.locator("[data-slot=drawer-trigger]")).toBeVisible();
    return page.getByRole("button", { name: "Filter" });
}

async function openFilter(page: Page) {
    await page.goto("/businesses/bristol");
    await (await filterTrigger(page)).click();
    await expect(page.locator(panel)).toBeVisible();
}

// The panel is position:fixed, so where it sits in the window is the
// question — and boundingBox() measures from the document, scroll included.
function rectOf(page: Page, selector: string) {
    return page.evaluate((css) => {
        const { x, y, width, height } = document.querySelector(css)!.getBoundingClientRect();
        return { x, y, width, height, vw: window.innerWidth, vh: window.innerHeight };
    }, selector);
}

// The panel slides in, so it is off the edge it comes from until the
// animation finishes. Waiting for it to stop moving is what makes the
// measurements below mean anything.
async function settled(page: Page) {
    await expect
        .poll(async () => {
            const first = await rectOf(page, panel);
            await page.waitForTimeout(100);
            const second = await rectOf(page, panel);
            return first.x === second.x && first.y === second.y;
        }, { message: "the drawer should stop moving" })
        .toBe(true);
}

// Somewhere Promotello isn't, so the visitor can't be placed in a live city.
const faraway = {
    "x-vercel-ip-latitude": "57.4778",
    "x-vercel-ip-longitude": "-4.2247",
    "x-vercel-ip-city": "Inverness",
    "x-vercel-ip-country": "GB",
};

test.describe("a visitor we can't place", () => {
    test.use({ extraHTTPHeaders: faraway });

    // With one city live, everything on the page is that city's whether or
    // not we worked out where the visitor is — so the neighbourhoods have to
    // be on offer either way. They weren't: the filter was hiding from
    // anyone outside Bristol while the page said "Bristol's local businesses".
    for (const path of ["/businesses", "/offers"]) {
        test(`still gets the neighbourhoods on ${path}`, async ({ page }) => {
            await page.goto(path);

            const heading = await page.getByRole("heading", { level: 1 }).innerText();
            test.skip(!heading.includes("Bristol"), "more than one city is live");

            await (await filterTrigger(page)).click();
            const drawer = page.locator(panel);

            await expect(drawer.getByText("Area", { exact: true })).toBeVisible();
            await expect(drawer.getByRole("link", { name: "All of Bristol" })).toBeVisible();
            await expect(drawer.getByRole("link", { name: "Clifton" })).toBeVisible();
        });
    }

    test("and choosing one filters in place, without a detour", async ({ page }) => {
        await page.goto("/businesses");
        test.skip(!(await page.getByRole("heading", { level: 1 }).innerText()).includes("Bristol"), "more than one city is live");

        await (await filterTrigger(page)).click();
        await page.locator(panel).getByRole("link", { name: "Clifton" }).click();
        await page.waitForURL(/area=Clifton/);

        // One city means there is no other city it could have meant, so no
        // redirect to /businesses/bristol on the way.
        expect(new URL(page.url()).pathname).toBe("/businesses");
        await expect(page.locator("main article").first()).toBeVisible();
    });
});

// Offers can be browsed by what kind of offer they are, which areas and
// categories can't answer: somebody after a freebie doesn't want to read
// nine percentages to find one.
test.describe("filtering offers by type", () => {
    test.use({ viewport: { width: 1440, height: 900 } });

    test("the types on offer are listed, filter, and survive a category change", async ({ page }) => {
        test.skip(!DIRECTORY_ENABLED, "The directory is switched off (lib/features.ts)");

        await page.goto("/offers");
        await (await filterTrigger(page)).click();

        const drawer = page.locator(panel);
        await expect(drawer.getByText("Type of offer", { exact: true })).toBeVisible();
        await expect(drawer.getByRole("link", { name: "Any type" })).toBeVisible();

        // Only types something is actually under, so no choice leads to an
        // empty page. "Something else" is never one of them.
        await expect(drawer.getByRole("link", { name: /^Something else/ })).toHaveCount(0);

        const freebies = drawer.getByRole("link", { name: /^Freebies/ });
        test.skip(!(await freebies.count()), "no live freebies to filter by");

        await freebies.click();
        await page.waitForURL(/type=freebie/);

        // The pill says what is chosen, and every card is a freebie.
        await expect(page.getByRole("button", { name: "Freebies" })).toBeVisible();
        const headlines = await page.locator("main article [data-slot=offer-headline]").allInnerTexts();
        expect(headlines.length, "something matched").toBeGreaterThan(0);
        for (const headline of headlines) {
            expect(headline, "every card is a freebie").toMatch(/^Free /i);
        }

        // Narrowing by category keeps it: a different question, the same
        // answer to this one.
        await page.getByRole("link", { name: "Food & drink", exact: true }).click();
        await page.waitForURL(/category=food-drink/);
        expect(new URL(page.url()).searchParams.get("type")).toBe("freebie");
        await expect(page.getByRole("button", { name: "Freebies" })).toBeVisible();
    });

    test("a type nobody recognises shows the whole listing", async ({ page }) => {
        test.skip(!DIRECTORY_ENABLED, "The directory is switched off (lib/features.ts)");

        await page.goto("/offers?type=half-price");

        await expect(page.locator("main article").first()).toBeVisible();
        await expect(page.getByText("No offers match")).toHaveCount(0);
    });
});

test.describe("on a desktop", () => {
    test.use({ viewport: { width: 1440, height: 900 } });

    test("the filter opens beside the results, not over them", async ({ page }) => {
        test.skip(!DIRECTORY_ENABLED, "The directory is switched off (lib/features.ts)");

        await openFilter(page);

        await settled(page);
        const box = await rectOf(page, panel);

        // Against the right edge, and full height.
        expect(Math.round(box.x + box.width), "flush with the right edge").toBe(box.vw);
        expect(Math.round(box.height), "full height").toBe(box.vh);
        expect(box.width, "a side panel, not the whole screen").toBeLessThan(box.vw / 2);

        // The results are still there to look at while choosing.
        const card = await rectOf(page, "main article");
        expect(card.x + card.width, "results aren't covered").toBeLessThan(box.x);
    });

    test("it can be closed, and choosing something filters and closes it", async ({ page }) => {
        test.skip(!DIRECTORY_ENABLED, "The directory is switched off (lib/features.ts)");

        await openFilter(page);
        await page.locator(panel).getByRole("button", { name: "Close" }).click();
        await expect(page.locator(panel)).toHaveCount(0);

        await openFilter(page);
        await page.keyboard.press("Escape");
        await expect(page.locator(panel)).toHaveCount(0);

        await openFilter(page);
        await page.locator(panel).getByRole("link", { name: "Clifton" }).click();
        await page.waitForURL(/area=Clifton/);
        await expect(page.locator(panel)).toHaveCount(0);

        // The pill says what's chosen, so the choice is visible once closed.
        await expect(page.getByRole("button", { name: "Clifton" })).toBeVisible();
    });
});

test.describe("on a phone", () => {
    test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

    test("the filter opens in the same panel as the search and the places", async ({ page }) => {
        test.skip(!DIRECTORY_ENABLED, "The directory is switched off (lib/features.ts)");

        await page.goto("/businesses/bristol");
        await page.getByRole("button", { name: "Filter" }).click();

        const dialog = page.getByRole("dialog");
        await expect(dialog).toBeVisible();

        // Near the top, like every other panel on a phone: iOS draws a
        // keyboard over the bottom of the screen rather than pushing
        // anything up, so nothing that matters sits down there.
        const top = await page.evaluate(() => Math.round(document.querySelector("[role=dialog]")!.getBoundingClientRect().y));
        expect(top, "pinned near the top of the screen").toBeLessThan(40);

        await expect(dialog.getByRole("link", { name: "All of Bristol" })).toBeVisible();
        await expect(dialog.getByRole("link", { name: "Clifton" })).toBeVisible();
    });

    test("choosing an area filters the list and closes it", async ({ page }) => {
        test.skip(!DIRECTORY_ENABLED, "The directory is switched off (lib/features.ts)");

        await page.goto("/businesses/bristol");
        await page.getByRole("button", { name: "Filter" }).click();
        await page.getByRole("dialog").getByRole("link", { name: "Clifton" }).click();

        await page.waitForURL(/area=Clifton/);
        await expect(page.getByRole("dialog")).toHaveCount(0);

        // The page behind is kept around hidden after a transition.
        const showing = await page.evaluate(() =>
            [...document.querySelectorAll("main")]
                .filter((m) => getComputedStyle(m).display !== "none")
                .reduce((n, m) => n + m.querySelectorAll("article").length, 0));
        expect(showing, "only Clifton's businesses").toBeLessThan(5);
    });
});

// The compact search pill on a phone. It used to drop a drawer down from the
// top and reserve 60dvh of it for the place suggestions to open into; those
// have their own panel now.
test.describe("searching a listing on a phone", () => {
    test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

    for (const [path, label] of [["/offers", "Search offers"], ["/businesses", "Search businesses"]] as const) {
        test(`${path} opens its fields in a panel clear of the keyboard`, async ({ page }) => {
            test.skip(!DIRECTORY_ENABLED, "The directory is switched off (lib/features.ts)");

            await page.goto(path);
            await page.getByRole("button", { name: new RegExp(label) }).first().click();

            const dialog = page.getByRole("dialog");
            await expect(dialog).toBeVisible();

            // iOS draws the keyboard over the bottom of the screen rather
            // than pushing anything up, and typing is the whole point here.
            const top = await page.evaluate(() => Math.round(document.querySelector("[role=dialog]")!.getBoundingClientRect().y));
            expect(top, "pinned near the top of the screen").toBeLessThan(40);

            await expect(dialog.getByRole("textbox", { name: /Search/ }).or(dialog.locator("input[name=search]")).first()).toBeFocused();
            await expect(dialog.getByRole("button", { name: "Location" })).toBeVisible();
        });
    }

    test("it closes every time, not just the first", async ({ page }) => {
        test.skip(!DIRECTORY_ENABLED, "The directory is switched off (lib/features.ts)");

        await page.goto("/businesses");

        // The first choice moves between pages; every one after that only
        // changes the query. Watching the path alone left the panel sitting
        // open over a page that had already changed underneath it.
        // The pill keeps its label across area choices; only a text search
        // renames it.
        for (const area of ["Clifton", "Harbourside", "Southville"]) {
            await page.getByRole("button", { name: /Search businesses/ }).first().click();
            await expect(page.getByRole("button", { name: "Location", exact: true })).toBeVisible();

            await page.getByRole("button", { name: "Location", exact: true }).click();
            await expect(page.getByRole("option", { name: new RegExp(area) }).first()).toBeVisible();
            await page.getByRole("option", { name: new RegExp(area) }).first().click();

            await page.waitForURL(new RegExp(`area=${area}`));
            await expect(page.getByRole("dialog"), `after choosing ${area}`).toHaveCount(0);
        }
    });

    test("the places open over it, and picking one filters the list", async ({ page }) => {
        test.skip(!DIRECTORY_ENABLED, "The directory is switched off (lib/features.ts)");

        await page.goto("/businesses");
        await page.getByRole("button", { name: /Search businesses/ }).first().click();
        await page.getByRole("button", { name: "Location" }).click();

        // A panel on top of a panel: the one in front is the places.
        await expect(page.getByRole("option", { name: /Clifton/ })).toBeVisible();
        await page.getByRole("option", { name: /Clifton/ }).click();

        await page.waitForURL(/area=Clifton/);
        // The page behind is kept around hidden after a transition, so only
        // count what is actually on screen.
        const showing = await page.evaluate(() =>
            [...document.querySelectorAll("main")]
                .filter((m) => getComputedStyle(m).display !== "none")
                .reduce((n, m) => n + m.querySelectorAll("article").length, 0));
        expect(showing, "only Clifton's businesses").toBeLessThan(5);
    });
});

// The vouchers in the customer's wallet filter from the same panel. They
// used to be a row of pills, which sat directly under the customer area's
// own row of pills on a phone.
test.describe("the vouchers page on a phone", () => {
    test.use({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        storageState: CUSTOMER_AUTH,
    });

    test("filters from the chips, and says what is showing", async ({ page }) => {
        await page.goto("/dashboard/offers");

        // Mockup 77 draws the filters as a row of chips rather than a
        // button that opens a panel: on a phone the three of them fit,
        // and a panel was a tap in the way of a one-tap choice. They
        // are links, so "which one am I on" is aria-current rather
        // than a pressed button that a screen reader reads as a
        // toggle.
        const ready = page.getByRole("link", { name: /^Ready/ });
        await expect(ready).toHaveAttribute("aria-current", "page");

        await page.getByRole("link", { name: /^Used/ }).click();
        await page.waitForURL("**/dashboard/offers/used");

        await expect(page.getByRole("link", { name: /^Used/ })).toHaveAttribute(
            "aria-current",
            "page",
        );
        await expect(ready).not.toHaveAttribute("aria-current", "page");

        // And back to the ones they can still use.
        await ready.click();
        await page.waitForURL("**/dashboard/offers");
        await expect(ready).toHaveAttribute("aria-current", "page");
    });
});
