// Looks up every postcode the database already holds, so that locations
// and leads can be filed by council.
//
//   npm run places:lookup-all              the local database
//   npm run places:fill-live               the live one, after a ship
//
// Reads business_locations and leads, asks the country's adapter about
// every postcode that isn't in postcode_lookups yet, writes the answers,
// and then files everything that was waiting on one.
//
// Safe to run again: it only asks about postcodes it has no answer for,
// so a second run after an outage picks up what the first one missed. The
// daily cron does the same thing for anything saved since
// (catchUpOnPostcodes in lib/places/catch-up.ts).
//
// This is the step that has to be run once by hand after
// 20270508090000 ships, because filing a location needs a postcode looked
// up over the network and a migration cannot do that. Until it runs, every
// location is saved as typed with no city -- which is a state the product
// understands, and not one to leave sitting there.
//
// Needs SUPABASE_SERVICE_ROLE_KEY, because postcode_lookups has no insert
// policy on purpose.
//
// --remote reads the live project's URL and service key from
// .env.production.local and asks you to type the word first, the same way
// db:ship does. It exists so the live database is never reached by
// retyping an --env-file from memory (docs/ENVIRONMENTS.md).

import { createInterface } from "node:readline/promises";
import fs from "node:fs";

const live = process.argv.includes("--remote");

function fromProductionEnv(key) {
    for (const line of fs.readFileSync(".env.production.local", "utf8").split("\n")) {
        const [name, ...rest] = line.trim().split("=");

        if (name === key) return rest.join("=").replace(/^["']|["']$/g, "");
    }

    return null;
}

// Before anything imports a Supabase client: createAdminClient() reads
// these when it is called, so pointing it at the live project means
// setting them first.
if (live) {
    let url;
    let key;

    try {
        url = fromProductionEnv("NEXT_PUBLIC_SUPABASE_URL");
        key = fromProductionEnv("SUPABASE_SERVICE_ROLE_KEY");
    } catch {
        // No such file; the message below says what to do.
    }

    if (!url || !key) {
        console.error(
            [
                "No live project to reach.",
                "",
                ".env.production.local needs NEXT_PUBLIC_SUPABASE_URL and",
                "SUPABASE_SERVICE_ROLE_KEY from the live project's dashboard",
                "(Settings → API). It is gitignored.",
            ].join("\n"),
        );
        process.exit(1);
    }

    process.env.NEXT_PUBLIC_SUPABASE_URL = url;
    process.env.SUPABASE_SERVICE_ROLE_KEY = key;
}

const { lookUpPostcodes, readablePostcodes } = await import("@/lib/places/catch-up");
const { createAdminClient } = await import("@/utils/supabase/admin");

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

// What is waiting, before anything is written. On the live database this
// is the dry run: it says what will happen and nothing has yet.
const [{ count: unfiled }, { count: notLookedUp }, { count: known }] = await Promise.all([
    supabase.from("business_locations").select("id", { count: "exact", head: true }).is("city_id", null),
    supabase.from("business_locations").select("id", { count: "exact", head: true }).is("looked_up_at", null),
    supabase.from("postcode_lookups").select("postcode", { count: "exact", head: true }),
]);

console.log(`\n${live ? "LIVE" : "Local"}: ${process.env.NEXT_PUBLIC_SUPABASE_URL}\n`);
console.log(`${postcodes.length} postcodes in use, ${known ?? 0} already looked up.`);
console.log(`${unfiled ?? 0} locations have no city; ${notLookedUp ?? 0} have never been looked up.`);

if (unreadable.length > 0) {
    console.log(`\n${unreadable.length} that aren't full postcodes, left alone:`);
    for (const raw of unreadable) console.log(`  ${raw}`);
}

if (live) {
    console.log("\nThis is the LIVE database — the one customers use.");
    console.log("It will look those postcodes up and file every location and lead.");
    console.log("Nothing has happened yet.\n");

    const ask = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await ask.question('Type "fill" to do it: ');
    ask.close();

    if (answer.trim().toLowerCase() !== "fill") {
        console.log("\nStopped. Nothing was changed.");
        process.exit(0);
    }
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

const { count: stillUnfiled } = await supabase
    .from("business_locations")
    .select("id", { count: "exact", head: true })
    .is("city_id", null);

const { data: cities } = await supabase.from("cities").select("name, slug").order("name");

console.log(`\n${(cities ?? []).length} cities, which made themselves:`);
for (const city of cities ?? []) console.log(`  ${city.name} (${city.slug})`);

if (stillUnfiled) {
    console.log(
        `\n${stillUnfiled} locations still have no city. Each one is a postcode the service`
        + " does not have, or one that isn't a postcode. They show what the business typed,"
        + " and the daily cron keeps trying.",
    );
}

if (run.unavailable.length > 0) {
    console.log(`\n${run.unavailable.length} unanswered, so the service was down. Run this again:`);
    for (const postcode of run.unavailable) console.log(`  ${postcode}`);
    process.exit(1);
}
