# Plan: open Promotello to the whole UK, ready for other countries

Version 5, 3 Dec 2026. Version 4 dropped postcode rules and started cities, areas and the cities admin page from scratch. Version 5: the address form fills itself from the postcode and the business can change any of it; what a business says its town is reaches the cities page; businesses without a shopfront can keep their street private; a postcode service outage no longer blocks setup; Bristol is swept out of the copy; the cities page has mockups (188 to 190).

For Claude Code in the promotello repo. The same plan is kept in Harry's Promotello project as `claude/uk-wide-locations-plan.md`; if the two differ, ask which is current.


## Built, 4 Dec 2026

All seven phases, one pull request each, stacked in order:

| Phase | What landed |
| --- | --- |
| 1 | `docs/MULTI-CITY.md` rewritten for this model; `docs/COUNTRIES.md` new; decisions A, B and F settled |
| 2 | `lookupPostcode()`, the postcodes.io adapter, `postcode_lookups`, `npm run places:lookup-all` |
| 3 | `cities`, `city_districts` and `areas` made again; `file_location()`; `shown_cities`; the demo business and the sample data file themselves |
| 4 | Postcode-first address form, `suggestAddress()`, "Keep my street address private", the waitlist narrowed to other countries |
| 5 | `/admin/cities` and `/admin/cities/<slug>` built from mockups 188–190, with previews, confirmations and the audit log |
| 6 | A business's page in its own words, `listPlaces()` past five, Bristol out of the copy, distance order, alias and old-slug links |
| 7 | `timeZoneFor()` and `DEFAULT_TIME_ZONE`; the two schedule functions take a time zone; a test keeps the string out of the code |

Shipping it needs one step the migrations cannot do themselves:

```bash
npm run db:ship            # the five migrations
npm run places:fill-live   # look up live's postcodes, then file everything
```

A migration has no network, so it cannot look a postcode up. Between
those two commands every live location sits as the business typed it with
no city. That is a state the product understands -- their page shows
their own words -- but it is not the answer, so the second command is
part of the ship rather than a follow-up.

What the plan asked for that was deliberately not done, and why:

- **`lib/postcodes.ts`** (Phase 2). The migration that names it was superseded by `20270206090000`; a one-line re-export nothing imports would be dead code, so the attribution lives in `lib/places/gb.ts`.
- **Filling the lead coordinate columns** (Phase 2). `20270206090000` dropped them, with the argument that the same fact beside every row sharing a postcode is storage nothing reads. `postcode_lookups` honours that argument rather than reversing it.
- **A `country` column on `business_locations`** (Phase 3). It has had `country_code` since the table was made.
- **The `is_live` references in `app/q/unavailable/page.tsx`, `new-poster.tsx` and `qr-posters.spec.ts`** (Phase 3). Those are about a *page* being live, not a city.
- **Mockups 174 and 182** (Phase 4) are unchanged in the files. They draw the four fields correctly; the filled-in line and the private checkbox are not in them.
- **One line of mockup 190** (Phase 5): "A business with it can't save its address yet" under an unknown postcode. It can, so the page says so.

## What is decided

> **Replaced where it differs.** `docs/UK-WIDE-SORTING.md` (4 Dec 2026)
> changed how a town or city is decided: towns are sorted by name, not made
> from councils, and the address form is freehand. Items 2, 4, 5 and 8 below
> and decision F are superseded by it. Everything else here still stands.

1. **Promotello is open to every location in Great Britain by default.** A business anywhere in GB can sign up and go live. Nothing a person does or doesn't do in admin can stop that.
2. ~~**A city is a council district.**~~ **Replaced by `UK-WIDE-SORTING.md`:** a town or city is a name somebody sorted, once per name and council. Councils still come from the postcode and nobody sees them.
3. **Cities, areas and the cities page are built from scratch.** The old tables are dropped and made again; the old admin page is deleted, not adapted. All data is demo.
4. ~~**The address form fills itself from the postcode.**~~ **Replaced by `UK-WIDE-SORTING.md`:** the form is freehand. No filling in, no suggestions, no dropdowns. Nobody is told they're wrong or blocked, as before.
5. ~~**...reaches the cities page as "says it's in".**~~ **Replaced by `UK-WIDE-SORTING.md`:** an unsorted name reaches **To sort**, and is sorted once per name and council. A typed town still never creates one by itself.
6. **Area is optional**, as in mockups 174 and 182. A business with no area shows just its town.
7. **A business can keep its street address private** (mobile trades, home businesses). The postcode is still asked for, because it decides the city and area; the page shows the area and town only.
8. **Managing towns and cities** is sorting and tidying, on the cities page, built from mockups 188, 189, 190, 194 and 195 as redrawn by `UK-WIDE-SORTING.md`.
9. **The postcode is the source of truth for where a business is filed.** Coordinates, district and ward come from postcodes.io (free, no key, Ordnance Survey and ONS open data, attribution required). Always look up the postcode. Never reverse geocode coordinates, for the reason given in `20270204090000_the_postcode_is_the_key.sql`.
10. **No paid location service.**
11. **Built so another country is an addition, not a rewrite.** Every location carries a country and a time zone, and geocoding sits behind one function with one adapter per country. Required, not optional.
12. **A city is shown once it has a live business**, unless an admin has hidden it.

