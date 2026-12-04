"use server";

// What the postcode fills in, for the address form.
//
// A server action rather than something in lib/, because it has to run on
// the server twice over: the lookup needs no key but does need to be kept,
// and postcode_lookups is written with the service role on purpose
// (20270507090000). Two routes ask for it -- setup step 3 and the address
// page -- which is why it lives beside the rest of lib/places rather than
// in either one's actions.ts.
//
// It never throws and never blocks. Every answer the business can act on is
// a sentence they can read, and the two that are nobody's fault -- a
// postcode too new for the service, and the service being down -- are not
// errors: the fields stay empty, they fill them in, and the location is
// filed later by the daily cron.

import { lookupPostcode, lookupProblem, type LookupFailureReason } from "@/lib/places/index";
import { createAdminClient } from "@/utils/supabase/admin";

export type AddressSuggestion =
    | {
        filled: true;
        postcode: string;
        town: string;
        // The area the businesses a few streets away use, or none.
        area: string | null;
        // The city's areas, for suggestions as they type.
        areas: string[];
    }
    | {
        filled: false;
        reason: LookupFailureReason;
        // What to show. A field error for the two that are the business's
        // to fix, and a line under the field for the two that are not.
        message: string;
        // Whether it belongs under the field as an error.
        isError: boolean;
    };

export async function suggestAddress(country: string, raw: string): Promise<AddressSuggestion> {
    const answer = await lookupPostcode(country, raw);

    if (!answer.ok) {
        return {
            filled: false,
            reason: answer.reason,
            message: lookupProblem(answer),
            // "invalid" is a typo and "unsupported_country" is somewhere we
            // are not. Both are answers about what they typed. The other
            // two are about us, and saying so under the field as an error
            // would be blaming them for our afternoon.
            isError: answer.reason === "invalid" || answer.reason === "unsupported_country",
        };
    }

    const supabase = createAdminClient();
    const { lookup } = answer;

    // Kept before it is used, so the trigger has it on save and nobody
    // ever asks about this postcode again.
    await supabase.from("postcode_lookups").upsert(
        {
            country: lookup.country,
            postcode: lookup.postcode,
            outcode: lookup.outcode,
            sector: lookup.sector,
            latitude: lookup.latitude,
            longitude: lookup.longitude,
            district_code: lookup.districtCode,
            district_name: lookup.districtName,
            ward: lookup.ward,
            time_zone: lookup.timeZone,
        },
        { onConflict: "country,postcode" },
    );

    const { data } = await supabase
        .rpc("suggest_address", { in_country: lookup.country, full_postcode: lookup.postcode })
        .maybeSingle<{ town: string; area: string | null; areas: string[] }>();

    return {
        filled: true,
        postcode: lookup.postcode,
        // The council's name is the fallback the function already gives,
        // so this only catches the row vanishing between the two calls.
        town: data?.town ?? lookup.districtName,
        area: data?.area ?? null,
        areas: data?.areas ?? [],
    };
}
