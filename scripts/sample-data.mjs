// Sample businesses and offers for demos before launch.
//
//   node --env-file=.env.local --import ./scripts/register-alias.mjs scripts/sample-data.mjs seed      # add them
//   node --env-file=.env.local --import ./scripts/register-alias.mjs scripts/sample-data.mjs seed --reset   # replace them
//   node --env-file=.env.local --import ./scripts/register-alias.mjs scripts/sample-data.mjs remove    # delete them
//
// A second city, to check that the customer pages adapt to more than one
// place. This one adds the city and its areas as well as the businesses,
// and takes all three away again:
//
//   node --env-file=.env.local --import ./scripts/register-alias.mjs scripts/sample-data.mjs seed-city bath
//   node --env-file=.env.local --import ./scripts/register-alias.mjs scripts/sample-data.mjs remove-city bath
//
// `remove` deletes every sample business, including another city's, but
// leaves the city and its areas; `remove-city` is the one that tidies those.
//
// Every sample business has is_sample = true: it's left out of the sitemap,
// marked noindex, and removed by `remove`. Needs SUPABASE_SERVICE_ROLE_KEY.

import { randomBytes } from "node:crypto";

import { createClient } from "@supabase/supabase-js";

import { catchUpOnPostcodes } from "@/lib/places/catch-up";
import { placeKey } from "@/lib/places/similar";
import sharp from "sharp";

import { guessKind } from "../lib/offer-kinds.ts";
import { availabilityLine } from "../lib/schedule.ts";
import { sampleBusinesses } from "./sample-data/businesses.mjs";
import { bathBusinesses, bathCity } from "./sample-data/bath.mjs";
import { downloadUnsplashPhoto } from "./sample-data/unsplash.mjs";
import { CARD_COLOUR_NAMES, CARD_PALETTE } from "../lib/card-design.ts";

// Unsplash can change a photo's licence at any time, and one that has
// gone is not a reason to abandon a seed — it used to take the whole
// run down, which matters now that npm run db:reset depends on this.
// The business simply arrives without that picture.
// A photo when there is no photograph: a flat warm colour, made here.
// Not a pretty picture, and not meant to be -- it is the difference
// between a card that is drawn as designed and a card with a hole in
// it. Seeded data that looks wrong teaches the wrong thing about the
// product.
async function madeUpPhoto(seed) {
    const sharp = (await import("sharp")).default;

    // The same offer gets the same colour run to run, so a re-seed does
    // not shuffle the look of the site.
    const hash = [...String(seed ?? "")].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7);

    return sharp({
        create: {
            width: 1200,
            height: 750,
            channels: 3,
            background: { r: 190 + (hash % 40), g: 150 + (hash % 50), b: 110 + (hash % 60) },
        },
    })
        .jpeg({ quality: 72 })
        .toBuffer();
}

async function photoOrNothing(photoId, options) {
    try {
        return await downloadUnsplashPhoto(photoId, options);
    } catch (error) {
        console.warn(`  (no photo: ${error.message})`);
        return null;
    }
}

const SAMPLE_OWNER_EMAIL = "sample-owner@example.com";

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } },
);

// The days, times and audience the offer carries, and the line built
// from them — the same one the form would have written.
function availabilityFieldsFor(offer) {
    const parts = {
        days: offer.days ?? null,
        from: offer.from ?? null,
        until: offer.until ?? null,
        audience: offer.audience ?? "everyone",
    };

    return {
        availability: availabilityLine(parts),
        available_days: parts.days,
        available_from: parts.from,
        available_until: parts.until,
        audience: parts.audience,
    };
}

function kindFieldsFor(discount) {
    const guess = guessKind(discount);

    return {
        kind: guess.kind,
        kind_value: guess.value,
        kind_quantity: guess.quantity,
        kind_item: guess.item,
    };
}

function check(result, what) {
    if (result.error) {
        throw new Error(`${what}: ${result.error.message}`);
    }

    return result.data;
}

function slugify(text) {
    return text
        .toLowerCase()
        .replace(/£/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 60);
}

