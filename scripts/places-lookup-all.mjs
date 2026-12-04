// Looks up every postcode the database already holds, so that locations and
// leads can be filed by council.
//
//   npm run places:lookup-all
//   npm run places:lookup-all -- --dry-run
//
// Reads business_locations and leads, asks the country's adapter about every
// postcode that isn't in postcode_lookups yet, and writes the answers. One
// hundred at a time, which is what postcodes.io's bulk endpoint takes.
//
// Safe to run again: it only asks about postcodes it has no answer for, so a
// second run after an outage picks up what the first one missed. The daily
// cron does the same thing for locations saved since.
//
// Needs SUPABASE_SERVICE_ROLE_KEY, because postcode_lookups has no insert
// policy on purpose.

import { createClient } from "@supabase/supabase-js";

import { BULK_LIMIT, lookupGbBulk } from "@/lib/places/gb";
import { DEFAULT_COUNTRY, normalisePostcode } from "@/lib/places/postcodes";

const dryRun = process.argv.includes("--dry-run");

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } },
);

function stop(message) {
    console.error(message);
    process.exit(1);
}

// Every postcode anybody has typed, in the country's own written form. A
// postcode that doesn't normalise was typed wrong and there is nothing to
// ask about.
async function postcodesInUse() {
    const [locations, leads] = await Promise.all([
        supabase.from("business_locations").select("postal_code"),
        supabase.from("leads").select("postcode"),
    ]);

    if (locations.error) stop(`Could not read the locations: ${locations.error.message}`);
    if (leads.error) stop(`Could not read the leads: ${leads.error.message}`);

    const typed = [
        ...(locations.data ?? []).map((row) => row.postal_code),
        ...(leads.data ?? []).map((row) => row.postcode),
    ];

    const unreadable = new Set();
    const postcodes = new Set();

    for (const raw of typed) {
        if (!raw) continue;

        const postcode = normalisePostcode(DEFAULT_COUNTRY, raw);

        if (postcode) postcodes.add(postcode);
        else unreadable.add(raw.trim());
    }

    return { postcodes: [...postcodes].sort(), unreadable: [...unreadable].sort() };
}

async function alreadyKnown() {
    const { data, error } = await supabase
        .from("postcode_lookups")
        .select("postcode")
        .eq("country", DEFAULT_COUNTRY);

    if (error) stop(`Could not read the lookups: ${error.message}`);

    return new Set((data ?? []).map((row) => row.postcode));
}

const { postcodes, unreadable } = await postcodesInUse();
const known = await alreadyKnown();
const asking = postcodes.filter((postcode) => !known.has(postcode));

console.log(`${postcodes.length} postcodes in use, ${known.size} already looked up.`);

if (unreadable.length > 0) {
    console.log(`\n${unreadable.length} that aren't full postcodes, left alone:`);
    for (const raw of unreadable) console.log(`  ${raw}`);
}

if (asking.length === 0) {
    console.log("\nNothing to look up.");
    process.exit(0);
}

console.log(`\nLooking up ${asking.length}${dryRun ? " (dry run, nothing written)" : ""}.`);

const refused = [];
const missing = [];
const unavailable = [];
let written = 0;

for (let from = 0; from < asking.length; from += BULK_LIMIT) {
    const batch = asking.slice(from, from + BULK_LIMIT);
    const answers = await lookupGbBulk(batch);
    const rows = [];

    for (const [index, answer] of answers.entries()) {
        const postcode = batch[index];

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
                time_zone: answer.lookup.timeZone,
            });
        } else if (answer.reason === "unsupported_country") {
            refused.push(`${postcode} (${answer.place ?? "unsupported"})`);
        } else if (answer.reason === "not_found") {
            missing.push(postcode);
        } else {
            unavailable.push(postcode);
        }
    }

    if (rows.length > 0 && !dryRun) {
        const { error } = await supabase
            .from("postcode_lookups")
            .upsert(rows, { onConflict: "country,postcode" });

        if (error) stop(`Could not write the lookups: ${error.message}`);
    }

    written += rows.length;
    console.log(`  ${Math.min(from + BULK_LIMIT, asking.length)}/${asking.length}`);
}

console.log(`\n${written} looked up${dryRun ? " (not written)" : ""}.`);

// Each of these is a reason a location has no city yet, and each has a
// different answer, so they are counted separately rather than as failures.
if (refused.length > 0) {
    console.log(`\n${refused.length} refused, somewhere Promotello isn't yet:`);
    for (const line of refused) console.log(`  ${line}`);
}

if (missing.length > 0) {
    console.log(`\n${missing.length} the service doesn't have (a new postcode can take three months to appear):`);
    for (const postcode of missing) console.log(`  ${postcode}`);
}

if (unavailable.length > 0) {
    console.log(`\n${unavailable.length} unanswered, so the service was down. Run this again:`);
    for (const postcode of unavailable) console.log(`  ${postcode}`);
    process.exit(1);
}
