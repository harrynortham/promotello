"use server";

import type { FunnelStepId } from "@/lib/funnel";
import { trackOnboarding, type OnboardingEvent } from "@/lib/onboarding-events";
import { isSetupStepId, type SetupStepId } from "@/lib/setup-steps";
import { createClient } from "@/utils/supabase/server";

// The setup flow saves from the browser, so the only way to know somebody
// looked at a step and gave up is for the browser to say so. It says only
// which step and what went wrong; who they are and whether the business is
// theirs is settled here, where it can't be made up.

// Partial on purpose. The handle and colour steps are not funnel
// milestones: adding two would change the shape of the chart and stop
// it comparing with everything recorded before today, for two steps
// that cannot be failed and that nothing waits on.
const funnelStep: Partial<Record<SetupStepId, FunnelStepId>> = {
    logo: "logo_added",
    description: "description_added",
    // The address and the hours are one step on the page now
    // (20270408090000) but stayed two milestones on the chart, because
    // renaming or merging one would break the comparison with
    // everything recorded before. Finishing the step means the hours
    // are in, so it records hours_added; the address half records its
    // own as it is saved, through recordAddressSaved() below.
    place: "hours_added",
    offer: "first_offer_published",
};

// Finishing this is already written down — an approved offer is in the
// audit log — so only what somebody tried and couldn't do is new.
const completionIsRecordedElsewhere: SetupStepId[] = ["offer"];

export async function recordSetupStep(
    businessId: string,
    step: string,
    event: OnboardingEvent,
    metadata?: Record<string, string>,
) {
    if (!isSetupStepId(step)) {
        return;
    }

    if (event === "step_completed" && completionIsRecordedElsewhere.includes(step)) {
        return;
    }

    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return;
    }

    const { data: membership } = await supabase
        .from("business_members")
        .select("business_id")
        .eq("business_id", businessId)
        .eq("user_id", user.id)
        .maybeSingle();

    if (!membership) {
        return;
    }

    const funnel = funnelStep[step];

    // A step with no funnel milestone behind it is not an error: see
    // the map above.
    if (!funnel) {
        return;
    }

    await trackOnboarding(funnel, {
        businessId,
        userId: user.id,
        event,
        metadata,
    });

}

// The first half of the place step. It is not a step of its own any
// more, so it has no SetupStepId to go through recordSetupStep -- but
// address_added is a column on the funnel chart that predates the
// merge, and losing it would put a hole in every comparison.
export async function recordAddressSaved(businessId: string) {
    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return;
    }

    const { data: membership } = await supabase
        .from("business_members")
        .select("business_id")
        .eq("business_id", businessId)
        .eq("user_id", user.id)
        .maybeSingle();

    if (!membership) {
        return;
    }

    await trackOnboarding("address_added", {
        businessId,
        userId: user.id,
        event: "step_completed",
    });
}
