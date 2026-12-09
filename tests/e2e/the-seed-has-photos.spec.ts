import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";

import { STATE_PATH } from "../global-setup";

// Every offer card is drawn around a photo, and one without is a plain
// tile -- so a seeded offer with no photo is not what a business will
// be looking at, and anybody developing against the seed sees the wrong
// product.
//
// The e2e seed gave its offers none at all until now; the sample seeder
// gave them one unless Unsplash failed, and then failed quietly to
// null.
test("every seeded offer has a photo", async () => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const admin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );

    // The offers the seed itself makes, by name (tests/global-setup.ts).
    //
    // "E2E%" was too wide: other specs insert their own offers straight
    // through the admin client -- followers.spec.ts makes "E2E Follower
    // Offer b" with no photo -- and those are fixtures for one test,
    // not the seed somebody develops against. Asserting over them made
    // this spec fail for another spec's data.
    const SEEDED = [
        "E2E Free Plan Offer",
        "E2E Claim Test Offer",
        "E2E Redeem Test Offer",
    ];

    const { data: seeded } = await admin
        .from("offers")
        .select("title, image_url, created_at")
        .eq("business_id", businessId)
        .in("title", SEEDED);

    console.log(
        "SEEDED:",
        JSON.stringify((seeded ?? []).map((o) => [o.title, Boolean(o.image_url)])),
    );

    expect((seeded ?? []).length, "there are seeded offers").toBeGreaterThan(0);

    for (const offer of seeded ?? []) {
        expect(offer.image_url, `${offer.title} has a photo`).toBeTruthy();
    }
});
