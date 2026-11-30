import { createAdminClient } from "@/utils/supabase/admin";

// Putting right what the Stripe webhook did not get to say.
//
// apply_business_plan() decides what a plan allows, and it only runs
// when Stripe tells us something changed. When that message never
// arrives -- every retry failed, somebody changed the plan by hand in
// the dashboard, we were down when it fired -- the business is left in
// the wrong state and nothing notices.
//
// Both directions matter, and the second one more. A Free business
// with a paid plan's offers up is giving away what it is not paying
// for. A business that has just paid and whose offers are still down
// is paying for something it cannot see, and will write in about it.
export async function reconcileBusinessPlans() {
    const { data, error } = await createAdminClient().rpc("reconcile_business_plans");

    if (error) {
        console.error("Plans: could not reconcile", error);
        return { corrected: 0 };
    }

    const rows = (data ?? []) as {
        business_id: string;
        offers_changed: number;
        photos_changed: number;
    }[];

    // Said out loud, because every line is a webhook that did not
    // arrive. A quiet run prints nothing.
    for (const row of rows) {
        console.warn(
            `Plans: ${row.business_id} was out of step with its plan`,
            { offers: row.offers_changed, photos: row.photos_changed },
        );
    }

    return { corrected: rows.length };
}
