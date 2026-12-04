# Promotello in more than one place

Promotello is open to every town in Great Britain. A business anywhere can
sign up and go live, and the city it is filed under makes itself the first
time somebody there signs up. Nothing anyone does or doesn't do in admin can
stop that.

Read this before changing anything that groups, counts or links by area, or
any copy that names a place.

The change that got us here, and the phases it is being built in, is
[docs/UK-WIDE-PLAN.md](UK-WIDE-PLAN.md). What a second country would take is
[docs/COUNTRIES.md](COUNTRIES.md).

## The model

| Table                | What it holds                                                                 |
| -------------------- | ----------------------------------------------------------------------------- |
| `postcode_lookups`   | One row per postcode we have ever looked up: coordinates, council, ward       |
| `cities`             | Name, old names, slug, slug history, centre, time zone, photos, `hidden`      |
| `town_names`         | Where a typed town goes: `(country, name_key, district_code)` → city, area    |
| `areas`              | The neighbourhoods and towns of one city, each with its own slug and old names |
| `business_locations` | A business's address, resolved to a `city_id` and an `area_id`                |

**A town or city is a name somebody sorted**, not a council. A business
types the town it says it is in, and the first time anybody types a
name in a given council it goes on the **To sort** list at
`/admin/cities/to-sort`. An admin says once where that name belongs --
a town or city of its own, or an area of one -- and every business that
types the same name in the same council files itself from then on.

Councils made a city before (`docs/UK-WIDE-SORTING.md`, 4 Dec 2026, says
why that was changed). One council can hold both a city's suburbs and a
separate town: South Gloucestershire has Kingswood, which is Bristol to
anybody who lives there, and Yate, which is its own town. No merge of
councils is right for both, and no lookup answers it -- it is a
judgement, made once per name.

**A name is sorted per name and council**, because names repeat:
Kingswood near Bristol is not Kingswood in Surrey. The council comes
from the postcode lookup and nobody sees it.

**Nothing waits on sorting.** A business whose town has not been sorted
has a working page in its own words from the moment it saves, shows in
every-location listings and in distance order, and joins its town's
listing when the name is sorted.

**The postcode is the source of truth for where a place is**, not for
what it is called. Coordinates, council, ward, built-up area,
travel-to-work area and parish all come from looking the postcode up — never from reverse geocoding the
coordinates, for the reason set out in
`20270204090000_the_postcode_is_the_key.sql`. `lookupPostcode()` in
`lib/places/index.ts` is the one way to do it, with one adapter per country.

### How a location is filed

`validate_business_location()` runs on insert, and again whenever the
postcode, town or area changes:

1. **Normalise the postcode.** Not a postcode for the country → a field error
   under Postcode.
2. **Read its row from `postcode_lookups`.** No row means the lookup service
   was down when they saved, so the location is saved **as typed**, with
   `looked_up_at` null and no city. The business is never held up; the daily
   cron looks it up and files it later.
3. **Copy coordinates, time zone and the areas** the lookup knows: council,
   ward, built-up area, travel-to-work area and parish. None of them file
   anything by themselves; the last three only feed the suggestions on To
   sort.
4. **Town or city**, by the name they typed:
   - `(name_key(town), district_code)` has a `town_names` row → filed where
     that row says: a town or city, or an area of one. Somebody who types
     their neighbourhood as their town — "Clifton" — is filed under Bristol,
     area Clifton, because that is what the row says.
   - No row → **unsorted**. `city_id` and `area_id` stay null, and the name
     goes on To sort.
5. **Area**, optional, once a town is filed and the name did not already give
   one: the typed area matches an area of that town by the same name rule, or
   becomes a new one, live straight away and marked new. Left empty, the
   location has no area and the page shows just its town.

**`name_key`** is the one rule for comparing names: lower case, trimmed,
spaces collapsed, punctuation and a leading "the" dropped, "st." and "saint"
read as "st". The same rule in TypeScript and SQL, held in step by a unit
test. Areas match by it too.

Nobody is ever told their town is wrong, and no town is ever refused. A town
nobody has sorted **never creates a town or city by itself** — it reaches To
sort and an admin decides.

### What is not UK-wide yet

Northern Ireland. A BT postcode is refused at setup with a "not yet"
message, the same as the leads import does.

postcodes.io will answer a BT postcode — BT1 1AA comes back as Belfast, and
`tests/fixtures/postcodes-io/belfast.json` is that answer — so this is not a
data limit. It is the licence:
`20270204090000_the_postcode_is_the_key.sql` records that NI postcodes are
licensed by Land and Property Services rather than open like the rest, which
is why the leads import refuses them. Until that is settled properly, setup
refuses them the same way, and `lookupPostcode()` returns
`unsupported_country` with the country named so the message can say
"Northern Ireland" rather than "your area".

