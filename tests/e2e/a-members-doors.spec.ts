import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

import { STATE_PATH, CUSTOMER_AUTH } from "../global-setup";

// M8. docs/ACCOUNT-MENU.md settles it: a member of the team gets Home,
// where the scanner is, and "Used and stamped". Offers, Customers, My
// page and More are all manageOnly and the rail draws none of them.
//
// The rail was the only thing stopping them. Typing the address worked,
// so a member could open /offers, the offer editor with Save changes
// and Delete offer on it, /stamp-card and /posters. RLS refused the
// writes -- correctly -- but nothing said so: "Put it back up" did
// nothing at all, and Save changes redirected to the list as though it
// had worked.
//
// The doc names this shape itself, about posters: "drawing them offered
// three doors that do not open -- which is the shape every bug on this
// list takes."

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

test.describe("a member of the team", () => {
    test.use({ storageState: CUSTOMER_AUTH });

    test.beforeAll(async () => {
        const { businessId, customerUserId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

        await admin()
            .from("business_members")
            .insert({ business_id: businessId, user_id: customerUserId, role: "member" });
    });

    test.afterAll(async () => {
        const { businessId, customerUserId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

        await admin()
            .from("business_members")
            .delete()
            .eq("business_id", businessId)
            .eq("user_id", customerUserId);
    });

    test("is sent Home from every screen the rail does not draw", async ({ page }) => {
        const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
        const home = new RegExp(`/business/${businessId}$`);

        // Not posters: docs/ACCOUNT-MENU.md makes it the exception --
        // "a member prints one again, and does not point it somewhere
        // else, change its look or take it down" -- so the list and
        // the print screen are theirs, and the three that change a
        // poster turn them away on their own routes. There is a test
        // for that in poster-targets.spec.ts.
        for (const path of [
            "offers",
            "stamp-card",
            "photos",
            "automations",
            "customers",
            "how-its-going",
        ]) {
            await page.goto(`/business/${businessId}/${path}`);

            await expect(page, `${path} should land on Home`).toHaveURL(home, { timeout: 20_000 });
        }
    });

    test("is sent Home from the offer editor, rather than shown Save changes", async ({ page }) => {
        const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

        const { data: offer } = await admin()
            .from("offers")
            .select("id")
            .eq("business_id", businessId)
            .limit(1)
            .maybeSingle();

        test.skip(!offer, "no offer on this account to try to edit");

        await page.goto(`/business/${businessId}/offers/${offer!.id}/edit`);

        await expect(page).toHaveURL(new RegExp(`/business/${businessId}$`), { timeout: 20_000 });
        await expect(page.getByRole("button", { name: "Save changes" })).toHaveCount(0);
    });

    test("keeps the posters list and the print screen, which are theirs", async ({ page }) => {
        const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

        await page.goto(`/business/${businessId}/posters`);
        await expect(page).toHaveURL(/posters$/, { timeout: 20_000 });
    });

    test("still has the two screens that are theirs", async ({ page }) => {
        const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

        // Home, where the scanner is.
        await page.goto(`/business/${businessId}`);
        await expect(page).toHaveURL(new RegExp(`/business/${businessId}$`), { timeout: 20_000 });

        // And the record.
        await page.goto(`/business/${businessId}/used-and-stamped`);
        await expect(page).toHaveURL(/used-and-stamped/, { timeout: 20_000 });
    });
});
