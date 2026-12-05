// The cities page's own shapes.
//
// Everything here is read through a function in the database rather than a
// table, because every number on the page is a count across businesses,
// leads and areas, and fourteen cities each asking five questions of their
// own is how an admin page gets slow before anybody notices
// (20270510090000). Platform admins only, checked inside those functions.

export type AdminCity = {
    id: string;
    country: string;
    name: string;
    slug: string;
    aliases: string[];
    // The sorted names that file a business here, which is what the
    // list's own column shows (mockup 188). A town with none is one
    // nobody has sorted a name into yet.
    names_here: string[];
    hidden: boolean;
    hidden_reason: string | null;
    reviewed_at: string | null;
    created_at: string;
    latitude: number | null;
    longitude: number | null;
    hero_image_url: string | null;
    feature_image_url: string | null;
    live_businesses: number;
    all_businesses: number;
    leads: number;
    areas: number;
    new_areas: number;
};

export type AdminArea = {
    id: string;
    name: string;
    slug: string;
    aliases: string[];
    created_by_business: boolean;
    reviewed_at: string | null;
    businesses: number;
    leads: number;
};

export type TownNameHere = {
    country: string;
    name_key: string;
    example_name: string;
    variants: string[];
    district_code: string;
    district_name: string;
    area_id: string | null;
    area_name: string | null;
    businesses: number;
    sorted_at: string;
};

// The five things the postcode check can say (mockup 190). The first
// four come from the database; "unavailable" is the lookup itself not
// running, which the page knows about and the database cannot.
//
// "nothing_sorted" is not an empty "found": a postcode whose council
// has no sorted names yet is the ordinary state of most of the
// country, and the page says what happens next rather than showing a
// blank.
export type SortedNameNearby = {
    typed: string;
    city_name: string;
    city_slug: string;
    area_name: string | null;
    businesses: number;
};

export type PostcodeCheck = {
    outcome: "found" | "nothing_sorted" | "not_found" | "unsupported" | "unavailable";
    built_up_area: string | null;
    travel_to_work_area: string | null;
    district_code: string | null;
    district_name: string | null;
    sector: string | null;
    names: SortedNameNearby[] | null;
    unsupported_place: string | null;
};

// A city with no live business is not on the site. It is on this page, so
// that one coming can be seen before it arrives.
export function isShown(city: Pick<AdminCity, "hidden" | "live_businesses">) {
    return !city.hidden && city.live_businesses > 0;
}

export type CityFilter = "all" | "new" | "with-businesses" | "hidden";
export type CitySort = "businesses" | "newest" | "name";

export function filterCities(cities: AdminCity[], filter: CityFilter, search: string) {
    const wanted = search.trim().toLowerCase();

    return cities.filter((city) => {
        if (filter === "new" && city.reviewed_at !== null) return false;
        if (filter === "with-businesses" && city.all_businesses === 0) return false;
        if (filter === "hidden" && !city.hidden) return false;

        if (!wanted) return true;

        // Its old names and the names sorted into it, because typing
        // "Kingswood" is how somebody finds the town it files into.
        return [city.name, ...city.aliases, ...city.names_here].some((name) =>
            name.toLowerCase().includes(wanted),
        );
    });
}

export function sortCities(cities: AdminCity[], sort: CitySort) {
    const sorted = [...cities];

    if (sort === "businesses") {
        return sorted.sort(
            (a, b) => b.all_businesses - a.all_businesses || a.name.localeCompare(b.name),
        );
    }

    if (sort === "newest") {
        return sorted.sort((a, b) => b.created_at.localeCompare(a.created_at) || a.name.localeCompare(b.name));
    }

    return sorted.sort((a, b) => a.name.localeCompare(b.name));
}

// What the list says a city is, in one word (mockup 188).
export function cityStatus(city: AdminCity): "Hidden" | "New" | "Reviewed" {
    if (city.hidden) return "Hidden";
    if (city.reviewed_at === null) return "New";
    return "Reviewed";
}

// One area's own page (mockup 195).
export type AdminAreaPage = {
    id: string;
    city_id: string;
    city_name: string;
    city_slug: string;
    name: string;
    slug: string;
    aliases: string[];
    created_by_business: boolean;
    reviewed_at: string | null;
    live_businesses: number;
    all_businesses: number;
    leads: number;
};

// The three ways a business ends up in an area. Only a sorted name can
// be moved or unsorted; the other two are what an alias is for.
export type AreaRoute = {
    typed: string;
    variants: string[];
    kind: "area" | "alias" | "sorted_name";
    name_key: string | null;
    district_code: string | null;
    district_name: string | null;
    businesses: number;
};

export type AreaBusiness = {
    id: string;
    name: string;
    slug: string;
    street: string | null;
    street_private: boolean;
    postcode: string | null;
    says_town: string | null;
    says_area: string | null;
    live: boolean;
};

// "Area, with Bristol as their town" / "Area (an old name)" / "Town,
// sorted as this area" -- the column that says which of the three
// brought them.
export function routeDescription(route: AreaRoute, cityName: string) {
    if (route.kind === "sorted_name") return "Town, sorted as this area";
    if (route.kind === "alias") return "Area (an old name)";

    return `Area, with ${cityName} as their town`;
}

// "Recent changes" on a town's page and an area's: the businesses that
// arrived and the ones that left, by their own edit.
export type RecentMove = {
    at: string;
    business_id: string;
    business_name: string;
    from_city: string | null;
    to_city: string | null;
    from_area: string | null;
    to_area: string | null;
    joined: boolean;
};

// "Pond Life Coffee moved from Fishponds to Staple Hill", and the two
// one-sided versions of it: a business that was not filed anywhere
// before has nowhere to have come from, and one that is unsorted now
// has nowhere to have gone.
export function moveLine(move: RecentMove) {
    const from = move.from_area ?? move.from_city;
    const to = move.to_area ?? move.to_city;

    if (from && to) return `${move.business_name} moved from ${from} to ${to}`;
    if (to) return `${move.business_name} moved to ${to}`;
    if (from) return `${move.business_name} left ${from}, and is waiting to be sorted`;

    return `${move.business_name} moved`;
}
