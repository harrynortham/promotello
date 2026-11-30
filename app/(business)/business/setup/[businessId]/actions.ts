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
    // (20270408090000), but they stayed two milestones on the chart --
    // renaming or merging one would break the comparison with
    // everything recorded before. Finishing the step records both,
    // which is what it has always meant: the step is not done until
    // both are in.
    place: "address_added",
    offer: "first_offer_published",
};

// The second milestone the merged step records, so the funnel keeps
// both columns it has always had.
const alsoRecords: Partial<Record<SetupStepId, FunnelStepId>> = {
    place: "hours_added",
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

    const second = alsoRecords[step];

    if (second) {
        await trackOnboarding(second, {
            businessId,
            userId: user.id,
            event,
            metadata,
        });
    }
}
