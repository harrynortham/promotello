# Towns are sorted by name, not made from councils

4 Dec 2026. **A change to what `docs/UK-WIDE-PLAN.md` built.** Not built yet. Where this and `UK-WIDE-PLAN.md` disagree, this wins; where this is silent, what was built stays.

## Why

The built version makes a city from each council district and merges councils. That fails where one council holds both a city's suburbs and separate towns. South Gloucestershire holds Kingswood (Bristol to anyone who lives there) and Yate (its own town). No merge of councils is right: merge it into Bristol and Yate becomes Bristol; leave it and Kingswood isn't. No free or paid lookup answers "which town am I in" better; it's a judgement, and it's Harry's.

## What is decided

1. **The address form is freehand.** Postcode, address line 1, town or city, area (optional), typed as the business likes. **No filling in from the postcode, no suggestions, no dropdowns.** Their page shows their words straight away.
2. **Harry sorts town names, once per name.** A typed town nobody has sorted goes on a **To sort** list. Harry decides where it belongs: a town or city, or an area of one. Every later business that types the same name in the same council files itself.
3. **A name is sorted per name and council**, because names repeat (Kingswood near Bristol, Kingswood in Surrey). The council comes from the postcode lookup. Nobody sees it.
4. **The postcode lookup files nothing by itself.** It gives coordinates (distance, "near me") and, new, the **built-up area**, **travel-to-work area** and **parish**, which only feed the suggestions on To sort.
5. **Nothing waits on sorting.** An unsorted business has a working page in its own words, shows in every-location listings and distance order, and joins its town's listing when its name is sorted.
6. **"Town or city"** in anything a person reads, never "city" alone. Code and tables keep `city` / `cities`.
7. **Kept from the built version:** `lookupPostcode()` and `postcode_lookups`, the nightly catch-up, `street_private`, time zones, `shown_cities`, aliases and slug history, areas (name matching, possible duplicates, merging), hiding, photos, centre, the audit log, previews before anything moves, decisions A (Northern Ireland refused) and B (past five, "the UK").
8. **Removed:** council districts as the source of a city (`city_districts` and merging or splitting councils), "Says it's in", the 30 km rule (decision F), `suggestAddress()`, pre-filling and area pre-selection by sector.

## The model

**A location holds** what the business typed (postcode, street, town, area), what the lookup found (coordinates, council code and name, built-up area, travel-to-work area, parish, `looked_up_at`), and where it is filed (`city_id`, `area_id`, both null until sorted).

**`town_names (country, name_key, district_code)`** says where a typed town goes: to a town or city (`city_id`), or to an area of one (`city_id` and `area_id`, for people who type their neighbourhood as their town: Clifton → Bristol, area Clifton). It also keeps `example_name` (as first typed), `sorted_by`, `sorted_at`.

**`name_key`** normalises a name: lower case, trimmed, spaces collapsed, punctuation and a leading "the" dropped, "st." and "saint" read as "st". The same rule in TypeScript and SQL, kept in step by a unit test. Areas match by the same rule (reuse the built area matching if it already does this; if not, bring it in line).

**Filing a location**, whenever its town, area or lookup changes:

1. Not looked up yet → unsorted; the catch-up will look it up.
2. Its `(name_key(town), district_code)` has a `town_names` row → filed there.
3. No row → unsorted, and its name is on To sort.
4. Once filed to a town and the name didn't give an area: the typed area matches an area there or becomes a new one, marked new; no typed area → no area.

**Suggestions on To sort**, from the lookups of the businesses with that name, first that applies:

1. A name already sorted in the same built-up area → "Kingswood, in the same built-up area, is in Bristol."
2. The name matches an area of a nearby town or city → "Clifton is already an area of Bristol."
3. A town or city's centre within 10 km → "6 km from Bristol's centre."
4. Otherwise → "A new town: Thornbury. Its own built-up area, 17 km from Bristol."

A suggestion is only a button for Harry. Nothing is filed by a suggestion.

**Leads** are filed by the same names.

## Added after the first draft

Three things decided once the work was under way. Each belongs to a
numbered step below.

