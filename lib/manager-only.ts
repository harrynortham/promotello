import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";

// The screens a member of the team cannot use (M8).
//
// docs/ACCOUNT-MENU.md settles who sees what: a member gets Home, where
// the scanner is, and "Used and stamped". Offers, Customers, My page
// and More are all manageOnly, and the rail draws none of them.
//
// The rail was the only thing stopping them. Typing the address worked,
// so a member could open /offers, /offers/<id>/edit -- with Save
// changes and Delete offer on it -- /stamp-card and /posters. RLS
// refused the writes, correctly, but the screens did not say so: "Put
// it back up" did nothing, and Save changes redirected to the list as
// though it had worked.
//
// The doc already names the shape of this bug, about posters: "The
// routes behind those already turn them away, so drawing them offered
// three doors that do not open -- which is the shape every bug on this
// list takes." These were doors that opened onto nothing.
//
// Home rather than a "your role can't do this" page, because that is
// where a member belongs -- landingFor() sends them there with the
// scanner already up -- and a page explaining a screen they never asked
// for is a worse answer than the screen they did.

export const MANAGER_ROLES = ["owner", "admin"];

export function canManage(role: string | null | undefined) {
    return MANAGER_ROLES.includes(role ?? "");
}

// Reads the membership and sends a member Home. Returns the role for a
// caller that wants it, so a page needing both does one read.
export async function requireManager(
    supabase: SupabaseClient,
    businessId: string,
    userId: string,
) {
    const { data } = await supabase
        .from("business_members")
        .select("role")
        .eq("business_id", businessId)
        .eq("user_id", userId)
        .maybeSingle();

    const role = (data as { role: string } | null)?.role ?? null;

    // The same test the Settings and Billing pages already make, which
    // were the only two screens doing this: anybody who cannot manage
    // goes Home, including somebody not on the team at all. The layout
    // and RLS both answer that case too, and agreeing with them costs
    // nothing.
    if (!canManage(role)) {
        redirect(`/business/${businessId}`);
    }

    return role;
}
