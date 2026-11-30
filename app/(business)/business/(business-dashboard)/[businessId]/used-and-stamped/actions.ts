"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/utils/supabase/server";

// Taking a scan back. The rules are in the database -- owner or
// admin, within seven days, never across a reward -- so this is the
// button's end of them, not a second copy.
export async function takeItBack(formData: FormData) {
    const businessId = String(formData.get("businessId") ?? "");
    const kind = String(formData.get("kind") ?? "");
    const id = String(formData.get("id") ?? "");

    if (!businessId || !id) return;

    const supabase = await createClient();

    const { error } =
        kind === "offer"
            ? await supabase.rpc("take_back_redemption", { requested_redemption_id: id })
            : await supabase.rpc("take_back_stamp", { requested_event_id: Number(id) });

    if (error) {
        console.error("Used and stamped: could not take that back", error);
    }

    revalidatePath(`/business/${businessId}/used-and-stamped`);
    revalidatePath(`/business/${businessId}`);
}