**Messy town names** (step 3). The field is freehand and people fill it
the way they write an envelope: "Clifton, Bristol", "Bristol, UK",
"bristol, avon", "Bristol City Centre", a postcode, sometimes their own
business name. Before `name_key`, a typed town is cleaned: trailing
country and county words go ("UK", "United Kingdom", "England",
"Scotland", "Wales", and old counties such as Avon), and so does
anything shaped like a full postcode or an outcode. The lists live once
in TypeScript and once in SQL, held together by a unit test. Filing then
tries each comma-separated part **from the last**, because the last part
of an envelope is the wider place: a part sorted to a town files the
location there, and the part before it becomes the area when the
business left the area field empty, so "Clifton, Bristol" is Bristol,
area Clifton. No part matching means the whole cleaned name goes to To
sort as one name. **Cleaning only decides filing. A business's page
always shows exactly what they typed.**

**A gentle check on the town field** (step 4). Under Town or city, after
they leave the field and never blocking: something postcode-shaped gets
"That looks like a postcode. Which town or city is it in?", and
something matching their own business name gets "That's your business
name. Which town or city are you in?". They can still save either way.

**Sorting in bulk, and the count where it is seen** (step 5). On To
sort: a checkbox per card and a bar that appears when any are ticked
("Put 3 in…", "New town or city for each", "Clear"), drawn from the
mockups' own dark panel and buttons; and "Accept all suggestions" when
two or more cards have one, which previews a line per name and a total
before anything moves, and writes one audit entry per name rather than
one for the lot. Cards are ordered by most businesses first, then
oldest. On `/admin`, a line with the count and the age of the oldest
("4 names to sort, oldest 3 days"), hidden at zero, using the same query
as the nav count so the two cannot disagree.

**Leads.** The table has a postcode and a `city_id` and no typed town,
so there is nothing to file them by name with. Their `city_id` is left
as it is -- no lead moves -- and giving leads a town of their own is its
own piece of work.

## Mockups

`docs/restyle/mockups/`: **188** (towns and cities list, redrawn), **189** (one town or city, redrawn: "Names that go here" replaces councils and "Says it's in"), **190** (postcode check results and confirmations, redrawn), **194** (To sort, new), **195** (one area, new). Build from them; don't approximate. Mockup 191 is the buttons, not this work.

## The work

Check first whether the five UK-wide migrations (`20270507` to `20270511`) are on the live database (`docs/ENVIRONMENTS.md`). Either way, **change them with new migrations, never by editing shipped files.**

**1. Rules.** Rewrite the parts of `docs/MULTI-CITY.md` and `docs/UK-WIDE-PLAN.md` that describe councils as cities, "Says it's in", the 30 km rule and the filled-in form. Mark `UK-WIDE-PLAN.md`'s "What is decided" as replaced by this doc where they differ.

**2. Lookup.** `lib/places/gb.ts` also returns `builtUpArea`, `travelToWorkArea` and `parish` (postcodes.io `bua`, `ttwa`, `parish`, and their codes; pseudo-codes and "unparished area" become null). `postcode_lookups` gains the columns; the catch-up fills them for rows already there.

**3. Database (new migrations).**
- `town_names` as above, readable by everyone, written by platform admins.
- **Keep every location where it is today.** Before dropping anything, write a `town_names` row for each `(name_key(typed town), district_code)` already filed, pointing at its current city. Where one key points at two cities, leave it out and let those locations go to To sort. Then report what landed on To sort.
- Rewrite `file_location()` to the model. It never rejects a location for where it is; the only errors stay: not a postcode, town empty, Northern Ireland.
- Drop `city_districts`, `town_as_given`, `says_its_in_dismissed_at`, and the code paths that create a city from a council. Drop or repurpose the columns that only "Says it's in" used.
- `sort_town_name()`, `move_town_name()`, `unsort_town_name()`, each with a preview returning what would move, platform admin only, written to the audit log.
- Tests with `npm run db:reset`: "Bristol" in BS7 filed; "bristol " the same; "Kingswood" in BS15 unsorted until sorted, then a second one files itself; "Kingswood" in Surrey still unsorted; "Clifton" sorted as an area of Bristol; no lookup → unsorted, then filed by the catch-up; NI refused.