function initials(name) {
    return name
        .split(/\s+/)
        .filter((word) => /^[a-z0-9]/i.test(word) && word.toLowerCase() !== "the")
        .slice(0, 2)
        .map((word) => word[0].toUpperCase())
        .join("");
}

function addDays(days) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return date.toISOString().slice(0, 10);
}

async function renderLogo(name, { color, accent }) {
    const svg = `
        <svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
            <rect width="512" height="512" rx="112" fill="${color}"/>
            <circle cx="256" cy="256" r="178" fill="none" stroke="${accent}" stroke-opacity="0.35" stroke-width="6"/>
            <text x="256" y="300" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif"
                font-size="168" font-weight="700" letter-spacing="-4" fill="${accent}">${initials(name)}</text>
        </svg>`;

    return sharp(Buffer.from(svg)).png().toBuffer();
}

async function upload(bucket, path, buffer, contentType) {
    check(
        await supabase.storage.from(bucket).upload(path, buffer, { contentType, upsert: true }),
        `upload ${bucket}/${path}`,
    );

    return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

// Sample businesses are typed with real postcodes, and a location is
// filed by its postcode (20270508090000). Nothing is looked up at insert
// time, so the seed looks the new postcodes up and files them, which is
// what makes the cities exist.
// Sorting the names the sample businesses typed, which is what makes
// the towns exist.
//
// They used to make themselves from the council of the first business
// there. Since 20270513090000 a town is a name somebody sorted, so a
// seeded database had no towns at all: every sample business had a
// working page in its own words and nothing to be listed under, and 13
// of the multi-city tests skipped for want of a second place.
//
// So the seed does what somebody would do on To sort, and accepts the
// obvious suggestion: one town per name per council, named as it was
// typed. sort_town_name() is not used, because it asks who is sorting
// and the service role has no auth.uid(); the row and the re-filing
// are its two halves.
async function sortSampleTowns() {
    const { data: waiting } = await supabase
        .from("business_locations")
        .select("city, postal_code")
        .is("city_id", null)
        .not("city", "is", null);

    const typed = (waiting ?? []).filter((row) => (row.city ?? "").trim());

    if (typed.length === 0) return 0;

    const { data: lookups } = await supabase
        .from("postcode_lookups")
        .select("postcode, district_code")
        .in("postcode", [...new Set(typed.map((row) => row.postal_code))]);

    const districtOf = new Map((lookups ?? []).map((row) => [row.postcode, row.district_code]));
    const names = new Map();

    for (const row of typed) {
        const district = districtOf.get(row.postal_code);

        if (!district) continue;

        const key = placeKey(row.city);

        if (!key) continue;

        names.set(`${key}::${district}`, {
            key,
            district,
            name: row.city.trim(),
        });
    }

    for (const one of names.values()) {
        const slug = one.name
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "");

        let { data: city } = await supabase
            .from("cities")
            .select("id")
            .ilike("name", one.name)
            .maybeSingle();

        if (!city) {
            city = check(
                await supabase.from("cities").insert({ name: one.name, slug }).select("id").single(),
                `make ${one.name}`,
            );
        }

        check(
            await supabase.from("town_names").upsert(
                {
                    country: "GB",
                    name_key: one.key,
                    district_code: one.district,
                    city_id: city.id,
                    example_name: one.name,
                },
                { onConflict: "country,name_key,district_code" },
            ),
            `sort ${one.name}`,
        );

        check(
            await supabase.rpc("refile_for_town_name", {
                in_country: "GB",
                in_name_key: one.key,
                in_district_code: one.district,
            }),
            `file what typed ${one.name}`,
        );
    }

    console.log(
        `Sorted ${names.size} ${names.size === 1 ? "name" : "names"}, so their towns exist.`,
    );

    return names.size;
}

async function lookUpAndFile() {
    const run = await catchUpOnPostcodes();

    console.log(
        `\nLooked up ${run.learned} postcodes; filed ${run.locationsFiled} locations and ${run.leadsFiled} leads.`,
    );

    if (run.unavailable > 0) {
        console.log(
            `${run.unavailable} postcodes went unanswered, so postcodes.io was unreachable.`
            + " Those businesses show what they typed until the daily cron files them.",
        );
    }

    return run;
}

