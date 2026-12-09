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

    // Only this run's. Earlier runs leave rows behind in the local
    // database, and they were seeded before the photo existed.
    const since = new Date(Date.now() - 10 * 60_000).toISOString();

    const { data: seeded } = await admin
        .from("offers")
        .select("title, image_url, created_at")
        .like("title", "E2E%")
        .gte("created_at", since);

    console.log(
        "SEEDED:",
        JSON.stringify((seeded ?? []).map((o) => [o.title, Boolean(o.image_url)])),
    );

    expect((seeded ?? []).length, "there are seeded offers").toBeGreaterThan(0);

    for (const offer of seeded ?? []) {
        expect(offer.image_url, `${offer.title} has a photo`).toBeTruthy();
    }

    void businessId;
});