## What this means for Bristol and Bath

~~Both are rebuilt from their councils.~~ **Replaced by `UK-WIDE-SORTING.md`:** both are names somebody sorted. A Kingswood business that types "Bristol" is filed under Bristol once "Bristol" is sorted in South Gloucestershire; one that types "Kingswood" is filed wherever Kingswood was sorted, which can be Bristol as an area. Keynsham is its own name in Bath and North East Somerset and goes wherever it is sorted. Areas still come from businesses' own area names.

## Decisions settled (4 Dec 2026)

|     | Decision                                                                                                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A   | **Northern Ireland is refused for now.** A BT postcode gets a field error under Postcode saying Promotello isn't there yet, as the leads import does. postcodes.io does answer BT postcodes (BT1 1AA is Belfast), so this is a licence question and not a data one: `20270204090000_the_postcode_is_the_key.sql` records that NI postcodes are licensed by Land and Property Services rather than open. Refusing is the answer until that is settled. |
| B   | **Past five places, copy says "the UK".** `listPlaces()` names up to five and then stops counting, because a count that grows reads like a database and is stale the moment a new council signs up.               |
| F   | ~~**30 km.**~~ **Withdrawn by `UK-WIDE-SORTING.md`.** Distance cannot tell Kingswood from Yate inside one council, which is the case that mattered. A name is sorted once instead. Distance is still what "near me" and the To sort suggestions use. |

## How to work

- The repo's own rules come first: `CLAUDE.md`, `docs/MULTI-CITY.md` (until Phase 1 rewrites it), `docs/ENVIRONMENTS.md`, `docs/VOICE.md`, `docs/restyle/DESIGN.md` (messages use `Alert` and `AlertFieldError`; a mistake in one field goes under that field; say which kind you chose and why).
- **Where this plan disagrees with the repo about what exists, the repo is right.** Say so and ask.
- **Migrations:** local first with `npm run db:reset`; live only through `npm run db:ship`. Never type `--remote` on a reset. New migration files must sort after the newest one (currently `20270505090000_…`).
- `npm run lint` and `npm run test:unit` pass at the end of every phase. Run `npm run test:e2e` for any phase that changes setup, the address page or the cities page.
- One phase at a time, one branch and one pull request per phase.
- **Build from the mockups, don't approximate them.** Cities page: `docs/restyle/mockups/188-admin-cities-list.html`, `189-admin-city-page.html`, `190-admin-cities-checks-and-confirms.html`. Address step: 174 and 182, with the changes in Phase 4.

## What exists today (checked 3 Dec), all to be replaced