// Files everything again, for when a city has been renamed underneath its
// businesses.
async function refile() {
    check(await supabase.rpc("refile_locations"), "file the locations again");
}

async function getSampleOwner() {
    const { users } = check(await supabase.auth.admin.listUsers({ perPage: 1000 }), "list users");
    const existing = users.find((user) => user.email === SAMPLE_OWNER_EMAIL);

    if (existing) {
        return existing.id;
    }

    const { user } = check(
        await supabase.auth.admin.createUser({
            email: SAMPLE_OWNER_EMAIL,
            password: randomBytes(24).toString("base64url"),
            email_confirm: true,
            user_metadata: { full_name: "Promotello sample data" },
        }),
        "create sample owner",
    );

    return user.id;
}

// Creates one sample business, in the city it's given: the business row,
// its owner, a placeholder Pro subscription, its location, hours, logo,
// stampCard card and offers. `index` only spreads the offer expiry dates.
async function createSampleBusiness({ sample, index, cityName, categoryIds, ownerId }) {
    let offers = 0;
    const gallery = [];

    const categoryId = categoryIds[sample.category];

    if (!categoryId) {
        throw new Error(`Unknown category "${sample.category}" for ${sample.name}`);
    }

    const business = check(
        await supabase
            .from("businesses")
            .insert({
                name: sample.name,
                category_id: categoryId,
                description: sample.description,
                website_url: sample.website_url ?? null,
                approval_status: "approved",
                created_by: ownerId,
                is_sample: true,
            })
            .select("id")
            .single(),
        `create ${sample.name}`,
    );

    check(
        await supabase.from("business_members").insert({ business_id: business.id, user_id: ownerId, role: "owner" }),
        `owner for ${sample.name}`,
    );

    // Placeholder Pro subscription so the business can show several offers.
    check(
        await supabase.from("subscriptions").insert({
            business_id: business.id,
            stripe_subscription_id: `sub_sample_${business.id}`,
            stripe_customer_id: `cus_sample_${business.id}`,
            status: "active",
        }),
        `subscription for ${sample.name}`,
    );

    check(
        await supabase.from("business_locations").insert({
            business_id: business.id,
            name: "Main location",
            address_line_1: sample.street,
            city: cityName,
            region: sample.area.region,
            postal_code: sample.area.postal_code,
            country_code: "GB",
            latitude: sample.area.latitude,
            longitude: sample.area.longitude,
        }),
        `location for ${sample.name}`,
    );

    check(
        await supabase.from("business_hours").insert(
            sample.hours.map((times, day) => ({
                business_id: business.id,
                day_of_week: day,
                is_closed: times === null,
                opens_at: times?.[0] ?? null,
                closes_at: times?.[1] ?? null,
            })),
        ),
        `hours for ${sample.name}`,
    );

    const logoUrl = await upload(
        "business-logos",
        `${business.id}/logo-sample.png`,
        await renderLogo(sample.name, sample.logo),
        "image/png",
    );

    check(
        await supabase.from("businesses").update({ logo_url: logoUrl }).eq("id", business.id),
        `logo for ${sample.name}`,
    );

    if (sample.stampCard) {
        check(
            await supabase.from("stamp_card_programs").insert({
                business_id: business.id,
                stamps_required: sample.stampCard.stampsRequired,
                reward: sample.stampCard.reward,
                terms: "One stamp per visit.",
            }),
            `stamp card for ${sample.name}`,
        );
    }

    // The first offer photograph that arrives becomes the business's
    // cover as well. A real business uploads its own, and these have
    // none of their own to upload — but leaving the column null is not
    // a harmless simplification: three e2e specs borrow a cover from
    // whatever business already has one, and with every sample business
    // null they read null and crash on it.
    let coverUrl = null;

    for (const [offerIndex, offer] of sample.offers.entries()) {
        const slug = `${slugify(offer.title)}-${randomBytes(3).toString("hex")}`;
        // Every offer gets a photo, even when Unsplash will not give
        // us one. The download fails on a rate limit or an evening with
        // no network, and it used to fail quietly to null -- so a
        // re-seed could leave a run of offers as plain tiles beside
        // the ones that got theirs, which is not what a business will
        // be looking at.
        const photo =
            (await photoOrNothing(offer.photo)) ?? (await madeUpPhoto(offer.discount));

        const imageUrl = await upload(
            "offer-images",
            `${business.id}/sample-${slug}.jpg`,
            photo,
            "image/jpeg",
        );

        coverUrl ??= imageUrl;
        // The same picture again, in the bucket the gallery reads, so
        // a sample page has photos without a second trip to Unsplash.
        gallery.push(photo);

        check(
            await supabase.from("offers").insert({
                business_id: business.id,
                created_by: ownerId,
                slug,
                title: offer.title,
                discount: offer.discount,
                // The type read back out of the headline, by the same
                // rules the migration's backfill used, so re-seeding
                // doesn't produce a table of "Something else".
                ...kindFieldsFor(offer.discount),
                description: offer.description,
                ...availabilityFieldsFor(offer),
                // Spread expiry dates so "ending soon" has something to show.
                expires_at: addDays(21 + ((index * 7 + offerIndex * 31) % 120)),
                terms: "One per customer. Show your Promotello code before paying. Can't be combined with other offers.",
                max_redemptions: offer.maxRedemptions ?? null,
                redemption_count: 0,
                image_url: imageUrl,
                approval_status: "approved",
            }),
            `offer "${offer.title}"`,
        );

        offers += 1;
    }

    if (coverUrl) {
        check(
            await supabase.from("businesses").update({ cover_image_url: coverUrl }).eq("id", business.id),
            `cover for ${sample.name}`,
        );
    }

    await fillTheirPage({ business, sample, index, gallery, ownerId });

    console.log(`✓ ${sample.name} (${sample.area.region}, ${cityName}, ${sample.offers.length} ${sample.offers.length === 1 ? "offer" : "offers"})`);

    return offers;
}


