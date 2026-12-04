"use server";

import { lookupPostcode } from "@/lib/places/index";
import { createClient } from "@/utils/supabase/server";

// Looking a postcode up by hand, for "Check a postcode" (mockup 190).
//
// lookupPostcode keeps what it finds in postcode_lookups, written with
// the service role (20270507090000), so checking a postcode nobody has
// asked about before is also how it gets into the cache. That is why
// this is a server action and not a query from the page.
//
// It replaces suggestAddress, which did the same warming for the
// address form before that form stopped filling anything in. All the
// page needs to know is whether the service answered at all: a
// postcode the service has never heard of is a real answer, and
// postcode_check says so.

export async function learnPostcode(postcode: string) {
    const supabase = await createClient();
    const { data: me } = await supabase.auth.getUser();

    // The lookup is cheap but not free, and it writes. Only an admin
    // reaches this page, and only an admin should be able to spend it.
    if (!me.user) return { reached: false };

    const { data: admin } = await supabase
        .from("platform_admins")
        .select("user_id")
        .eq("user_id", me.user.id)
        .maybeSingle();

    if (!admin) return { reached: false };

    const answer = await lookupPostcode("GB", postcode);

    // "Not a postcode" is an answer; only the service being unreachable
    // is not.
    return { reached: answer.ok || answer.reason !== "unavailable" };
}
