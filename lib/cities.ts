import { cacheLife, cacheTag } from "next/cache";

import { listPlaces } from "@/lib/places/names";
import { placeKey } from "@/lib/places/similar";
import { createPublicClient } from "@/utils/supabase/public";

// The cities the customer pages show. Listing pages show every shown city
// by default, and one city when it's added to the URL: /offers/bristol,
// /businesses/bristol, /explore/bristol, /categories/<category>/bristol.
//
// "Shown" is a city with at least one live business that isn't hidden --
// public.shown_cities decides, not a flag somebody switches
// (20270508090000). So a city appears the moment a business there goes
// live, and there is no moment at which anybody has to remember.

export type City = { id: string; slug: string; name: string };

export type Place = City & {
    areas: string[];
    // Area name to its slug, for /explore/<city>/<area>.
    areaSlugs: Record<string, string>;
    // An old area name, by place key, to what it is called now. A renamed
    // or merged area keeps its links working: ?area=Larkhal still finds
    // Larkhall (docs/MULTI-CITY.md).
    areaWasCalled: Record<string, string>;
    latitude: number | null;
    longitude: number | null;
    // Old names and old slugs, so a renamed or merged place keeps its
    // links and still matches what a business or a visitor types.
    aliases: string[];
    slugHistory: string[];
    heroImageUrl: string | null;
    featureImageUrl: string | null;
};

export async function getLiveCities(): Promise<Place[]> {
    "use cache";
    cacheLife("minutes");
    cacheTag("cities");

    const { data } = await createPublicClient()
        .from("shown_cities")
        .select(
            "id, slug, name, latitude, longitude, aliases, slug_history, hero_image_url, feature_image_url, areas ( name, slug, aliases )",
        )
        .order("name");

    return (data ?? []).map((city) => ({
        id: city.id,
        slug: city.slug,
        name: city.name,
        areas: (city.areas ?? [])
            .map((area) => area.name)
            .sort((a, b) => a.localeCompare(b)),
        areaSlugs: Object.fromEntries((city.areas ?? []).map((area) => [area.name, area.slug])),
        areaWasCalled: Object.fromEntries(
            (city.areas ?? []).flatMap((area) =>
                ((area.aliases ?? []) as string[]).flatMap((alias) => {
                    const key = placeKey(alias);

                    return key ? [[key, area.name] as const] : [];
                }),
            ),
        ),
        latitude: city.latitude,
        longitude: city.longitude,
        aliases: city.aliases ?? [],
        slugHistory: city.slug_history ?? [],
        heroImageUrl: city.hero_image_url,
        featureImageUrl: city.feature_image_url,
    }));
}

export async function getLiveCity(slug: string): Promise<City | null> {
    const city = (await getLiveCities()).find((item) => item.slug === slug);
    return city ? { id: city.id, slug: city.slug, name: city.name } : null;
}

// What an area is called now, given any name it has ever answered to, or
// null if this city has no such area. Case, spacing and punctuation are
// not differences, so a link typed by hand still works.
export function areaNameFor(place: Pick<Place, "areas" | "areaWasCalled">, typed: string | undefined) {
    const key = placeKey(typed);

    if (!key) return null;

    return place.areas.find((name) => placeKey(name) === key) ?? place.areaWasCalled[key] ?? null;
}

// An area's own page, e.g. /explore/bristol/gloucester-road.
export function areaPath(place: Pick<Place, "slug" | "areaSlugs">, areaName: string) {
    // areaSlugs can be missing from city data cached before it existed.
    const slug = place.areaSlugs?.[areaName];
    return slug ? `/explore/${place.slug}/${slug}` : null;
}

// How to name "where" in copy: the city being shown, or every live city when
// no city is chosen. Always reads correctly after a preposition ("offers in
// X", "across X"). It is never a possessive, because a list cannot take
// one — copy that wants "Bristol's" asks placeIsOneCity() first.
export { listPlaces };

export async function placeName(city: City | null) {
    if (city) return city.name;
    return listPlaces((await getLiveCities()).map((item) => item.name));
}

// Whether "where" is a single place, so copy can use its name possessively
// ("Bristol's local businesses") instead of a list ("Bristol and Bath's").
export async function placeIsOneCity(city: City | null) {
    return Boolean(city) || (await getLiveCities()).length === 1;
}

// Photos for a city's pages. With no city chosen and only one shown city,
// that city's photos are used; with several there is no one city's photo to
// borrow, so the pages fall back to Promotello's own.
export async function cityPhotosFor(city: City | null) {
    const cities = await getLiveCities();
    const place = cities.find((item) => item.id === city?.id) ?? (cities.length === 1 ? cities[0] : null);
    return cityPhotos(place);
}

// Promotello's own photos, for pages that aren't about any one city.
const sitePhotos = {
    hero: "/images/home/hero.jpg",
    heroAlt: "Local businesses",
    feature: "/images/home/harbourside.jpg",
    featureAlt: "Local shops and cafés",
};

// A city that hasn't had photos added yet. Deliberately not Promotello's own
// photos, which are of a particular place: a stock street scene says nothing
// false about a city, a landmark from somewhere else does.
const unphotographed = {
    hero: "/images/categories/food-drink.jpg",
    feature: "/images/categories/shopping.jpg",
};

// Photos for a city's pages, with general ones for cities that have none.
export function cityPhotos(place: Pick<Place, "name" | "heroImageUrl" | "featureImageUrl"> | null) {
    if (!place) return sitePhotos;

    return {
        hero: place.heroImageUrl ?? unphotographed.hero,
        heroAlt: `Local businesses in ${place.name}`,
        feature: place.featureImageUrl ?? unphotographed.feature,
        featureAlt: `Out and about in ${place.name}`,
    };
}