## The one rule that matters

**Area names are only unique inside a city.** Bristol has a City Centre and
so does Bath. Almost every city does.

So anything that groups, counts, filters or links by area uses the **area's
id**, never its name:

- `areasFrom()` groups by `areaId`, so the two City Centres stay two areas.
- `isInArea()` matches on `areaId`, so a Bath business never counts towards a
  Bristol area.
- An area card or chip links using **its own** `cityId`, not the first
  business that happens to share the name.

The name is for showing people, and when more than one city is on screen it is
always shown **with its city** — a chip reads "City Centre · Bath", a card
reads "Bath · 1 business · 2 offers".

The exception is the address bar. `?area=Clifton` carries a name, because a
readable URL is worth more than a uuid. That only works inside one city, so:

- The **Area** filter is offered only once a city is chosen. Looking at every
  city, the filter offers **cities** instead — which is the choice to make
  first anyway.
- A link that names an area without naming the city it belongs to, or that
  names an area of a different city from the one the visitor has remembered,
  **redirects to the city that has it**: `/offers?area=Keynsham` →
  `/offers/bath?area=Keynsham`. Someone following a shared link gets the
  offers, not an empty list.

`?area=` and city URLs also match **old names and old slugs**, so a city or
area that has been renamed or merged keeps its shared and printed links
working.

## Which cities are shown

A city is shown once it **has at least one live business and isn't hidden**.
There is no switch to flip: the first live business in a town somebody has
sorted puts that town in the location search, the sitemap and `llms.txt`. An admin can hide a
city with a reason, which takes it off those lists — but businesses there keep
their pages and can still sign up.

That replaces the old `is_live` flag, which was how a city was turned on by
hand when cities were made by hand.

## Which city a visitor sees

`getVisitorContext()` in `lib/visitor.ts`, in order:

1. **What they chose.** The `promotello_city` cookie, set by the location
   search, or `all` for every location.
2. **The city whose page they are on.** `/offers/bath` and the other city
   routes render `<RememberCity>`, which writes the cookie. Without it,
   arriving from a search result and tapping "Businesses" in the header — the
   same link on every page — would drop them back to every location.
3. **The town their IP is in**, when exactly one shown city has an area of
   that name — matching the area's old names too. Vercel's
   `x-vercel-ip-city` gives the town, and the town is a better answer than
   distance: Keynsham is nearer Bristol's centre than Bath's, but it belongs
   to Bath and North East Somerset and its businesses are filed under Bath.
4. **The nearest city centre** within one radius, the same for every city
   (`NEAREST_CITY_KM` in `lib/geo.ts`, 15 km). Cities no longer carry their
   own radius: there are too many of them to tune one by one, and a town or
   city is roughly that size anyway.
5. **Every location.** Nothing is said about where they might be.

A **detected** city is never written to the cookie. Only a choice, or a city
URL, is remembered — so someone who travels isn't stuck with the city they
were in last week.

### When we don't know

Steps 4 and 5 leave a visitor with no city, and they are simply shown every
shown city's listings. **Nothing is said to them about where they might be.**

There used to be a strip above the listings naming the town their address
resolved to — "Promotello isn't in Kingston upon Hull yet". It was removed,
because that town is wrong often enough to be worse than silence: it comes
from `x-vercel-ip-city`, a lookup on the address the request arrived on, and
on a mobile network that address belongs to the carrier's gateway rather than
the handset. A visitor in Gibraltar routed through a UK carrier was told they
were in Hull. There is no server-side fix — the coordinates come from the
same lookup, so they agree with the wrong answer.

The town is still read, but only to match a city's own areas (see step 3),
where being wrong costs nothing: an unrecognised town just falls through to
the next step. It is never shown.

"Promotello isn't in your town yet" is also gone as a thing we could say,
because it is no longer true anywhere in Great Britain.

Someone who wants a particular city picks it in the location search, which is
on every listing page, and that choice is remembered. Someone who wants to be
placed exactly uses **"Use my location"** in that search, which asks the
browser and is accurate to the street — or types a postcode, which is looked
up the same way a business's is and stored about nobody.

### The merged list

"Everywhere" still works, and it has to, because it's what crawlers and
first-time visitors see. Two things keep it honest:

