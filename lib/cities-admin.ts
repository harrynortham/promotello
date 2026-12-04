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
    councils: string[];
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
    says_its_in: number;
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

export type SaysItsIn = {
    town: string;
    businesses: number;
    is_already_an_area: boolean;
    every_business_here: boolean;
    examples: { name: string; postcode: string | null; area: string | null }[];
};

// The five things the postcode check can say (mockup 190). The first four
// come from the database; "unavailable" is the lookup itself not running,
// which the page knows about and the database cannot.
export type PostcodeCheck = {
    outcome: "found" | "would_make_a_city" | "not_found" | "unsupported" | "unavailable";
    city_id: string | null;
    city_slug: string | null;
    city_name: string | null;
    district_code: string | null;
    district_name: string | null;
    area_name: string | null;
    sector: string | null;
    businesses_in_sector: number | null;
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

        // Its old names too, because searching for the council's name is
        // how somebody finds a city they renamed last week.
        return [city.name, ...city.aliases, ...city.councils].some((name) =>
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
