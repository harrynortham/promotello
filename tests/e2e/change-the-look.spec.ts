import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import { STATE_PATH, BUSINESS_AUTH, CUSTOMER_AUTH } from "../global-setup";

test.use({ storageState: BUSINESS_AUTH });

// Changing a poster's look (mockup 101, reached from the list) makes
// one promise on the screen: the code and the link never change, so
// the sheet already on the wall still works. That promise is the
// thing worth testing -- a restyle that quietly reissued the code
// would turn every printed poster into a dead end, and nobody would
// find out until somebody scanned one.

const admin = () =>
    createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );

async function aPoster(businessId: string, label: string) {
    const { data, error } = await admin()
        .from("qr_codes")
        .insert({
            business_id: businessId,
            label,
            poster_layout: "classic",
            poster_colour: "lime",
            poster_size: "a4",
            poster_headline: "The old headline",
        })
        .select("id, code")
        .single();

    if (error) throw new Error(`could not make a poster: ${error.message}`);

    return data as { id: string; code: string };
}

test("a new look keeps the code, the link and the scans", async ({ page, request }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const poster = await aPoster(businessId, "E2E Look Before");

    try {
        // Where a scan lands before anything is changed.
        const before = await request.get(`/q/${poster.code}`, { maxRedirects: 0 });
        expect(before.status()).toBe(307);
        const landedBefore = before.headers()["location"];

        // One scan on the record, so the count can be checked after.
        const { count: scansBefore } = await admin()
            .from("qr_scans")
            .select("id", { count: "exact", head: true })
            .eq("qr_code_id", poster.id);

        await page.goto(`/business/${businessId}/posters/${poster.id}/look`);
        await expect(page.getByRole("heading", { name: "Change the look" })).toBeVisible({
            timeout: 20_000,
        });

        // What it was made with is what the form opens on.
        await expect(page.locator("#n-name")).toHaveValue("E2E Look Before");
        await expect(page.locator("#n-headline")).toHaveValue("The old headline");

        await page.locator("#n-name").fill("E2E Look After");
        await page.locator("#n-headline").fill("The new headline");
        await page.getByRole("button", { name: "Coral", exact: true }).click();
        await page.getByRole("button", { name: "Minimal", exact: true }).click();
        await page.getByRole("button", { name: "A5", exact: true }).click();

        await page.getByRole("button", { name: "Save the look" }).click();
        await page.waitForURL(/\/posters\?restyled=/, { timeout: 25_000 });

        // And it says so, rather than dropping them back on a list
        // that looks the same as when they left it.
        await expect(page.getByText("The new look is saved")).toBeVisible();

        const { data: after } = await admin()
            .from("qr_codes")
            .select("code, label, poster_headline, poster_colour, poster_layout, poster_size")
            .eq("id", poster.id)
            .single();

        expect(after!.label, "the name is the new one").toBe("E2E Look After");
        expect(after!.poster_headline).toBe("The new headline");
        expect(after!.poster_colour).toBe("coral");
        expect(after!.poster_layout).toBe("minimal");
        expect(after!.poster_size).toBe("a5");

        // The promise the screen makes.
        expect(after!.code, "the code on the paper is untouched").toBe(poster.code);

        const now = await request.get(`/q/${poster.code}`, { maxRedirects: 0 });
        expect(now.status(), "the printed sheet still scans").toBe(307);
        expect(now.headers()["location"], "and lands in the same place").toBe(landedBefore);

        const { count: scansAfter } = await admin()
            .from("qr_scans")
            .select("id", { count: "exact", head: true })
            .eq("qr_code_id", poster.id);

        // scansBefore was counted after the first scan, so the one
        // scan since the restyle is the whole difference -- and the
        // earlier one is still in the total.
        expect(
            (scansAfter ?? 0) - (scansBefore ?? 0),
            "the scan after the restyle is counted",
        ).toBe(1);
        expect((scansAfter ?? 0), "and the one from before it is still there").toBeGreaterThanOrEqual(2);
    } finally {
        await admin().from("qr_codes").delete().eq("id", poster.id);
    }
});

test("a name that is too short is refused, and nothing is saved", async ({ page }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const poster = await aPoster(businessId, "E2E Look Guard");

    try {
        await page.goto(`/business/${businessId}/posters/${poster.id}/look`);
        await expect(page.locator("#n-name")).toBeVisible({ timeout: 20_000 });

        // The button will not send a name the database would refuse,
        // which is the first of the two guards.
        await page.locator("#n-name").fill("x");
        await expect(page.getByRole("button", { name: "Save the look" })).toBeDisabled();

        const { data } = await admin()
            .from("qr_codes")
            .select("label")
            .eq("id", poster.id)
            .single();

        expect(data!.label, "nothing reached the row").toBe("E2E Look Guard");
    } finally {
        await admin().from("qr_codes").delete().eq("id", poster.id);
    }
});

// Somebody on the team may look at a poster and print it; changing
// one is the owner's, as it is everywhere else in the dashboard
// (docs/ACCOUNT-MENU.md). The page turns them away rather than
// showing a form that would fail at the database.
test("somebody on the team cannot change the look", async ({ browser }) => {
    const { businessId, customerUserId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const poster = await aPoster(businessId, "E2E Look Role");

    const { error: joined } = await admin()
        .from("business_members")
        .insert({ business_id: businessId, user_id: customerUserId, role: "member" });

    try {
        const page = await (
            await browser.newContext({ storageState: CUSTOMER_AUTH })
        ).newPage();

        await page.goto(`/business/${businessId}/posters/${poster.id}/look`);

        // Back to the list, with no form to fill in.
        await page.waitForURL(`**/business/${businessId}/posters`, { timeout: 20_000 });
        await expect(page.locator("#n-name")).toHaveCount(0);

        const { data } = await admin()
            .from("qr_codes")
            .select("label")
            .eq("id", poster.id)
            .single();

        expect(data!.label, "and the poster is as it was").toBe("E2E Look Role");
    } finally {
        await admin().from("qr_codes").delete().eq("id", poster.id);
        if (!joined) {
            await admin()
                .from("business_members")
                .delete()
                .eq("business_id", businessId)
                .eq("user_id", customerUserId);
        }
    }
});