- **Every card names its city**, so nothing is ambiguous.
- **`interleaveByCity()` takes one listing from each city in turn.**
  Everything is newest-first, so without it the city that joined most recently
  fills the entire first screen — with Bath seeded last, a visitor's first ten
  cards were ten Bath businesses. An explicit sort the visitor asked for
  ("Ending soon", "Most popular") is left alone, because that order is the
  answer to their question.

## Naming the place in copy

`placeName(city)` in `lib/cities.ts` gives the name to use:

- a city is showing → that city, "Bath"
- no city, one shown → that city, "Bristol"
- no city, several → `listPlaces()`: "Bristol and Bath", and past five
  places, **"the UK"**

That last step is the one thing many cities changed. A count that grows —
"Bristol, Bath and 212 more places" — reads like a database, and it is stale
the moment a business in a new town signs up. Past five, copy says where
Promotello is in the only way that stays true: across the UK.

It always reads correctly after a preposition — "offers in X", "across X" —
and is **never** used possessively, because a list can't take an apostrophe.
Copy that wants "Bristol's local businesses" asks `placeIsOneCity()` first
and uses "Local businesses in Bristol and Bath" otherwise.

Never write "your area". It tells a visitor nothing, and it is what every one
of these sentences said before a second city existed.

**And never treat a list of cities as somewhere a visitor is.** "Offers across
Bristol, Bath and London" is true of the page and false of the reader. The
headings on the merged pages drop the place entirely — "Offers from local
businesses", "Local businesses" — and the location search
is how they narrow it. `placeName()` is still right for anything that
describes the *page*, which is why the titles keep it.

**No city is the one we are starting in.** Copy that named Bristol as where
Promotello is — the About page, the outreach email, the waitlist, the profile
placeholder — now names the reader's own town or no town at all.

### Titles and descriptions

`generateMetadata` can't see the cookie, so the pages that work a city out
from the visitor — `/offers`, `/businesses`, `/explore`, `/categories/<cat>` —
describe their **canonical** self, which is every location: "Offers across the
UK". The heading below then names the city the visitor is actually seeing.
That is deliberate: the canonical URL covers every city, so its title should
too.

The city's own pages — `/offers/bath`, `/categories/food-drink/bath` — take
the city from the URL and say so in the title.

## A business's own page

`/@handle` shows, in this order of preference:

- the town the business typed (`business_locations.city`), which it always
  has: it is what they wrote, shown whether or not the name has been sorted
- the area, when it has one
- the street, **only when the business hasn't kept it private**

"Keep my street address private" is for mobile trades and home businesses.
Address line 1 is still required — Promotello needs it, and posters' small
print uses it — but it is never shown publicly, and never appears in the
structured data either. Title, description and structured data all follow the
same three rules as the page.

## Photos

Three cases, in `cityPhotos()`:

- the city has its own photos → use them
- the city has none → a neutral stock photo, never another city's landmark
- no city (every location) → Promotello's own photos

Most cities will never have their own photos, and that is fine: with cities
making themselves there is no moment at which somebody is asked to add one.
The stock photo says nothing false. Photos are worth adding for a city we are
selling into.

## What a city costs in search

`cityPaths()` in `app/sitemap.ts` lists a city's `/offers`, `/businesses`,
`/explore` and six category pages — nine URLs — **only once the city has at
least one business**, which is now the same condition as being shown at all.
Area and subcategory pages are listed only where there is something on them,
and empty ones are `noindex`. `llms.txt` names the shown cities and links each
one's pages.

## Tidying a city

Areas are made by businesses signing up and towns are made by somebody
sorting a name, so the cities page at `/admin/cities` is **sorting and
tidying**. Nothing on it can stop a business signing up or going live: an
unsorted business has a working page in its own words from the moment it
saves. Sorting only decides which listing it joins.

What it is for:

- **Renaming.** "Bath and North East Somerset" → "Bath". The old name becomes
  an alias, so it still matches what a business types; the old slug goes into
  `slug_history` and redirects permanently.
- **Sorting a name**, on To sort: where a typed town belongs, decided once
  per name and council. A town or city of its own, an area of an existing
  one, or a name of a town already sorted.
- **Moving or unsorting a name** that was sorted wrongly. Both show what
  would move before they move it.
- **Merging two towns or cities**, when one is really part of another in
  everyone's head. Its names, areas, businesses and leads move; its slug
  redirects; its name becomes an alias.
- **Areas:** rename, merge, mark reviewed, and the possible duplicates that
  come of letting businesses type their own ("Headingly" next to
  "Headingley").
- **Photos and the centre**, both optional.
- **Hiding** a city, with a reason.
- **The postcode check:** type any postcode and see its council, built-up
  area and travel-to-work area, and the names already sorted around there.

