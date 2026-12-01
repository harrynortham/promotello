"use server";

import { redirect } from "next/navigation";

import { firstCustomerFromCard } from "@/lib/first-customer";
import { guestCardEmail } from "@/lib/guest-card-email";
import { joinCard } from "@/lib/join-stamp-card";
import { sendEmails } from "@/lib/email";
import { createClient } from "@/utils/supabase/server";

export async function joinStampCardProgram(formData: FormData) {
    const programId = String(formData.get("programId") ?? "");
    const businessId = String(formData.get("businessId") ?? "");
    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    // The button only shows to somebody signed in, so this is a session
    // that ended while the page was open. ?join=1 keeps the promise the
    // panel's other doors make: sign in, and the card is yours.
    if (!user) {
        redirect(`/login?next=${encodeURIComponent(`/businesses/${businessId}?join=1`)}`);
    }

    const { joined } = await joinCard(supabase, programId, user);

    if (!joined) {
        redirect(`/businesses/${businessId}?stampCard=unavailable#stamp-card-${programId}`);
    }

    redirect(`/stamp-card/${programId}`);
}

// Joining without an account: a name and an email are enough, and the card
// opens straight away. The link is emailed too, because the tab they joined
// in is the only other way back to it.
export async function joinStampCardAsGuest(formData: FormData) {
    const programId = String(formData.get("programId") ?? "");
    const businessId = String(formData.get("businessId") ?? "");
    const name = String(formData.get("name") ?? "").trim();
    const guestEmail = String(formData.get("email") ?? "").trim();

    // Two destinations, both built here. The form says which page it is
    // on and nothing more: a path from a browser deciding where a
    // redirect lands is the thing safeNextPath exists to refuse, and
    // there is no reason to invite it for two known pages.
    const from = String(formData.get("from") ?? "");

    const back = (reason: string) =>
        from === "join"
            ? `/join/${programId}?stampCard=${reason}`
            : `/businesses/${businessId}?stampCard=${reason}#stamp-card-${programId}`;

    if (!name || !guestEmail) {
        redirect(back("details"));
    }

    const supabase = await createClient();

    const { data, error } = await supabase
        .rpc("join_stamp_card_as_guest", {
            requested_program_id: programId,
            requested_name: name,
            requested_email: guestEmail,
        })
        .maybeSingle<{ guest_token: string; card_code: string }>();

    if (error || !data?.guest_token) {
        // Someone with an account for this email is told to sign in instead.
        redirect(back(error?.message?.includes("sign in") ? "signin" : "unavailable"));
    }

    const { data: business } = await supabase
        .from("businesses")
        .select("name")
        .eq("id", businessId)
        .maybeSingle<{ name: string }>();

    await sendEmails([
        guestCardEmail({
            to: guestEmail,
            name,
            businessName: business?.name ?? "the business",
            token: data.guest_token,
        }),
    ]).catch((emailError) => {
        // The card exists either way; they are about to see it.
        console.error("Guest stamp card: could not email the link", emailError);
    });

    // Somebody who joined without an account is still their first
    // customer (lib/first-customer.ts).
    await firstCustomerFromCard(programId).catch((failure) =>
        console.error("First customer announcement failed", failure),
    );

    redirect(`/card/${data.guest_token}?joined=1`);
}
