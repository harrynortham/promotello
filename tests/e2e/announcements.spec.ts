import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

import { CUSTOMER_AUTH, STATE_PATH } from "../global-setup";

// The customer area carries at most one suggestion at a time. The first is
// the birthday nudge, which exists because the field is in account
// settings where nobody goes, and nothing said why it was worth filling in.
//
// Skipped, not deleted. The bar was taken off the dashboard on
// 10 December 2026 -- it was the first thing a new customer met,
// above a greeting that had not said hello yet -- and it is going
// somewhere better. The machinery is untouched, so these come back
// with one goto when it has a home. Deleting them would mean writing
// them again from memory.
test.describe.configure({ mode: "serial" });
test.skip(true, "The suggestion bar has no home until it is placed again.");

const state = () => JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

// Whatever an earlier run left: no birthday, nothing dismissed.
async function startFresh(userId: string) {
    await admin().from("customer_birthdays").delete().eq("user_id", userId);
    await admin().auth.admin.updateUserById(userId, { user_metadata: { dismissed_announcements: [] } });
}

test("the nudge asks for a birthday, saves it, and then goes away", async ({ browser }) => {
    const { customerUserId } = state();
    await startFresh(customerUserId);

    const page = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();
    await page.goto("/dashboard");

    const bar = page.getByRole("complementary", { name: "Suggestion" });
    await expect(bar).toContainText("Get a birthday treat");

    await bar.getByRole("button", { name: "Add your birthday" }).click();

    // A day the month doesn't have is caught before it can be saved.
    await page.selectOption("#announcement-birth-day", "30");
    await page.selectOption("#announcement-birth-month", "2");
    await expect(page.getByText("That date doesn't exist.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();

    await page.selectOption("#announcement-birth-month", "7");
    await page.getByRole("button", { name: "Save" }).click();

    await expect(bar).toHaveCount(0);

    // The day and the month, and no year: a treat doesn't need an age.
    await expect
        .poll(async () => {
            const { data } = await admin()
                .from("customer_birthdays")
                .select("birth_month, birth_day")
                .eq("user_id", customerUserId)
                .maybeSingle();
            return data;
        })
        .toEqual({ birth_month: 7, birth_day: 30 });

    await page.reload();
    await expect(bar).toHaveCount(0);
});

test("saying not now is remembered on the next visit", async ({ browser }) => {
    const { customerUserId } = state();
    await startFresh(customerUserId);

    const page = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();
    await page.goto("/dashboard");

    const bar = page.getByRole("complementary", { name: "Suggestion" });
    await expect(bar).toBeVisible();

    await bar.getByRole("button", { name: "Dismiss this suggestion" }).click();
    await expect(bar).toHaveCount(0);

    // The bar hides at once and saves behind it, so wait for the save
    // before asking what another browser would see.
    await expect
        .poll(async () => {
            const { data } = await admin().auth.admin.getUserById(customerUserId);
            return data.user?.user_metadata?.dismissed_announcements ?? [];
        })
        .toContain("add-birthday");

    // Kept on the account rather than the device, so a different browser
    // doesn't start asking again.
    const elsewhere = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();
    await elsewhere.goto("/dashboard");
    await expect(
        elsewhere.getByRole("heading", { name: /^(Morning|Afternoon|Evening)/ }),
    ).toBeVisible();
    await expect(elsewhere.getByRole("complementary", { name: "Suggestion" })).toHaveCount(0);

    await startFresh(customerUserId);
});

// Stacked on a phone, the close used to sit in the bottom row beside
// "Add your birthday", where it reads as a second thing to press.
test("on a phone the close is in the corner, not beside the button", async ({ browser }) => {
    const { customerUserId } = state();
    await startFresh(customerUserId);

    const page = await (
        await browser.newContext({ storageState: CUSTOMER_AUTH, viewport: { width: 390, height: 844 } })
    ).newPage();
    await page.goto("/dashboard");

    const bar = page.getByRole("complementary", { name: "Suggestion" });
    await expect(bar).toBeVisible({ timeout: 20_000 });

    const barBox = (await bar.boundingBox())!;
    const close = (await bar.getByRole("button", { name: "Dismiss this suggestion" }).boundingBox())!;
    const action = (await bar.getByRole("button", { name: "Add your birthday" }).boundingBox())!;

    // Tucked into the top right.
    expect(barBox.x + barBox.width - (close.x + close.width), "from the right").toBeLessThanOrEqual(16);
    expect(close.y - barBox.y, "from the top").toBeLessThanOrEqual(16);

    // And nowhere near the button at the bottom.
    expect(close.y + close.height, "above the button entirely").toBeLessThan(action.y);

    // Still big enough to hit.
    expect(Math.min(close.width, close.height)).toBeGreaterThanOrEqual(40);

    await page.close();
});

// It belongs to the dashboard, not to the customer area. The vouchers
// page and a stamp card are places somebody is in the middle of
// something, and a nudge about their birthday is the wrong thing to
// meet there.
test("the suggestion is on the dashboard and nowhere else", async ({ browser }) => {
    const { customerUserId } = state();
    await startFresh(customerUserId);

    const page = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();
    const bar = page.getByRole("complementary", { name: "Suggestion" });

    await page.goto("/dashboard");
    await expect(bar).toContainText("Get a birthday treat", { timeout: 20_000 });

    for (const path of ["/dashboard/offers", "/dashboard/stamp-cards", "/account"]) {
        await page.goto(path);
        await expect(page.locator("h1").first()).toBeVisible({ timeout: 20_000 });
        await expect(bar, `no suggestion on ${path}`).toHaveCount(0);
    }
});

// The shell the suggestion sits in is wider than any of the pages
// inside it, so a bar filling the shell hung over both edges of the
// page it was talking about.
// Rewritten for 227 and 228 on 10 December 2026, while still
// skipped: when the bar is placed again it will be placed on that
// page, and a test describing the two-column home 75 and 81 drew
// would have to be worked out from scratch first.
test("the suggestion is the width of the page under it, and the page is evenly spaced", async ({ browser }) => {
    const { customerUserId } = state();
    await startFresh(customerUserId);

    const page = await (await browser.newContext({ storageState: CUSTOMER_AUTH })).newPage();
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/dashboard");

    const bar = page.getByRole("complementary", { name: "Suggestion" });
    await expect(bar).toContainText("Get a birthday treat");

    // The greeting, because it is the full width of the content. The
    // sections under it are grids three cards across inside the same
    // 1120px column (227, 228), so none of them draws the page's own
    // edge.
    const vouchers = page.getByRole("heading", { level: 1 });
    const [barBox, sectionBox] = await Promise.all([
        bar.boundingBox(),
        vouchers.boundingBox(),
    ]);

    expect(Math.abs((barBox?.x ?? 0) - (sectionBox?.x ?? 1)), "same left edge").toBeLessThan(1);
    expect(
        Math.abs((barBox?.width ?? 0) - (sectionBox?.width ?? 1)),
        "same width",
    ).toBeLessThan(1);

    // And one gap all the way down, rather than three sizes of air
    // between blocks that are all doing the same job.
    const gaps = await page.evaluate(() => {
        // Everything the home page stacks, the suggestion bar among
        // them: one flex column with one gap (227, 228). The sections
        // inside it -- Ready to use, Stamp cards on the go, From
        // places you follow -- each hold their own grid, and a
        // section with nothing in it is not drawn at all, so the
        // number of blocks is what this customer holds.
        const column = document.querySelector("main h1")?.closest("div.flex.flex-col");
        const blocks = column?.parentElement
            ? [...(column.parentElement as Element).children]
            : [];

        return blocks
            .map((el) => el.getBoundingClientRect())
            .slice(1)
            .map((box, index) => ({
                between: `${index} \u2192 ${index + 1}`,
                gap: Math.round(box.top - blocks[index].getBoundingClientRect().bottom),
            }));
    });

    expect(gaps.length, "the dashboard has its blocks").toBeGreaterThan(1);
    expect(gaps.filter((gap) => gap.gap !== 18), JSON.stringify(gaps)).toEqual([]);
});