Every change that moves things **shows how many first** — "12 businesses and
40 leads will move to Bath" — and asks to confirm. Every change is written to
the audit log. Platform admins only, enforced in the database and not just on
the page.

## Testing it

Most of the rules are pure functions, and they are unit tested with no
database and no browser:

```bash
npm run test:unit        # tests/unit/*.test.ts, via node --test
```

`tests/unit/listing-filters.test.ts` covers the area-id rules — two cities
sharing an area name, legacy locations with no area id, searching by city.
`tests/unit/places.test.ts` covers naming places and matching a town.
`tests/unit/postcodes.test.ts` covers normalising, sectors, cleaning council
names and reading postcodes.io's answers, from saved fixtures and no network.

The end-to-end rules need a second city, and now they get one for free: seed
two businesses with postcodes in two councils, and sorting their two names
makes the two towns.
`tests/e2e/multi-city.spec.ts` skips itself when fewer than two cities are
shown.

`npm run places:lookup-all` fills `postcode_lookups` for every postcode
already in `business_locations` and `leads`, 100 at a time, and then files
them. A fresh `npm run db:reset` needs it before locations can be filed,
and `npm run db:seed` runs it for you.

On the live database the same step is `npm run places:fill-live`, which
says what is waiting and asks you to type **fill** first
(docs/ENVIRONMENTS.md). It has to be run once after a migration that
files locations by postcode ships, because a migration has no network and
so cannot look a postcode up. Until it runs, every location shows what
the business typed and has no city -- which is a state the product
understands, and not one to leave sitting there.

### What to look at by hand

With two cities seeded, at 375px as well as on a desktop:

| Page          | Should be true                                                                  |
| ------------- | ------------------------------------------------------------------------------- |
| `/`           | Hero names the city or none; the explore block lists **cities**, not mixed areas |
| `/offers`     | Filter offers **Location**; cards name their city; no "your area" anywhere       |
| `/offers/bath`| Filter offers **Area**, Bath's only; heading and title both say Bath             |
| `/explore`    | Each chip and card names its city; two City Centres, not one                     |
| `/categories` | Counts change when the city changes, and match the category page you land on     |
| `/businesses` | Same as `/offers`                                                                |

And the journeys that are easy to get wrong:

- Open `/offers/bath` in a fresh browser, then use the **header** links. The
  city should follow you.
- Follow `/offers?area=<an area of the other city>`. It should land you in that
  city with the filter applied, not on an empty list.
- Open `/offers` in a fresh browser with no location headers. The heading
  should name no city, nothing should claim to know where you are, and the
  first few cards should not all be from the same city.
- Rename a city, then follow its old URL. It should redirect, not 404.

## Decisions worth knowing

- **An unknown city or area answers 200, not 404.** The city is looked up
  inside the streaming boundary. Resolving it earlier would put the answer in
  the prerendered shell, and a city added later would keep answering "not
  found" until that shell was rebuilt — which is much worse, now that a city
  appears the moment a business signs up. The not-found page renders correctly
  and is `noindex`, so nothing indexes it. (Tried and reverted: moving the
  lookup above the boundary made `/explore/bath` 404 for minutes after Bath
  went live.)
- **One location per business.** Every business gets exactly one location,
  inserted as "Main location". A business with branches in two cities is shown
  under the first one only. This plan does not change that; branches are their
  own piece of work, and `business_locations` is already a table of many rows
  per business so that they can be.
- **A typed town is never refused and never creates a town by itself.** Both
  halves matter. Refusing it would mean telling a business its own address is
  wrong. Letting it create one would mean "Kingswood", "kingswood" and
  "Kingswood, Bristol" as three towns within a week -- which is what `name_key`
  and sorting once per name are for.
- **No distance rule decides a town.** A typed town used to be believed when
  the city's centre was within 30 km (decision F). Distance cannot tell
  Kingswood from Yate inside one council, which is the case that mattered, so
  the judgement is made once per name instead. Distance is still what
  "near me" and the suggestions on To sort use.
- **No reverse geocoding.** Coordinates to a place name is a different,
  worse answer than postcode to a place name, and we have the postcode.
- **No paid location service.** postcodes.io is free, needs no key, and is
  Ordnance Survey and ONS open data. It requires attribution, which
  `lib/places/gb.ts` exports and the footer shows. Northern Ireland is the
  unfinished corner of that: the service answers for it, the licence is the
  open question, and refusing is the answer until somebody settles it.
- **`?area=` across two cities that both have that name** can't be resolved,
  so the listing stays as it is and each card names its city. The UI never
  generates such a link.