- `cities` (name, slug, `postcode_districts`, `latitude`/`longitude`, `radius_km`, `hero_image_url`, `feature_image_url`, `is_live`) and `areas` (per city), from `20261027090000_cities_and_areas.sql` and `20261027100000_city_geography.sql`. Bristol is seeded with `BS1`–`BS16` and hand-made areas; Bath was added the same way.
- `city_id` and `area_id` point at them from `business_locations`, `leads` and the lead importer's tables; `onboarding_funnel()` filters by `city_id`.
- `validate_business_location()` (trigger, never redefined since) turns city and area names into ids, and rejects a city that doesn't exist, a city that isn't live, an area not in the list, and a postcode outside the city's districts.
- Setup (`app/(business)/business/setup/[businessId]/step-where-when-screen.tsx`, and `steps.tsx`) and the address page (`…/[businessId]/address/address-form.tsx`) use `components/location-fields.tsx` for city and area dropdowns, fed by `getCityOptions()` in `lib/locations.ts`. `postcodeInCity()` in `lib/validation.ts` repeats the district check in the browser. Every location is inserted as "Main location", one per business.
- `normalisePostcode()` (`lib/locations.ts`) and `public.normalise_postcode()` are UK-only.
- `/admin/cities` (`app/admin/cities/page.tsx` and `actions.ts`, linked from `components/admin-nav.tsx`).
- City fields are also read in `lib/cities.ts` (photos, radius, `is_live`), `lib/slugs.ts` (`isLiveCitySegment()`), `lib/geo.ts` and `tests/unit/places.test.ts` (radius), `app/q/unavailable/page.tsx`, `…/posters/new-poster.tsx` and `tests/e2e/qr-posters.spec.ts` (`is_live`). (`isLive` in the dashboard and `lib/billing.ts` is about offers and pages, not cities. Leave it alone.)
- `business_waitlist` and `app/(marketing)/waitlist/` catch businesses in towns Promotello isn't in. `city_interest` does the same for customers.
- **`lib/postcodes.ts` does not exist**, though `20270204090000_the_postcode_is_the_key.sql` says it carries the postcodes.io attribution and fills `leads.latitude`, `longitude` and `ward`. Nothing calls postcodes.io, so those lead columns are never filled.
- Nothing lets a business hide its street address.
- `"Europe/London"` is typed about 96 times across `app/`, `lib/` and the migrations.
- "Bristol" is written into copy people read: `lib/preview-email.ts` (outreach wording "a new site for local businesses in Bristol", and "Bristol" as the fallback town), `app/(marketing)/about/page.tsx` ("We're starting in Bristol, one street at a time"), `app/(marketing)/waitlist/page.tsx` (fallback), `app/admin/sales/import/actions.ts` (fallback city for searches), `app/account/profile/profile-form.tsx` (placeholder). The other mentions are code comments.

## The model

**Lookup.** The postcode is looked up (Phase 2) and the result kept in `postcode_lookups`. The business never types coordinates or a council.

**City**, in order:

1. **What they typed, if it is one of our cities.** The typed town matches a city's name or one of its old names (ignoring case, spacing and punctuation), **and** that city's centre is within 30 km (decision F) of the postcode. A Kingswood café that types "Bristol" is filed under Bristol.
2. **Otherwise, the city that owns the postcode's council**, through `city_districts (country, district_code) → city`. A council no city owns yet gets a new city, named from the council.
3. **If they typed something else** ("Kingswood"), their words are kept on the location as `town_as_given`, shown on their page in place of the city name, and listed on that city's admin page under "Says it's in". The location is still filed by step 2.

**Area** (optional): the area they chose; otherwise an area in the city whose name or old name matches what they typed, ignoring case, spacing and punctuation; otherwise a new area, live straight away and marked new. Left empty, the location has no area.

**Not looked up yet.** When the lookup can't run (postcodes.io down), the location is saved with what they typed, no coordinates, no city or area id, and `looked_up_at` empty. The daily cron retries every such location and files it by the rules above. The business is never held up.

**Re-filing.** Merging cities, merging areas, renaming, or acting on "Says it's in" re-files the affected locations and leads, after showing how many will move.

## Phase 1: rewrite the rules first

- Rewrite `docs/MULTI-CITY.md` for the model above. Replace "Adding a city" with "Tidying a city" (the cities page). **Keep** everything about area ids vs names, city-first filtering, interleaving, naming places and visitor detection. Remove everything about postcode districts, `is_live` and per-city radius. Add that a business's page shows `town_as_given` when it has one.
- Add a short `docs/COUNTRIES.md`: what adding a country takes (an adapter, a postcode rule, address fields, time zones, currency, words and units, URL prefix), and the rule that nothing new assumes the UK.
- Note in `docs/MULTI-CITY.md` the known limit: one location per business ("Main location"). A business with branches in two cities shows under the first. Not changed by this plan.

## Phase 2: one place to look up a postcode

- `lib/places/index.ts`: `lookupPostcode(country, raw)` returns one shape for every country:
  `{ country, postcode, outcode, sector, latitude, longitude, districtCode, districtName, ward, timeZone }` or a typed failure (`invalid`, `not_found`, `unsupported_country`, `unavailable`). `sector` is the outcode plus the first digit of the inward code (`BS7 8`).
