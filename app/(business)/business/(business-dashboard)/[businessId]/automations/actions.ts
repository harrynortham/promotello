"use server";

import { redirect } from "next/navigation";

import { whatIsWrongWith } from "@/lib/automation-message";
import { automationDetails, placeholdersFor, type AutomationKind } from "@/lib/automations";
import { createClient } from "@/utils/supabase/server";

// Every kind the page can save. automationDetails is the list; this
// reads it rather than keeping a second copy that can fall behind.
const kinds = Object.keys(automationDetails) as AutomationKind[];

export async function saveAutomation(formData: FormData) {
    const businessId = String(formData.get("businessId") ?? "");
    const kind = String(formData.get("kind") ?? "");
    const path = `/business/${businessId}/automations`;

    if (!kinds.includes(kind as AutomationKind)) {
        redirect(`${path}?error=invalid`);
    }

    const shape = automationDetails[kind as AutomationKind];

    const supabase = await createClient();

    // What is already there. A toggle carries only the switch, so
    // everything else has to come from the row it is toggling.
    const { data: saved } = await supabase
        .from("business_automations")
        .select("reward, message, valid_days, inactive_days, terms, image_url")
        .eq("business_id", businessId)
        .eq("kind", kind)
        .maybeSingle<{
            reward: string | null;
            message: string | null;
            valid_days: number;
            inactive_days: number;
            terms: string | null;
            image_url: string | null;
        }>();

    const rewardField = formData.get("reward");
    const reward = String(rewardField ?? "").trim();
    const validDays = Number(formData.get("validDays"));
    const inactiveDays = Number(formData.get("inactiveDays") ?? 60);
    // Optional, both of them: a gift worked without either until now, and
    // making them required would switch off every automation already running.
    const terms = String(formData.get("terms") ?? "").trim();

    // Their one line. Blank means ours, which is why it is not an
    // error: "Reset to our words" clears the field and saves.
    const message = String(formData.get("message") ?? "").trim();
    const wrong = message ? whatIsWrongWith(message, placeholdersFor(kind as AutomationKind)) : null;

    if (wrong) {
        redirect(`${path}?error=${encodeURIComponent(wrong)}&kind=${kind}#${kind}`);
    }
    const imageUrl = String(formData.get("imageUrl") ?? "").trim();

    if (
        shape.reward &&
        rewardField !== null &&
        (reward.length < 3 ||
            reward.length > 120 ||
            !(validDays >= 7 && validDays <= 90) ||
            !(inactiveDays >= 30 && inactiveDays <= 365))
    ) {
        redirect(`${path}?error=invalid&kind=${kind}#${kind}`);
    }

    if (terms.length > 500) {
        redirect(`${path}?error=terms&kind=${kind}#${kind}`);
    }

    // RLS checks the caller is an admin. It does not check the plan, and
    // nor does a trigger: what stops a business without Growth sending
    // anything is issue_automation_vouchers, which only looks at
    // followers of a business that business_has_growth() says yes to.
    // So a row here may read "on" for a business that is not on Growth
    // -- one that was, and dropped -- and nothing will go out. Those
    // settings are kept on purpose, so coming back turns them on again
    // exactly as they were.
    const { error } = await supabase.from("business_automations").upsert({
        business_id: businessId,
        kind,
        enabled: formData.get("enabled") === "on",
        // Null for the kinds that give nothing away: the column is
        // nullable now, and a made-up reward on a stamp card message
        // would show up in the page's own preview.
        reward: shape.reward ? reward || saved?.reward || shape.defaultReward : null,
        message: message || saved?.message || null,
        valid_days: shape.reward ? validDays || saved?.valid_days || 30 : 30,
        inactive_days: shape.reward ? inactiveDays || saved?.inactive_days || 60 : 60,
        terms: terms || saved?.terms || null,
        image_url: imageUrl || saved?.image_url || null,
        updated_at: new Date().toISOString(),
    });

    redirect(error ? `${path}?error=save&kind=${kind}#${kind}` : `${path}?saved=${kind}#${kind}`);
}
