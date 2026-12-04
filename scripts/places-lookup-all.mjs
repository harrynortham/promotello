// Looks up every postcode the database already holds, so that locations and
// leads can be filed by council.
//
//   npm run places:lookup-all
//
// Reads business_locations and leads, asks the country's adapter about every
// postcode that isn't in postcode_lookups yet, writes the answers, and then
// files everything that was waiting on one.
//
// Safe to run again: it only asks about postcodes it has no answer for, so a
// second run after an outage picks up what the first one missed. The daily
// cron does the same thing for anything saved since
// (catchUpOnPostcodes in lib/places/catch-up.ts).
//
// Needs SUPABASE_SERVICE_ROLE_KEY, because postcode_lookups has no insert
// policy on purpose.

import { lookUpPostcodes, readablePostcodes } from "@/lib/places/catch-up";
import { createAdminClient } from "@/utils/supabase/admin";

const supabase = createAdminClient();

function stop(message) {
    console.error(message);
    process.exit(1);
}

const [locations, leads] = await Promise.all([
    supabase.from("business_locations").select("postal_code"),
    supabase.from("leads").select("postcode"),
]);

if (locations.error) stop(`Could not read the locations: ${locations.error.message}`);
if (leads.error) stop(`Could not read the leads: ${leads.error.message}`);

const { postcodes, unreadable } = readablePostcodes([
    ...(locations.data ?? []).map((row) => row.postal_code),
    ...(leads.data ?? []).map((row) => row.postcode),
]);

console.log(`${postcodes.length} postcodes in use.`);

if (unreadable.length > 0) {
    console.log(`\n${unreadable.length} that aren't full postcodes, left alone:`);
    for (const raw of unreadable) console.log(`  ${raw}`);
}

const run = await lookUpPostcodes(postcodes);

console.log(`\nAsked about ${run.asked}; ${run.learned} looked up.`);

if (run.refused.length > 0) {
    console.log(`\n${run.refused.length} refused, somewhere Promotello isn't yet:`);
    for (const line of run.refused) console.log(`  ${line}`);
}

if (run.missing.length > 0) {
    console.log(`\n${run.missing.length} the service doesn't have (a new postcode can take three months to appear):`);
    for (const postcode of run.missing) console.log(`  ${postcode}`);
}

// Now file everything that was waiting, including rows an earlier run
// already had an answer for.
const [filedLocations, filedLeads] = await Promise.all([
    supabase.rpc("refile_locations"),
    supabase.rpc("refile_leads"),
]);

if (filedLocations.error) stop(`Could not file the locations: ${filedLocations.error.message}`);
if (filedLeads.error) stop(`Could not file the leads: ${filedLeads.error.message}`);

console.log(`\n${filedLocations.data ?? 0} locations and ${filedLeads.data ?? 0} leads filed.`);

const { data: cities } = await supabase.from("cities").select("name, slug").order("name");

console.log(`\n${(cities ?? []).length} cities, which made themselves:`);
for (const city of cities ?? []) console.log(`  ${city.name} (${city.slug})`);

if (run.unavailable.length > 0) {
    console.log(`\n${run.unavailable.length} unanswered, so the service was down. Run this again:`);
    for (const postcode of run.unavailable) console.log(`  ${postcode}`);
    process.exit(1);
}
