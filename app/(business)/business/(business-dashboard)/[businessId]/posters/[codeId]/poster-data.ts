import { connection } from "next/server";
import { createClient } from "@/utils/supabase/server";

// What every screen for one poster needs: the poster, whether the
// person may change it, and the numbers the screens quote.

export async function loadPoster(businessId: string, codeId: string) {
    await connection();
    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) return null;

    const [{ data: code }, { data: membership }, { count }] = await Promise.all([
        supabase
            .from("qr_codes")
            .select(
                "id, code, label, archived_at, former_target, poster_layout, poster_size, poster_colour, poster_header, poster_accent, poster_eyebrow, poster_headline, poster_description, follows, reviews, offer_id, stamp_card_program_id",
            )
            .eq("id", codeId)
            .eq("business_id", businessId)
            .maybeSingle(),
        supabase
            .from("business_members")
            .select("role")
            .eq("business_id", businessId)
            .eq("user_id", user.id)
            .maybeSingle(),
        supabase
            .from("qr_scans")
            .select("id", { count: "exact", head: true })
            .eq("qr_code_id", codeId),
    ]);

    if (!code) return null;

    return {
        ...code,
        label: code.label as string,
        scansAllTime: count ?? 0,
        // Somebody on the team may look at a poster and print it.
        // Changing one is the owner's, as it is everywhere else --
        // docs/ACCOUNT-MENU.md.
        canManage: ["owner", "admin"].includes(membership?.role ?? ""),
    };
}