// Which of the link rows belong to which kind of place.
const EATS = new Set([
    "cafes-coffee",
    "bakeries",
    "restaurants",
    "pubs-bars",
    "ice-cream-desserts",
]);

const BOOKS_AHEAD = new Set([
    "restaurants",
    "hair-barbers",
    "beauty-nails",
    "yoga-wellbeing",
    "activities-experiences",
    "cinema-theatre",
    "hotels-bnbs",
    "pet-care",
    "fitness-sport",
]);

// Everything else a place's page can carry (mockups 212 and 213), so
// a seeded page is a full one rather than a name and two offers.
// Without this the only way to see a finished page was to fill one in
// by hand, and the states that only show up on a full page -- the
// cover, the notice, the link rows, the photo strip -- went unseen.
//
// The gallery is made from the offer photographs already downloaded:
// the same pictures, in the bucket the photo strip reads. The first of
// them is the cover (20270415090000), and cover_position puts the
// crop a third of the way down, which is where a shopfront usually is.
async function fillTheirPage({ business, sample, index, gallery, ownerId }) {
    const slug = slugify(sample.name);
    const handle = slug.replace(/-/g, "");

    check(
        await supabase
            .from("businesses")
            .update({
                bio_tagline: sample.tagline ?? null,
                bio_accent: CARD_PALETTE[CARD_COLOUR_NAMES[index % CARD_COLOUR_NAMES.length]],
                phone: sample.phone ?? "0117 496 0123",
                whatsapp: sample.whatsapp ?? "447700900123",
                // Only where the row makes sense: a bookshop with a
                // "Menu" row is a page nobody would have made.
                menu_url: sample.menuUrl ?? (EATS.has(sample.category) ? `https://example.com/${handle}/menu` : null),
                booking_url:
                    sample.bookingUrl ??
                    (BOOKS_AHEAD.has(sample.category) ? `https://example.com/${handle}/book` : null),
                google_review_url: `https://g.page/r/sample-${handle}/review`,
                instagram_url: `https://instagram.com/${handle}`,
                facebook_url: `https://facebook.com/${handle}`,
                tiktok_url: `https://tiktok.com/@${handle}`,
                // A notice is a thing that is true this week, so only
                // the odd one has one -- a page where every business
                // has a notice up teaches the wrong thing about them.
                ...(index % 5 === 0
                    ? {
                          bio_notice: sample.notice ?? "Closed this Thursday for a private party. Back Friday at 7.",
                          bio_notice_until: addDays(6),
                      }
                    : {}),
            })
            .eq("id", business.id),
        `page details for ${sample.name}`,
    );

    for (const [photoIndex, photo] of gallery.entries()) {
        const path = `${business.id}/photo-sample-${photoIndex}.jpg`;

        await upload("business-logos", path, photo, "image/jpeg");

        check(
            await supabase.from("business_photos").insert({
                business_id: business.id,
                storage_path: path,
                caption: photoIndex === 0 ? `Inside ${sample.name}` : null,
                sort_order: photoIndex,
                cover_position: photoIndex === 0 ? 30 : 50,
                created_by: ownerId,
            }),
            `photo ${photoIndex + 1} for ${sample.name}`,
        );
    }

    const links = sample.links ?? [
        { label: "Gift vouchers", url: `https://example.com/${handle}/vouchers` },
    ];

    check(
        await supabase.from("bio_links").insert(
            links.map((link, position) => ({
                business_id: business.id,
                label: link.label,
                url: link.url,
                position,
            })),
        ),
        `links for ${sample.name}`,
    );
}

