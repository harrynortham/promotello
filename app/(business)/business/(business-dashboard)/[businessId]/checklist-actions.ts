"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/utils/supabase/server";

// The three things the setup checklist on Today has to remember
// (20270408090000). Each is one column on the business, and each is
// written by the people who run it — businesses_update_admins decides
// that, so none of these checks membership itself.

// A stamp on the column, or null to take it off again. Returns whether
// it landed, so a button can say when it did not rather than looking
// like it worked.
async function mark(
    businessId: string,
    column: "bio_link_copied_at" | "setup_hidden_at" | "setup_done_seen_at",
    at: string | null,
) {
    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return { ok: false as const };
    }

    const { error } = await supabase
        .from("businesses")
        .update({ [column]: at })
        .eq("id", businessId);

    if (error) {
        console.error(`Could not set ${column}`, error);
        return { ok: false as const };
    }

    // Today reads all three, and so does the setup flow's own progress.
    revalidatePath(`/business/${businessId}`);
    revalidatePath(`/business/setup/${businessId}`);

    return { ok: true as const };
}

// Nothing can see inside somebody's Instagram bio, so copying the link
// is taken as having put it there. Early rather than never: a step
// that can only ever be unticked is one nobody finishes.
export async function markBioLinkCopied(businessId: string) {
    return mark(businessId, "bio_link_copied_at", new Date().toISOString());
}

// "Hide for now" — not "never": Today keeps a "Finish setting up" link
// where the card was, and that brings it back.
export async function hideSetupChecklist(businessId: string) {
    return mark(businessId, "setup_hidden_at", new Date().toISOString());
}

export async function showSetupChecklist(businessId: string) {
    return mark(businessId, "setup_hidden_at", null);
}

// "Got it" on the card that says they are set. Shown once, so this is
// the moment it stops being shown.
export async function dismissSetupDone(businessId: string) {
    return mark(businessId, "setup_done_seen_at", new Date().toISOString());
}