- `lib/places/gb.ts`: the postcodes.io adapter. Server only, short timeout, no key. `districtName` cleaned for a first name (", City of" and ", County of" stripped); anything else is fixed by renaming on the cities page. `timeZone` is `Europe/London`. The attribution line ("Contains OS data © Crown copyright and database right; contains Royal Mail data © Royal Mail copyright and database right; contains National Statistics data © Crown copyright and database right") is exported from here and shown in the site footer or terms page.
- `lib/postcodes.ts` (the file the migration names) re-exports the GB adapter, so the migration comment is true.
- `normalisePostcode(country, raw)`, one rule per country. The GB rule is today's regex. `public.normalise_postcode()` gains a country argument with GB as the default, and a unit test keeps the two in step.
- **A cache table, `postcode_lookups`** (`country`, `postcode`, coordinates, outcode, sector, district code and name, ward, time zone, `looked_up_at`). Primary key `(country, postcode)`. Readable by everyone, written only with the service role.
- **`suggestAddress(country, postcode)`**, a server action used by Phase 4: looks up the postcode, writes `postcode_lookups`, and returns `{ town, area, areas }`: the city's display name, the area most used by locations in the same sector (or none), and the city's areas for suggestions. On `unavailable` it returns nothing to fill and says so.
- A script, `npm run places:lookup-all`, that looks up every postcode in `business_locations` and `leads` into `postcode_lookups` (postcodes.io's bulk endpoint, 100 at a time). Phase 3 needs it.
- Fill the leads columns from the same function, as the leads migration intended.
- Unit tests for normalising, sectors, cleaning district names and mapping postcodes.io responses (from saved fixtures, no network).

## Phase 3: new tables, filled from scratch

One migration, then one re-file:

- **Clear the links first.** Set `city_id` and `area_id` to null on `business_locations`, `leads` and the importer's tables. Keep each location's typed `city` and `region` text; they become what the business "typed" when re-filed.
- **Drop `areas` and `cities`** and the old trigger, and create them again:
  - `cities`: `id`, `country` (default `GB`), `name`, `aliases text[]` (old names, still matched), `slug` (unique per country), `slug_history text[]`, `latitude`, `longitude` (set from the first business, editable), `time_zone` (default `Europe/London`), `hero_image_url`, `feature_image_url` (optional), `hidden boolean default false`, `hidden_reason`, `created_automatically boolean`, `reviewed_at` (null means new to admin), `created_at`.
  - `city_districts`: `country`, `district_code`, `district_name`, `city_id`. Primary key `(country, district_code)`.
  - `areas`: `id`, `city_id`, `name`, `slug` (unique per city), `aliases text[]`, `created_by_business boolean`, `reviewed_at`, `created_at`.
  - RLS: readable by everyone; written by platform admins, and by the location trigger for a new city, council or area.
- **`business_locations` gains** `country` (default `GB`), `time_zone` (default `Europe/London`), `town_as_given text`, `street_private boolean not null default false`, `looked_up_at timestamptz`, and `says_its_in_dismissed_at timestamptz` (the admin chose "Leave it"). `city_id` and `area_id` may be null (not looked up yet; no area).
- **New `validate_business_location()`.** On insert, or when the postcode, town or area changes:
  1. Normalise the postcode. Not a postcode for the country → "Enter a full postcode, like BS7 8AA."
  2. Read its row from `postcode_lookups`. **No row:** save as typed, `looked_up_at` null, coordinates and ids null, and stop. (The server action looks it up first, so a missing row means the service was down.)
  3. Copy latitude, longitude and time zone from the lookup; set `looked_up_at`.
  4. City, then area, as in The model. Write `town_as_given` only when the typed town matched no city; clear it otherwise.
  5. Keep writing `city` and `region` as today: `city` is the city's name, `region` the area's name or null.
- **`refile_locations()`**, platform admin only, with a preview function that returns what would move without moving it.
- Drop the "isn't available in this town yet" and "isn't live in … yet" errors. Northern Ireland per decision A (refused).
- **Shown cities:** a view or function, "has at least one live business and isn't hidden", replacing the `is_live` filters in `getLiveCities()` and `isLiveCitySegment()`. Fix the `is_live` references in `app/q/unavailable/page.tsx`, `new-poster.tsx` and `tests/e2e/qr-posters.spec.ts`. Check `onboarding_funnel()` still works against the new `cities`.
- **The daily cron** (`app/api/cron/daily/route.ts`) looks up every location and lead with `looked_up_at` null and re-files them.
- **Fill it:** run `npm run places:lookup-all`, then re-file every location and lead. `supabase/seed.sql` and test fixtures that insert cities or areas are rewritten to insert businesses with postcodes and let cities make themselves.
- Test with `npm run db:reset`: a Bristol postcode (creates Bristol); a Keynsham postcode (creates Bath and North East Somerset); a Kingswood BS15 postcode typed "Bristol" (filed under Bristol); the same postcode typed "Kingswood" (filed under South Gloucestershire, `town_as_given` "Kingswood"); a Leeds postcode typed "Bristol" (too far: filed under Leeds, `town_as_given` "Bristol"); a second Leeds business typing a new area (creates the area); "headingley " after "Headingley" (reused); no area (none); a name matching a city's old name (matched); two councils with the same cleaned name (slug collision); no lookup row (saved, not looked up); a NI postcode (decision A: refused).

## Phase 4: the address step and the address page

Build to mockups 174 (desktop) and 182 (phone), which already have Postcode, Address line 1, Town or city, and Area (optional). The changes:

- **Postcode first.** When it is a full postcode (on blur, or on a short pause after typing), call `suggestAddress()` and fill **Town or city** and **Area**, unless the business has already typed in that field. A field that was filled shows a small line under the pair: "Filled in from your postcode. Change anything that's wrong."
- **Town or city** is a text field with the filled name. Free to change.
- **Area** is a text field with the city's areas as suggestions as you type, so "Headingly" shows "Headingley" before anyone adds a duplicate. Optional. Hint: the neighbourhood people would say.
- **"Keep my street address private"**, a checkbox under Address line 1. Hint: "For mobile and home businesses. Your page shows your area and town, not your street." Address line 1 stays required, because it's for Promotello and for posters' small print, not for the page; when private, it's never shown publicly.
- **Errors** go under the field (`AlertFieldError`): not a postcode, or not supported (decision A: refused). A postcode that isn't found yet (new postcodes can take three months to appear) is **not** an error: say so in a line under the field, leave Town or city and Area for them to fill, and let them carry on. Same when postcodes.io is down. Either way, the location is saved and filed later by the cron.
- Remove the city dropdown from `components/location-fields.tsx`, `postcodeInCity()` and `getCityOptions()`. Remove the waitlist path for GB businesses; keep `business_waitlist` for other countries and `city_interest` for customers.
- **Claimed preview pages:** a business claiming a preview built from a lead gets the lead's postcode, street, town and area already in the form (the lead was looked up in Phase 2), so they only check them.
- Update mockups 174 and 182 to show the filled-in state, the line under the pair and the private checkbox, if Harry wants them changed in the files too.
- E2E: a Bristol business (fields fill, nothing changed); a Kingswood business that changes the town to "Bristol"; a business that types its own town; a typed new area; a near-duplicate area; no area; street kept private (the page shows no street); a bad postcode; postcodes.io unavailable (mocked: setup still finishes).

## Phase 5: the cities page, new

**Delete `app/admin/cities/`** and build the page again at the same address, keeping the nav link. **Build it from mockups 188 (the list), 189 (a city) and 190 (postcode check results and confirmations).** Every change that moves things shows a preview first ("12 businesses and 40 leads will move to Bath") and asks to confirm.

**Cities list (`/admin/cities`, mockup 188)**

- Every city: name, councils, businesses (live / all), leads, areas, created, and a **New** badge until reviewed.
- Counts at the top: cities, new cities, new areas, and **says it's somewhere else** (locations with `town_as_given` not dismissed), each linking to the filtered list.
- Filters: All, New, With businesses, Hidden. Sort by most businesses, newest, A to Z. Search by city name.
- **Postcode check:** type any postcode and see the city and area it lands in and why. The five results are drawn in mockup 190: lands in a city, would make a new city, not found, Northern Ireland not yet (decision A), service unavailable.
- Locations not looked up yet are counted in a line under the list, so an outage that never recovered is visible.

**City page (`/admin/cities/<slug>`, mockup 189)**

- **Name and address:** rename ("Bath and North East Somerset" → "Bath") and change the slug; the old name goes into `aliases`, the old slug into `slug_history` and redirects permanently.
- **Councils in this city:** the councils it owns. **Merge in another city** moves that city's councils, areas, businesses and leads here and deletes it; its slug redirects here, its name becomes an alias. **Split a council out** gives one council back its own city.
- **Says it's in:** each location in this city with `town_as_given`, grouped by what they typed ("2 businesses say Kingswood"). Actions per group:
  - **Make it their area**: becomes (or matches) an area here, and `town_as_given` is cleared.
  - **Rename this city to it**, when every business here says the same.
  - **Leave it**: they keep showing their own words; the group leaves the list (`says_its_in_dismissed_at`).
- **Areas:** name, businesses, leads, old names, new or reviewed. Per area: **rename** (old name kept as an alias), **merge into** (moves everything, keeps the name as an alias), **looks right** (marks reviewed). **Possible duplicates** pairs areas whose names are close, with Merge and Not the same.
- **Photos**, optional; without them the city's pages use a neutral stock photo, never another city's.
- **Centre** for visitor detection, set automatically, movable.
- **Hide** with a reason (mockup 190): off listings, the sitemap and `llms.txt`; businesses keep their pages and can still sign up.
- **Mark reviewed**, which clears the New badge.
- **Recent changes** for this city, linking to the audit log.

**Rules for the page**

- Platform admins only, enforced in the database, not just the page.
- Every change is written to the existing audit log.
- Nothing on it can stop a business signing up or going live.
- Unit tests for duplicate matching, alias matching and slug history; e2e for rename with redirect, merge two cities, split a council out, merge two areas, each "Says it's in" action.

## Phase 6: visitors, pages and copy

- **A business's page** (`/@handle`) shows `town_as_given` when it has one, else the city name; the area when it has one; and the street only when not private. Title, description and structured data follow the same rule. A private street means no street in structured data either.
- **Photos:** `cityPhotos()`: the city's own photos, or a neutral stock photo, never another city's landmark; Promotello's own with no city.
- **Visitor detection:** `nearestCity()` in `lib/geo.ts` uses one radius constant (suggested 15 km). Update `tests/unit/places.test.ts`. `getVisitorContext()` steps otherwise stay, over every shown city. `cityForVisitor()` town matching also matches city and area aliases.
- Add **distance order** wherever listings are shown, from "Use my location" or a postcode the visitor types (same `lookupPostcode()`, nothing stored about the visitor).
- `?area=` links and city URLs match aliases and slug history, so renamed and merged places keep their old links.
- **Sweep "Bristol" out of the copy** listed in "What exists today": the outreach email in `lib/preview-email.ts` names the business's own town or city (the lead's), with no Bristol fallback; About loses "starting in Bristol, one street at a time"; the waitlist and importer lose their Bristol fallback; the profile placeholder uses a neutral example. Comments can stay. Check the email tests and any snapshot that asserts the old wording.
- Copy per decision B: up to five places named, then "the UK". Never "your area"; never a list of cities as where the visitor is.
- `app/sitemap.ts` and `llms.txt` list only shown cities.

