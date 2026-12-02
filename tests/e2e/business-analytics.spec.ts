import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import { STATE_PATH, BUSINESS_AUTH } from "../global-setup";

test.use({ storageState: BUSINESS_AUTH });

test("views of the business page show up in its analytics", async ({ page, browser }) => {
    const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

    // A signed-out visitor opens the business page (the browser records the view).
    const visitor = await (await browser.newContext()).newPage();
    const recorded = visitor.waitForResponse((response) => response.url().includes("/rpc/record_page_view"));
    await visitor.goto(`/businesses/${state.businessId}`);
    expect((await recorded).ok()).toBe(true);

    // Only members can read the summary.
    const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error } = await anon.rpc("business_analytics", { requested_business_id: state.businessId });
    expect(error).not.toBeNull();

    await page.goto(`/business/${state.businessId}/how-its-going`);
    // The page was redrawn: the summary card called "What Promotello
    // brought you" is the demo's now, and how-its-going counts the
    // same thing as a step on the way in.
    const step = page.locator("div", { has: page.getByText("Saw your page", { exact: true }) }).last();
    await expect(step).toBeVisible();
    // The row is label, bar, number. The number is the last of them,
    // and the visit above has to have landed in it.
    await expect(step.locator("span").last()).not.toHaveText("0");
});
