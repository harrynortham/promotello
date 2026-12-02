import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

import { BUSINESS_AUTH, STATE_PATH } from "../global-setup";
import { finishSetup, giveThemANumber } from "../stamp-card-helpers";

// The shell every business dashboard page sits in: the sidebar, and what
// it offers wherever you are in the dashboard.

test.use({ storageState: BUSINESS_AUTH });

test("the rail links to the page the shop edits", async ({ page }) => {
  const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

  // "My page" in the rail is the link page they write, not the
  // public listing (mockups 66, 84 to 86). The listing is linked
  // from the QR screen and the business's own edit form; the rail
  // deliberately carries one link per place, not two.
  for (const path of [
    `/business/${businessId}`,
    `/business/${businessId}/offers`,
    `/business/${businessId}/posters`,
  ]) {
    await page.goto(path);

    await expect(
      page
        .getByRole("navigation", { name: "Dashboard" })
        .getByRole("link", { name: "My page" }),
      path,
    ).toHaveAttribute("href", `/business/${businessId}/page`);
  }
});

// The same link on a phone, where the sidebar isn't: once in the header
// above the Menu button, and once in the menu itself.
test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  // Four counts stacked full width took 492px -- most of a screen for
  // four numbers. Today is three now (docs/restyle/mockups/01, 92):
  // what was used, who is new, who is still holding one. The rule
  // they were moved for still applies: the numbers must not eat the
  // screen before the page has said anything.
  test("the counts leave room for the rest of the screen", async ({ page }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

    // The dashboard holds these back until the setup checklist is
    // done, and the seeded business has a description and little
    // else. This test is about how they sit on a phone, so it
    // needs a business that has got as far as having them.
    const setupClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );
    const putItBack = await finishSetup(setupClient, businessId);

    // And something for them to count: they stay hidden while
    // there is nothing to say.
    const { customerUserId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    await giveThemANumber(setupClient, businessId, customerUserId);

    try {
      await page.goto(`/business/${businessId}`);

      const labels = [
        "walked in and used it",
        "new faces this week",
        "still holding a coupon",
      ];
      // Each label is said twice: once for a screen reader in the
      // <dt>, once on screen in the <dd>. The visible one is last.
      const tile = (name: string) =>
        page.getByText(name, { exact: true }).last();

      await expect(tile(labels[0])).toBeVisible({ timeout: 25_000 });

      const boxes = await Promise.all(
        labels.map(async (name) => (await tile(name).boundingBox())!),
      );

      // In the order they are written, each below the last.
      expect(boxes[1].y, "the second is under the first").toBeGreaterThan(
        boxes[0].y,
      );
      expect(boxes[2].y, "and the third under that").toBeGreaterThan(
        boxes[1].y,
      );

      const height = boxes[2].y + boxes[2].height - boxes[0].y;
      expect(height, "all three in less than half the screen").toBeLessThan(
        422,
      );
    } finally {
      // The business belongs to every other spec too, and the
      // next one along clears its description to make the
      // checklist offer a step.
      await putItBack();
    }
  });

  // "the link out sits in the header and in the menu" was here. The
  // header's "Open <name>'s page in a new tab" went with the rail
  // rebuild: mockups 84 to 86 do not draw it, and the rail carries
  // one link per place rather than two. The shop's own page is
  // reached from Business profile, which links /@handle.
  //
  // components/business-page-link.tsx is left behind by this and is
  // rendered nowhere.
});

// Somebody paying should be able to see what they are paying for
// without opening Billing. Nothing is shown on Free: a badge saying so
// would label most businesses with the one thing they have not done,
// every time they open the dashboard.
test("the rail says which plan this business is on, Free included", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const state = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  const { data: before } = await admin
    .from("subscriptions")
    .select("stripe_subscription_id, tier, status")
    .eq("business_id", state.businessId)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

  const asPlan = (fields: Record<string, unknown>) =>
    admin
      .from("subscriptions")
      .update(fields)
      .eq("stripe_subscription_id", before!.stripe_subscription_id);

  // Scoped to the sidebar: the checklist puts its own "Pro" pills
  // beside the steps that need it, and those are a different thing.
  const badge = page
    .getByRole("navigation", { name: "Dashboard" })
    .getByText(/^(Free|Pro|Growth) plan( · Trial)?$/);

  try {
    await asPlan({ tier: "pro", status: "active" });
    await page.goto(`/business/${state.businessId}`, { timeout: 120_000 });
    await expect(badge, "Pro is named").toHaveText("Pro plan", {
      timeout: 60_000,
    });

    // The clock is running, and that is worth saying at a glance.
    await asPlan({ tier: "pro", status: "trialing" });
    await page.reload({ timeout: 120_000 });
    await expect(badge, "and a trial says so").toHaveText("Pro plan · Trial", {
      timeout: 60_000,
    });

    await asPlan({ tier: "growth", status: "active" });
    await page.reload({ timeout: 120_000 });
    await expect(badge, "and so is Growth").toHaveText("Growth plan", {
      timeout: 60_000,
    });

    // The rail names Free too (mockups 66, 84 to 86): it is
    // where the upgrade sits, so the plan has to be visible.
    await page.goto(`/business/${state.freeBusinessId}`, { timeout: 120_000 });
    await expect(
      page
        .getByRole("navigation", { name: "Dashboard" })
        .getByText("Home")
        .first(),
    ).toBeVisible({ timeout: 60_000 });
    await expect(badge, "and Free is named").toHaveText("Free plan", {
      timeout: 60_000,
    });
  } finally {
    await asPlan({ tier: before!.tier, status: before!.status });
  }
});
