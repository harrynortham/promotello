import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import { BUSINESS_AUTH, CUSTOMER_AUTH, STATE_PATH } from "../global-setup";
import { DIRECTORY_ENABLED } from "../../lib/features";

// Automated accessibility checks (WCAG 2.1 A and AA) on the pages people use
// most. Fails on serious or critical problems. Automated checks catch about
// a third of issues, so this complements, not replaces, trying pages with
// a keyboard and a screen reader.
//
// Contrast is checked in full. There used to be an exemption for the
// old brand coral (#FF593F), whose buttons carried text below AA --
// that colour left the product with the restyle, and lime takes ink
// text at a ratio that needs no excusing (docs/restyle/DESIGN.md).
//
// Only [data-decorative] is skipped: text that is there to be felt
// rather than read, aria-hidden and said properly elsewhere.

type ContrastData = { fgColor?: string; bgColor?: string; contrastRatio?: number };

const state = () => JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

async function expectAccessible(page: Page, path: string) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");

    const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .exclude("[data-decorative]")
        .analyze();

    const problems = results.violations
        .filter((violation) => violation.nodes.length > 0)
        .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
        .map((violation) => ({
            rule: violation.id,
            impact: violation.impact,
            help: violation.help,
            where: violation.nodes.slice(0, 5).map((node) => {
                // For contrast problems: the colours and ratio found.
                const data = node.any[0]?.data as ContrastData | undefined;
                const colours = data?.fgColor ? ` (${data.fgColor} on ${data.bgColor}, ${data.contrastRatio}:1)` : "";
                return `${node.target.join(" ")}${colours}`;
            }),
        }));

    expect(problems, `${path}\n${JSON.stringify(problems, null, 2)}`).toEqual([]);
}

test.describe("signed out", () => {
    // /explore/bristol/clifton is here because a neighbourhood page draws its
    // own backdrop from a business in it, so the contrast behind the heading
    // depends on a photo nobody picked for that job.
    const directoryPages = ["/offers", "/explore/bristol", "/explore/bristol/clifton"];

    for (const path of ["/", ...directoryPages, "/login", "/signup", "/business", "/pricing", "/business/register", "/blog", "/blog/how-to-get-more-repeat-customers"]) {
        test(`${path} is accessible`, async ({ page }) => {
            // A page that redirects to the home page is only the home
            // page checked twice (lib/features.ts).
            test.skip(
                !DIRECTORY_ENABLED && directoryPages.includes(path),
                "The directory is switched off (lib/features.ts)",
            );

            await expectAccessible(page, path);
        });
    }

    test("an offer page is accessible", async ({ page }) => expectAccessible(page, `/offers/${state().claimOfferSlug}`));
    test("a business page is accessible", async ({ page }) => expectAccessible(page, `/businesses/${state().businessSlug}`));
});

test.describe("customers", () => {
    test.use({ storageState: CUSTOMER_AUTH });
    test("the customer dashboard is accessible", async ({ page }) => expectAccessible(page, "/dashboard"));
    test("my vouchers is accessible", async ({ page }) => expectAccessible(page, "/dashboard/redemptions"));
    test("notifications are accessible", async ({ page }) => {
        // An empty list proves nothing: the rows are what has a dot, a
        // bin button and a time on it.
        const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
            auth: { autoRefreshToken: false, persistSession: false },
        });

        await admin.from("notifications").insert(
            [
                { title: "E2E axe unread", href: "/dashboard/redemptions", read_at: null },
                { title: "E2E axe read", href: null, read_at: new Date().toISOString() },
            ].map((row) => ({
                user_id: state().customerUserId,
                type: "offer_approved",
                body: "With a second line, as a real one has.",
                dedupe_key: `e2e-axe-${Date.now()}-${row.title}`,
                ...row,
            })),
        );

        await expectAccessible(page, "/notifications");
    });
});

test.describe("businesses", () => {
    test.use({ storageState: BUSINESS_AUTH });
    test("the business dashboard is accessible", async ({ page }) => expectAccessible(page, `/business/${state().businessId}`));
    test("creating an offer is accessible", async ({ page }) => expectAccessible(page, `/business/${state().businessId}/offers/new`));
});