// `supabase db reset` ends by restarting the containers, and npm runs
// this the moment it returns. PostgREST comes back before its schema
// cache does, and answers the first query with "Could not query the
// database for the schema cache. Retrying." — so a reset that rebuilt
// the database perfectly well would still exit 1 with the seed undone,
// and the fix was to run `npm run db:seed` again by hand.
//
// It is ready within a second or two. Waiting for it here keeps
// `db:reset` the one command the docs promise it is.
async function waitForTheSchemaCache() {
    const give_up_after = 30_000;
    const started = Date.now();

    for (;;) {
        const { error } = await supabase.from("businesses").select("is_sample").limit(1);

        if (!error) return;

        // Anything else is a real problem — a missing column, the wrong
        // database — and saying so now is better than after 30 seconds.
        if (!/schema cache/i.test(error.message)) {
            throw new Error(`is_sample column (run the sample_businesses migration): ${error.message}`);
        }

        if (Date.now() - started > give_up_after) {
            throw new Error(`the database never finished starting: ${error.message}`);
        }

        await new Promise((resolve) => setTimeout(resolve, 500));
    }
}

async function seed({ reset }) {
    await waitForTheSchemaCache();

    const existing = check(
        await supabase.from("businesses").select("id").eq("is_sample", true),
        "find sample businesses",
    );

    if (existing.length > 0) {
        if (!reset) {
            console.log(`${existing.length} sample businesses already exist. Use "seed --reset" to replace them.`);
            return;
        }

        await remove();
    }

    const categories = check(await supabase.from("categories").select("id, slug"), "load categories (run the categories migration)");
    const categoryIds = Object.fromEntries(categories.map((category) => [category.slug, category.id]));
    const ownerId = await getSampleOwner();

    let offerCount = 0;

    for (const [index, sample] of sampleBusinesses.entries()) {
        offerCount += await createSampleBusiness({ sample, index, cityName: "Bristol", categoryIds, ownerId });
    }

    // A logo and a cover can only be uploaded once the business has an
    // id, so both arrive as an update — and an update to a live business
    // leaves a trace for an admin to read (20261230090000). Thirty-eight
    // of those, from shops nobody edited, bury the queue that exists to
    // show what real businesses changed. The trace is right; seeding
    // being mistaken for editing is not.
    const seeded = check(
        await supabase.from("businesses").select("id").eq("is_sample", true),
        "find sample businesses to tidy after",
    );

    if (seeded.length > 0) {
        check(
            await supabase
                .from("business_edits")
                .delete()
                .in("business_id", seeded.map((row) => row.id)),
            "clear the edit traces seeding left",
        );
    }

    console.log(`\nAdded ${sampleBusinesses.length} sample businesses and ${offerCount} offers.`);

    // Their towns do not exist until the names they typed are sorted:
    // the postcodes are looked up first, because a name is sorted per
    // council and the council comes from the postcode.
    await lookUpAndFile();
    await sortSampleTowns();
}

