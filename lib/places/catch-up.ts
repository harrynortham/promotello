// Filling postcode_lookups, and filing what was waiting on it.
//
// A postcodes.io outage, or a postcode too new for it, leaves a location
// saved with what the business typed and no city. That is a state the
// product understands -- their page shows their own town -- but it is not
// the answer, so the daily cron comes back to it.
//
// The same two steps filled the table the first time
// (npm run places:lookup-all, 20270508090000): look up what we have no
// answer for, then file everything that was waiting.

import { BULK_LIMIT, lookupGbBulk } from "@/lib/places/gb";
import { DEFAULT_COUNTRY, normalisePostcode } from "@/lib/places/postcodes";
import { createAdminClient } from "@/utils/supabase/admin";

// Enough to clear a backlog in a few days without spending a whole cron
// run on it, and far more than a day's worth of new businesses.
const MOST_PER_RUN = 500;

export type LookupRun = {
    asked: number;
    learned: number;
    // Each of these is a reason a location has no city, and each has a
    // different answer, so they are counted apart rather than as failures.
    refused: string[];
    missing: string[];
    unavailable: string[];
};

// Looks up the postcodes we have no answer for and writes them. Returns
// what happened to each one that did not land.
export async function lookUpPostcodes(postcodes: string[]): Promise<LookupRun> {
    const supabase = createAdminClient();
    const run: LookupRun = { asked: 0, learned: 0, refused: [], missing: [], unavailable: [] };

    if (postcodes.length === 0) return run;

    // A postcode the service does not have would otherwise be asked about
    // every night for ever.
    const { data: known } = await supabase
        .from("postcode_lookups")
        .select("postcode, built_up_area")
        .eq("country", DEFAULT_COUNTRY)
        .in("postcode", postcodes);

    // A row written before 20270512090000 has the council and the ward
    // and none of the three areas, so it is asked again rather than
    // counted as answered. That is the backfill: no separate job, just
    // the nightly one noticing what it does not have yet.
    const answered = new Set(
        (known ?? []).filter((row) => row.built_up_area !== null).map((row) => row.postcode),
    );
    const asking = postcodes.filter((postcode) => !answered.has(postcode));

    run.asked = asking.length;

    for (let from = 0; from < asking.length; from += BULK_LIMIT) {
        const batch = asking.slice(from, from + BULK_LIMIT);
        const answers = await lookupGbBulk(batch);
        const rows = [];

        for (const [index, answer] of answers.entries()) {
            if (answer.ok) {
                rows.push({
                    country: answer.lookup.country,
                    postcode: answer.lookup.postcode,
                    outcode: answer.lookup.outcode,
                    sector: answer.lookup.sector,
                    latitude: answer.lookup.latitude,
                    longitude: answer.lookup.longitude,
                    district_code: answer.lookup.districtCode,
                    district_name: answer.lookup.districtName,
                    ward: answer.lookup.ward,
                    built_up_area: answer.lookup.builtUpArea,
                    travel_to_work_area: answer.lookup.travelToWorkArea,
                    parish: answer.lookup.parish,
                    time_zone: answer.lookup.timeZone,
                });
            } else if (answer.reason === "unsupported_country") {
                run.refused.push(`${batch[index]} (${answer.place ?? "unsupported"})`);
            } else if (answer.reason === "not_found") {
                run.missing.push(batch[index]);
            } else {
                run.unavailable.push(batch[index]);
            }
        }

        if (rows.length > 0) {
            const { error } = await supabase
                .from("postcode_lookups")
                .upsert(rows, { onConflict: "country,postcode" });

            if (error) throw new Error(`Could not write the lookups: ${error.message}`);

            run.learned += rows.length;
        }
    }

    return run;
}

// Every postcode in the database, in the country's own written form. One
// that doesn't normalise was typed wrong and there is nothing to ask about.
export function readablePostcodes(raws: (string | null)[]) {
    const postcodes = new Set<string>();
    const unreadable = new Set<string>();

    for (const raw of raws) {
        if (!raw) continue;

        const postcode = normalisePostcode(DEFAULT_COUNTRY, raw);

        if (postcode) postcodes.add(postcode);
        else unreadable.add(raw.trim());
    }

    return { postcodes: [...postcodes].sort(), unreadable: [...unreadable].sort() };
}

// The daily job: the locations and leads still waiting on a lookup.
export async function catchUpOnPostcodes() {
    const supabase = createAdminClient();

    const [locations, leads] = await Promise.all([
        supabase.from("business_locations").select("postal_code").is("looked_up_at", null).limit(MOST_PER_RUN),
        supabase.from("leads").select("postcode").is("city_id", null).limit(MOST_PER_RUN),
    ]);

    const { postcodes } = readablePostcodes([
        ...(locations.data ?? []).map((row) => row.postal_code),
        ...(leads.data ?? []).map((row) => row.postcode),
    ]);

    const run = await lookUpPostcodes(postcodes);

    // Filed whether or not anything new was learned: a location can be
    // waiting on a lookup that an earlier run already wrote.
    const [filedLocations, filedLeads] = await Promise.all([
        supabase.rpc("refile_locations", { unfiled_only: true }),
        // No flag: a lead is filed by its council or not at all, so
        // there is nothing to skip (20270516090000).
        supabase.rpc("refile_leads"),
    ]);

    return {
        asked: run.asked,
        learned: run.learned,
        refused: run.refused.length,
        missing: run.missing.length,
        unavailable: run.unavailable.length,
        locationsFiled: filedLocations.data ?? 0,
        leadsFiled: filedLeads.data ?? 0,
    };
}
