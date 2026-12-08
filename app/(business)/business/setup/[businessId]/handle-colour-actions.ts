"use server";

import { whatWentWrong } from "@/lib/save-errors";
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

    // set_business_handle() raises sentences meant for a person --
    // "That handle is taken.", "That handle is reserved." -- so those
    // are worth passing on. Anything else is a Postgres message about
    // a table, and whatWentWrong() answers it instead (H8).
    if (error) {
        const ours = /^That (handle|name) /.test(error.message ?? "");

        return {
            error: ours
                ? error.message.replace(/\bhandle\b/g, "link")
                : whatWentWrong(error, "saving a handle"),
        };
    }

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

// Whether a handle can be had, for the check that runs while somebody
// types (M6). The rules live in the database, in one place, so this
// cannot drift from what the save will do.
//
// The words are chosen here rather than in SQL, because they are read
// by a person: the function answers with a reason, this turns it into
// a sentence.
export async function handleAvailability(
    businessId: string,
    handle: string,
): Promise<{ free: boolean; note: string | null }> {
    const supabase = await createClient();

    const { data, error } = await supabase.rpc("handle_available", {
        requested_business_id: businessId,
        candidate: handle,
    });

    if (error) {
        // A check that cannot run says nothing. The save still asks,
        // and refuses properly -- so the worst case is the old
        // behaviour, not a wrong answer.
        console.error("handle check: could not ask", error);
        return { free: true, note: null };
    }

    switch (data) {
        case "taken":
            return { free: false, note: "That link is taken. Try another." };
        case "reserved":
            return { free: false, note: "That link is reserved. Try another." };
        case "review":
            return {
                free: false,
                note: "That name belongs to a well-known business. Get in touch and we'll check it's yours.",
            };
        case "shape":
            return {
                free: false,
                note: "A link is 3 to 30 characters: letters, numbers and hyphens.",
            };
        case "empty":
            return { free: false, note: null };
        default:
            return { free: true, note: null };
    }
}