## Phase 7: time zones read from the location

- One helper, `timeZoneFor(location | business)`, returning the stored `time_zone`, defaulting to `Europe/London`.
- Replace the typed `"Europe/London"` with the helper, or with a single exported constant `DEFAULT_TIME_ZONE` where there is no business in context (admin pages, the daily cron). Database functions that use `'Europe/London'` read the location's `time_zone`.
- Offer availability (`availabilityLine()` in `lib/schedule.ts`) and the counter schedule (`schedule_days/start/end`) are read in the location's time zone.
- Behaviour for UK businesses does not change, and a unit test proves it.

## Later

- **Branches.** More than one location per business, each filed in its own city. Not in this plan.
- **Adding a country:**
  - An adapter in `lib/places/<country>.ts`, returning a district code and name the same way GB does, so cities keep creating themselves and the cities page works unchanged. Free sources to evaluate: GeoNames postal-code downloads loaded into Supabase (many countries, attribution required), the US Census geocoder (the US equivalent of a council district is the county). OpenStreetMap's public Nominatim server has strict usage limits, so self-host it or use it lightly.
  - The cities page gains a country filter.
  - Postcode rule and address fields per country (US state and ZIP, Irish Eircode, countries with no postcode).
  - Currency and tax: `lib/billing.ts` per currency, Stripe Tax. Needs accounting advice first. Billing is not changed in this plan.
  - Words and units: "postcode" vs "ZIP", miles vs km, date formats, voice.
  - URLs: GB stays at the root; another country gets a prefix (`/us/...`).
  - Privacy terms per country.
