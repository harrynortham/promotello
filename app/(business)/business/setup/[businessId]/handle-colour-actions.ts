"use server";

import { revalidatePath } from "next/cache";

import { BIO_ACCENTS } from "@/lib/bio-sections";
import { createClient } from "@/utils/supabase/server";

type Result = { error?: string };

// Confirming a handle, whether or not it changed. Keeping the one we
// made is a choice, and the only way to record it is to notice they
// were asked (20270329090000).
export async function chooseHandle(businessId: string, handle: string): Promise<Result> {
    const supabase = await createClient();

    const { error } = await supabase.rpc("confirm_business_handle", {
        requested_business_id: businessId,
        requested_handle: handle,
    });

    if (error) return { error: error.message };

    revalidatePath(`/business/setup/${businessId}`);
    return {};
}

// The colour is stored even when it is the default one, which is what
// makes the step answerable: null has to keep meaning "not asked".
export async function chooseColour(businessId: string, accent: string): Promise<Result> {
    if (!BIO_ACCENTS.some((option) => option.hex === accent)) {
        return { error: "That is not a colour we offer." };
    }

    const supabase = await createClient();

    const { error } = await supabase
        .from("businesses")
        .update({ bio_accent: accent })
        .eq("id", businessId);

    if (error) return { error: error.message };

    revalidatePath(`/business/setup/${businessId}`);
    return {};
}
