# Adding a country

Promotello is in Great Britain. Nothing new should assume that.

This is the shortest honest list of what a second country takes. It is not a
plan to add one — it is the rule that stops the UK being written into places
it would be expensive to get it out of again.

## The rule

**Nothing new assumes the UK.** Concretely:

- A location, a city and a lead all carry a `country` and a `time_zone`.
  Both default to `GB` and `Europe/London`, so nothing has to pass them
  today, but nothing reads them as given either.
- Looking up where an address is goes through `lookupPostcode(country, raw)`
  in `lib/places/index.ts`, which returns the same shape whatever the
  country. One adapter per country, in `lib/places/<country>.ts`.
- Normalising a postcode goes through `normalisePostcode(country, raw)`, and
  through `public.normalise_postcode(raw, country)` in the database. A unit
  test keeps the two in step.
- A time is formatted in the location's `time_zone` via `timeZoneFor()`, or
  in `DEFAULT_TIME_ZONE` where there is no business in context. The string
  `"Europe/London"` is not typed anywhere else.
- Copy says "postcode", "miles" and "£" because we are in the UK, not because
  those are universal. New copy that could have said it in a country-neutral
  way should.

## What a country needs

**An adapter.** `lib/places/<country>.ts`, server only, exporting the same
`lookupPostcode()` result as GB: coordinates, outcode, sector, a **district
code and name**, a ward and a time zone. The district is the important one:
cities make themselves from district codes, so a country whose adapter returns
them gets cities, areas, merging, renaming and the whole cities page with no
further work. The GB equivalent of a district is a council; in the US it is a
county.

Free sources worth evaluating:

| Source                   | Covers                    | Notes                                              |
| ------------------------ | ------------------------- | -------------------------------------------------- |
| postcodes.io             | GB, not NI                | What we use. No key, open data, attribution needed |
| GeoNames postal codes    | Many countries            | Downloads, loaded into Supabase. Attribution needed |
| US Census geocoder       | US                        | Returns the county, which is the district          |
| Nominatim (OpenStreetMap)| Everywhere                | Public server has strict limits — self-host it     |

**A postcode rule.** One regex, or none: some countries have no postcode, and
the model has to file a location without one. That is the case the current
code does not handle — `postcode_lookups` is keyed on a postcode — and it is
the piece of real work in adding, say, Ireland by Eircode or a country with
no codes at all.

**Address fields.** A US address needs a state and a ZIP; an Irish one needs
an Eircode and no county. The address step's fields come from the country, not
from a fixed list.

**Time zones.** Several countries have more than one. The adapter returns the
right one per postcode, and everything that shows a time already reads it from
the location.

**Currency and tax.** `lib/billing.ts` holds one currency. More than one means
Stripe prices per currency and Stripe Tax, and it needs accounting advice
before any code. Billing is the reason adding a country is a business decision
and not an afternoon.

**Words and units.** "Postcode" against "ZIP code", miles against kilometres,
`DD/MM/YYYY` against `MM/DD/YYYY`, and the voice in `docs/VOICE.md` read by
somebody who doesn't live here.

**URLs.** Great Britain stays at the root. Another country gets a prefix —
`/us/offers` — so no existing link moves, and the sitemap splits by country.

**Privacy and terms** per country, and the attribution the new data source
asks for.

**The cities page** gains a country filter, and city slugs are already unique
per country rather than globally, so two countries can both have a
`/offers/cambridge`.

## What it does not need

- New tables. `cities`, `city_districts`, `areas` and `business_locations` are
  already keyed by country.
- Changes to how a location is filed. The model in
  [docs/MULTI-CITY.md](MULTI-CITY.md) is written in terms of districts, not
  councils, and names, not Bristol.
- Reverse geocoding, ever. See
  `20270204090000_the_postcode_is_the_key.sql`.
