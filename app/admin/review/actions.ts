"use server";

import { revalidatePath } from "next/cache";

import { markBusinessChecked } from "@/app/admin/businesses/actions";
import { createClient } from "@/utils/supabase/server";

// Marking a page or a set of edits as read, from the one place that
// lists both. The work itself is the actions those two pages already
// use -- this is a form wrapper so the list can revalidate.

export async function readPage(formData: FormData) {
    const businessId = String(formData.get("businessId") ?? "");

    if (!businessId) return;

    await markBusinessChecked(businessId);
    revalidatePath("/admin/review");
    revalidatePath("/admin/businesses");
}

export async function readEdits(formData: FormData) {
    const businessId = String(formData.get("businessId") ?? "");

    if (!businessId) return;

    const supabase = await createClient();
    const { error } = await supabase.rpc("mark_business_edits_seen", {
        requested_business_id: businessId,
    });

    if (error) {
        console.error("Admin: could not mark business edits seen", error);
    }

    revalidatePath("/admin/review");
    revalidatePath("/admin/businesses/edits");
}