async function removeFolder(bucket, folder) {
    const files = check(await supabase.storage.from(bucket).list(folder, { limit: 1000 }), `list ${bucket}/${folder}`);

    if (files.length > 0) {
        check(
            await supabase.storage.from(bucket).remove(files.map((file) => `${folder}/${file.name}`)),
            `remove ${bucket}/${folder}`,
        );
    }
}

async function remove() {
    const businesses = check(
        await supabase.from("businesses").select("id, name").eq("is_sample", true),
        "find sample businesses",
    );

    for (const business of businesses) {
        await removeFolder("business-logos", business.id);
        await removeFolder("offer-images", business.id);
        // Offers, locations, hours, members and subscriptions cascade.
        check(await supabase.from("businesses").delete().eq("id", business.id), `delete ${business.name}`);
    }

    const { users } = check(await supabase.auth.admin.listUsers({ perPage: 1000 }), "list users");
    const owner = users.find((user) => user.email === SAMPLE_OWNER_EMAIL);

    if (owner) {
        const others = check(
            await supabase.from("businesses").select("id").eq("created_by", owner.id),
            "check sample owner",
        );

        if (others.length === 0) {
            check(await supabase.auth.admin.deleteUser(owner.id), "delete sample owner");
        }
    }

    console.log(`Removed ${businesses.length} sample businesses.`);
}

// ---------------------------------------------------------------------------
// A second city, for checking that the customer pages adapt
// ---------------------------------------------------------------------------

// Fixtures keyed by city slug. Bristol isn't here: it already exists, with
// its own areas, and the plain `seed` command fills it.
const extraCities = {
    bath: { city: bathCity, businesses: bathBusinesses },
};

function fixtureFor(slug) {
    const fixture = extraCities[slug];

    if (!fixture) {
        throw new Error(`No fixture for "${slug}". Try: ${Object.keys(extraCities).join(", ")}`);
    }

    return fixture;
}

// Adds a second city's sample businesses, then tidies the city they made.
//
// Nothing here inserts a city. The businesses are typed with their own
// postcodes and towns, and filing them makes the council's city -- "Bath
// and North East Somerset" from BA1, BA2 and BS31 -- exactly as a real
// business signing up would (20270508090000).
//
// What the seed then does by hand is what an admin does on the cities page:
// renames it to Bath, keeping the council's name as an alias, and adds the
// three empty areas that no business would ever create.
//
// Safe to run twice: the businesses are matched by name on the way out, and
// the rename is idempotent.
async function seedCity(slug) {
    const { city, businesses } = fixtureFor(slug);

    const categories = check(await supabase.from("categories").select("id, slug"), "load categories");
    const categoryIds = Object.fromEntries(categories.map((category) => [category.slug, category.id]));
    const ownerId = await getSampleOwner();

    let offerCount = 0;

    for (const [index, sample] of businesses.entries()) {
        offerCount += await createSampleBusiness({ sample, index, cityName: city.name, categoryIds, ownerId });
    }

    console.log(`\nAdded ${businesses.length} sample businesses and ${offerCount} offers typed as ${city.name}.`);

    await lookUpAndFile();

    // The town their name was sorted into, found by its own name:
    // sortSampleTowns names it exactly as the businesses typed it, so
    // there is no council name to find it by and nothing to rename.
    // That dance was the old model -- a city made itself from a council
    // and was called "Bath and North East Somerset" until somebody
    // fixed it (20270513090000 removed it).
    await sortSampleTowns();

    const made = check(
        await supabase
            .from("cities")
            .select("id, name, slug, aliases")
            .eq("name", city.name)
            .maybeSingle(),
        `look for ${city.name}`,
    );

    if (!made) {
        throw new Error(
            `No town was made for ${city.name}. Did the postcodes look up?`
            + " Try npm run places:lookup-all, then this again.",
        );
    }

    if (made.slug !== city.slug) {
        check(
            await supabase
                .from("cities")
                .update({ slug: city.slug, reviewed_at: new Date().toISOString() })
                .eq("id", made.id),
            `give ${city.name} the slug ${city.slug}`,
        );
    }

    // Areas with nothing in them, which is a case the customer pages have
    // to handle and which businesses never produce.
    const haveAreas = check(
        await supabase.from("areas").select("slug").eq("city_id", made.id),
        `areas in ${city.name}`,
    ).map((area) => area.slug);

    const empty = city.areas
        .map((name) => ({ city_id: made.id, name, slug: slugify(name), created_by_business: false }))
        .filter((area) => !haveAreas.includes(area.slug));

    if (empty.length > 0) {
        check(await supabase.from("areas").insert(empty), `empty areas for ${city.name}`);
    }

    console.log(`✓ ${city.name} has ${haveAreas.length + empty.length} areas (${empty.length} with nothing in them).`);

    // The businesses were filed before the rename, so their city column
    // still says the council's name.
    await refile();
}

