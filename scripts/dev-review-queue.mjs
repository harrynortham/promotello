// A few things waiting in the review queue on the local stack, so the
// admin's To review page can be built against something rather than
// an empty state.
//
// They are made the way a real one is -- create_business_with_owner()
// then the ordinary offer insert -- so they land pending through the
// same path a signup takes, rather than by writing approval_status
// directly, which the triggers rightly refuse.
//
// Local only. Run:
//   node --env-file=.env.local scripts/dev-review-queue.mjs
//   node --env-file=.env.local scripts/dev-review-queue.mjs --clean

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

if (!/127\.0\.0\.1|localhost/.test(url)) {
    console.error(`Refusing to run: ${url} is not a local Supabase.`);
    process.exit(1);
}

const service = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
});

const MARK = "[review fixture]";

if (process.argv.includes("--clean")) {
    const { data } = await service.from("businesses").select("id, name").ilike("description", `%${MARK}%`);
    for (const row of data ?? []) {
        await service.from("businesses").delete().eq("id", row.id);
    }
    console.log(`Removed ${data?.length ?? 0}.`);
    process.exit(0);
}

// Signed in as the dev admin, because the RPC assigns ownership to
// whoever calls it.
const asAdmin = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
});

const { error: signInError } = await asAdmin.auth.signInWithPassword({
    email: process.env.DEV_ADMIN_EMAIL,
    password: process.env.DEV_ADMIN_PASSWORD,
});

if (signInError) {
    console.error(signInError.message);
    process.exit(1);
}

const { data: categories } = await service
    .from("categories")
    .select("slug, name")
    .not("parent_id", "is", null)
    .limit(3);

const { data: areas } = await service.from("areas").select("name, cities ( name )").limit(1);
const area = areas?.[0];
const city = Array.isArray(area?.cities) ? area.cities[0] : area?.cities;

const places = [
    { name: "The Wonky Spoon", line1: "14 Cotham Hill", postcode: "BS6 6LF" },
    { name: "Brick Lane Bagels", line1: "8 Gloucester Road", postcode: "BS7 8AA" },
    { name: "Two Doors Down", line1: "31 North Street", postcode: "BS3 1EN" },
];

for (const [index, place] of places.entries()) {
    const category = categories?.[index % (categories?.length || 1)];

    const { data: businessId, error } = await asAdmin.rpc("create_business_with_owner", {
        business_name: place.name,
        business_category: category?.slug,
        business_description: `A made-up place for building the review queue. ${MARK}`,
        business_website_url: null,
        business_contact_email: "nobody@promotello.test",
        location_name: "Main location",
        location_address_line_1: place.line1,
        location_address_line_2: null,
        location_city: city?.name,
        location_region: area?.name,
        location_postal_code: place.postcode,
        location_country_code: "GB",
    });

    if (error) {
        console.error(`${place.name}: ${error.message}`);
        continue;
    }

    // An offer waiting on it, which is the other half of the queue.
    const { error: offerError } = await asAdmin.from("offers").insert({
        business_id: businessId,
        title: `Free coffee at ${place.name}`,
        description: "One per customer, before 11am.",
        kind: "freebie",
        kind_item: "coffee",
        terms: "Each customer can grab it once.",
    });

    console.log(
        `${place.name}: business ${businessId}${offerError ? ` (offer: ${offerError.message.slice(0, 50)})` : " + offer"}`,
    );
}