**4. The address step and address page.**
- Remove `suggestAddress()` and everything that fills or suggests (`lib/places/suggest-address.ts`, its calls, the "Filled in from your postcode" line). Town or city and Area are plain text fields.
- Hints: Town or city "The town or city people would say you're in." Area "Your neighbourhood, if people use one. Leave it blank if not."
- On save, look the postcode up and save; if the lookup fails, save anyway.
- Keep "Keep my street address private".
- **The setup flow is being reworked on another branch** (`fix/setup-handle-and-messages`: step 3 "where you are", step 4 opening hours, mockups 174/182 and 192/193). Do this on top of that work once it's merged, or ask Harry first.
- Update `tests/e2e/the-postcode-fills-it-in.spec.ts` (it tests what's being removed: replace it), `filing-a-location.spec.ts` and `business-onboarding.spec.ts`.

**5. The admin, tidied** (mockups 188, 189, 190, 194, 195).
- Nav link renamed **Towns and cities**, with a count of names to sort (new `AdminCounts` key, the same query the page runs).
- **`/admin/cities/to-sort`** (194): one card per unsorted name and council: the name and its variants, businesses and leads with postcodes, the council, the suggestion and its reason. Actions: **Put in <suggestion>**, **It's an area of…**, **Choose another…**, **New town or city** (name editable: "bristol" → "Bristol"). A warning when the same name is sorted elsewhere under another council. Empty state: "Nothing to sort. Every business is in its town or city."
- **`/admin/cities`** (188): counts (towns and cities, names to sort, new areas); "Check a postcode" shows built-up area, travel-to-work area, council and the names sorted around there; the table's second column is "Names that go here"; filters All, With businesses, Hidden; the not-looked-up line under the table.
- **`/admin/cities/<slug>`** (189): name and address; **Names that go here** (typed name with its variants, council, where it goes, count; **Move**, **Unsort**); **Merge into another town or city** (moves its names, areas, businesses and leads); areas with possible duplicates; photos, centre, hide, recent changes. Remove the councils section and "Says it's in".
- **`/admin/cities/<slug>/areas/<area-slug>`** (195): every area name on 189 links here. Name and its `?area=` slug (rename keeps the old name as an alias, shown as removable chips); **How businesses end up here**: each typed area name and variant that matched, old names merged in, and any town name sorted as this area (with Move and Unsort); **Businesses in <area>** (name, street or "Kept private", what their page says, live or not) and a link to the area's leads in the pipeline; **Close names in <town>** with Merge and Not the same; **Merge into another area**; **Move to another town or city** (moves the area, its businesses and leads, with a preview); **Looks right** for a new area; recent changes; a link to the area on the site.
- Postcode check results and confirmations as in 190.
- Remove `lib/cities-admin.ts` code and `tests/e2e/tidying-cities.spec.ts` cases that only served councils and "Says it's in"; add e2e for sorting a name (each action), moving and unsorting a name, merging two towns, and on the area page: renaming, merging into another area, moving to another town or city.

**6. Pages and copy.** A business's page already shows its own words; check it reads `town`, not `town_as_given`. "Town or city" wherever a place is named generically, including the admin. Keep the Bristol sweep.

One pull request per numbered step, `npm run lint` and `npm run test:unit` passing at each, `npm run test:e2e` for 4 and 5. Say which message kinds you chose and why.

## What step 3 left behind

Step 3 dropped `city_districts`, `town_as_given`, `says_its_in_dismissed_at`
and `cities.says_its_in`, as it was meant to, but not "the code paths that
create or read them". Postgres allowed it: a view or a column reference inside
a plpgsql body is not checked until the body runs, so `npm run db:reset`
passed, every unit test passed, and the breakage waited for somebody to press
something.

What was broken, all of it found in step 5 and fixed there:

- **Customer-facing.** `/@handle`, `/businesses/[slug]`, `/offers/[slug]`, the
  stamp-card wallet pass and the dashboard page all selected `town_as_given`.
  A missing column in a `select` is an error, not a null, so those pages
  failed. Fixed by `townToShow()` reading `business_locations.city`, which is
  what the model says it should always have been.
- **`refile_locations()`, `refile_leads()`, `refile_preview()`.** All three
  read `town_as_given`, `city_named()` or `city_for_district()`.
  `rename_city`, `merge_city_into`, both area merges and the nightly cron all
  call them, so renaming a town — the thing the admin is most used for —
  failed on its last statement and took the rename with it.
- **`cities_for_admin()`, `says_its_in()`, `postcode_check()`,
  `merge_city_preview()`, `merge_city_into()`.** All read `city_districts`.
  The towns list could not load at all.
- **The audit line for sorting a name.** Wrong column names, a text key where
  a uuid belongs, and dotted action names the check constraint does not list.
  Nothing had been mis-sorted: the insert is the last statement in each
  function, so it took the transaction with it.
- **No admin read on `business_locations`.** `businesses` has
  `businesses_platform_admin_select`; its addresses never got the same, so To
  sort silently left out every business that was not approved yet.

Two behaviour changes fell out of the fixes, both of them the model working as
intended rather than something chosen here:

- **Renaming a town no longer rewrites what a business typed.** Their page says
  the town they wrote, whatever the town is called now. The sorted name is what
  files them, so nothing needs their words changed.
- ~~**Merging two areas no longer corrects the typed area either.**~~ This was
  wrong, and was a bug in step 5b rather than a change in the model.
  `refile_locations()` only wrote a row when the town or the area had changed,
  and `merge_area_into` moves the area itself, so the guard was false and
  `region` was never written. `file_location()` canonicalises a typed area on
  purpose -- the area field is a choice from a town's areas, not free text --
  and step 5c puts `region` into that comparison. "Larkhal" reads "Larkhall"
  again and stays an alias.

The lesson for the steps after this one: dropping a column is the easy half.
`grep -rn "<name>" lib app components supabase` before the migration is
written, and a function body that reads a dropped thing only announces itself
when somebody presses the button.

## What step 6 found

The copy sweep was the easy half. Two things it turned up:

**A seeded database had no towns in it at all.** Towns used to make
themselves from councils, so `npm run db:reset` produced Bristol for free;
since step 3 a town exists only once somebody has sorted a name, and nothing
sorted one. Every sample business had a working page in its own words and no
listing to be on, which is the model behaving correctly and a useless local
site. The seed now does what somebody would do on To sort and accepts the
obvious suggestion: one town per name per council, named as it was typed. It
writes the `town_names` row and calls `refile_for_town_name` itself, because
`sort_town_name()` asks who is sorting and the service role has no
`auth.uid()`.

That also removed the old second-city dance in `seed-city`, which made a city
from a council and then renamed it: the town is now named as typed from the
start, so there is nothing to rename.

**`sorting-a-name.spec.ts` was deleting the seed's own sorted name.** Its
cleanup took every `town_names` row in Bristol's council, including the one
the seed writes, so any spec that ran after it saw an unsorted Bristol and a
business that would not file. It passed on its own and failed in company,
which is the worst shape a test can have. It now deletes only the keys it
sorted.

The copy itself: "Town or city" wherever a place is named generically, in the
location search (where the detail doubles as the filter, so the string had to
move in three places at once), the admin's headings, labels and aria-labels,
and the lead form. The Bristol sweep still holds -- every mention of Bristol
under `app`, `lib` and `components` is a comment or an example.

## Added after step 6

Two more, both about an edit a business makes itself.

**1. An edit keeps its place when the new postcode cannot be looked up.**
A postcode edit used to unfile the business: `file_location()` sets `city_id`
and `area_id` to null when there is no lookup row, which is right for a brand
new location and wrong for one that was already somewhere. Correcting a
postcode while postcodes.io was down dropped a live shop out of its town's
listing until the nightly catch-up put it back.

Now the filing it had is kept, and the catch-up re-files it properly once the
lookup succeeds. Only the trigger can do this, because only the trigger has the
old row; the signal is `looked_up_at`, which `file_location` leaves null in that
one branch. "Looked up, name not sorted" is a different case and still unfiles,
because nobody has sorted the name they typed.

A street-only edit never looked a postcode up or re-filed -- the trigger's
`changed` test has always ignored `address_line_1` -- and there is now a test
saying so, because it is the kind of thing that stays true by accident.

While doing this: **a business could not change its town at all.**
`validate_business_location()` was never rewritten for the sorted model and
still assigned to `new.town_as_given`. A record field that does not exist is a
runtime error rather than a no-op, but only on the branch that runs it, so
inserts and street edits were fine and changing the town failed with
`record "new" has no field "town_as_given"`. One more thing step 3 left behind,
found four steps later.

**2. A business that moves itself is written down.** Sorting a name is already
in the audit log; a business retyping its town was invisible -- it left one
listing for another and nothing anywhere said so. A `business_moved` line now
records both sides, and the refiling flag keeps an admin's sorting out of it,
since that has its own three actions.

It shows up in three places:

- **"Recent changes"** on the town's page and the area's, both directions,
  because a town losing a shop is the half nobody would otherwise notice. The
  panel replaces the stub of the same name that only linked to the audit log,
  and keeps that link at the bottom.
- **To sort**, under the card: "Pond Life Coffee moved from Fishponds". A card
  like that is not a new shop arriving, it is one that has left a listing, and
  that is worth knowing before putting it back.
- The audit log itself, for everything else.

`moveLine()` in `lib/cities-admin.ts` writes the sentence, including the two
one-sided cases: a business that was never filed has nowhere to have come from
("moved to Bristol"), and one that is unsorted now has nowhere to have gone
("left Bristol, and is waiting to be sorted").