// Takes the city back out again: its sample businesses first, then the
// city, which its areas and councils cascade from. Only ever deletes
// sample businesses, so a real one that signed up in the meantime stops
// the city being removed.
async function removeCity(slug) {
    const { city } = fixtureFor(slug);

    const found = check(
        await supabase.from("cities").select("id").eq("slug", city.slug).maybeSingle(),
        `look for ${city.name}`,
    );

    if (!found) {
        console.log(`${city.name} isn't in the database.`);
        return;
    }

    const locations = check(
        await supabase
            .from("business_locations")
            .select("business_id, businesses!inner ( id, name, is_sample )")
            .eq("city_id", found.id),
        `businesses in ${city.name}`,
    );

    const real = locations.filter((location) => !location.businesses.is_sample);

    if (real.length > 0) {
        throw new Error(
            `${city.name} has ${real.length} business(es) that aren't sample data (${real
                .map((location) => location.businesses.name)
                .join(", ")}). Nothing removed.`,
        );
    }

    for (const location of locations) {
        await removeFolder("business-logos", location.businesses.id);
        await removeFolder("offer-images", location.businesses.id);
        // Offers, locations, hours, members and subscriptions cascade.
        check(
            await supabase.from("businesses").delete().eq("id", location.businesses.id),
            `delete ${location.businesses.name}`,
        );
    }

    // Areas and the city's councils cascade with it (20270508090000).
    check(await supabase.from("cities").delete().eq("id", found.id), `delete ${city.name}`);

    console.log(`Removed ${city.name}, its areas and ${locations.length} sample businesses.`);
}

const [command] = process.argv.slice(2);

// npm run db:reset calls this with --local-only, which refuses to seed
// anything but a database on this machine. The script reads whatever
// .env.local points at, and the day that points at the live project is
// the day a reset would fill the real directory with sample shops.
if (process.argv.includes("--local-only")) {
    const host = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://nowhere").hostname;

    if (host !== "127.0.0.1" && host !== "localhost") {
        console.error(
            `Refusing to seed ${host}: --local-only means a database on this machine.\n` +
            "Check NEXT_PUBLIC_SUPABASE_URL in .env.local.",
        );
        process.exit(1);
    }
}

try {
    if (command === "seed") {
        await seed({ reset: process.argv.includes("--reset") });
    } else if (command === "remove") {
        await remove();
    } else if (command === "seed-city") {
        await seedCity(process.argv[3]);
    } else if (command === "remove-city") {
        await removeCity(process.argv[3]);
    } else {
        console.log("Usage: node --env-file=.env.local --import ./scripts/register-alias.mjs scripts/sample-data.mjs <seed [--reset] | remove | seed-city <slug> | remove-city <slug>>");
        process.exitCode = 1;
    }
} catch (error) {
    console.error(`\nFailed: ${error.message}`);
    process.exitCode = 1;
}
