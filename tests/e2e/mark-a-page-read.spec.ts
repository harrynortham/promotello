import { test, expect } from "@playwright/test";
import fs from "fs";
import { createClient } from "@supabase/supabase-js";

import { BUSINESS_AUTH, STATE_PATH } from "../global-setup";

// "Mark as read" wrote straight to businesses, where
// businesses_update_admins is membership-only. A platform admin is not
// a member of a place they do not own, so the update matched no rows
// -- and neither Postgres nor PostgREST calls that an error, so the
// action reported success and the page stayed on the list.
//
// It goes through mark_business_checked() now (20270506090000). This
// is here because the failure was silent: nothing threw, nothing
// logged, and the only way to see it was to look at the row after.

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

test("an admin can mark a page read, and the row says so", async ({ browser }) => {
    const { businessUserId, businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    await admin().from("platform_admins").insert({ user_id: businessUserId });

    // A page waiting to be read.
    await admin()
        .from("businesses")
        .update({
            checked_at: null,
            review_requested_at: new Date(Date.now() - 86_400_000).toISOString(),
        })
        .eq("id", businessId);

    try {
        const page = await (await browser.newContext({ storageState: BUSINESS_AUTH })).newPage();

        await page.goto("/admin/review");
        await expect(page.getByRole("heading", { name: "To read", level: 1 })).toBeVisible();

        await page.getByRole("button", { name: "Mark as read" }).first().click();
        await page.waitForTimeout(1500);

        // The row, not the screen: the screen said yes before.
        const { data } = await admin()
            .from("businesses")
            .select("checked_at, checked_by")
            .eq("id", businessId)
            .single();

        expect(data?.checked_at, "checked_at was not set").not.toBeNull();
        expect(data?.checked_by, "checked_by was not set").not.toBeNull();
    } finally {
        await admin().from("platform_admins").delete().eq("user_id", businessUserId);
    }
});

test("somebody who is not an admin cannot call it", async () => {
    const anon = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const { error } = await anon.rpc("mark_business_checked", {
        requested_business_id: businessId,
    });

    expect(error, "a stranger was allowed to mark a page read").not.toBeNull();
});
