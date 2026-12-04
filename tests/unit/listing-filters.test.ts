import assert from "node:assert/strict";
import { test } from "node:test";

import type { CategoryGroup } from "@/lib/categories";
import {
    areaPhoto,
    areasFrom,
    BUSINESS_PAGE_SIZE,
    byDistanceFrom,
    categoryPageImage,
    citiesWithArea,
    filterBusinesses,
    filterOffers,
    inArea,
    interleaveByCity,
    isInArea,
    kindsFrom,
    MAX_PAGES,
    PAGE_SIZE,
    pageOf,
    parseNear,
    parseOfferSort,
    type ListingBusiness,
    type ListingOffer,
    type ListingPlace,
} from "@/lib/listing-filters";

// Two cities that both have a "City Centre", which is the case these
// functions exist to get right: area names are only unique within a city.
const BRISTOL = "city-bristol";
const BATH = "city-bath";

const places: Record<string, ListingPlace> = {
    bristolCentre: { area: "City Centre", areaId: "a-bs-centre", city: "Bristol", cityId: BRISTOL },
    bristolClifton: { area: "Clifton", areaId: "a-bs-clifton", city: "Bristol", cityId: BRISTOL },
    bathCentre: { area: "City Centre", areaId: "a-ba-centre", city: "Bath", cityId: BATH },
    bathKeynsham: { area: "Keynsham", areaId: "a-ba-keynsham", city: "Bath", cityId: BATH },
    // Saved before areas had ids.
    legacyClifton: { area: "Clifton", areaId: null, city: "Bristol", cityId: BRISTOL },
};

function business(place: ListingPlace, over: Partial<ListingBusiness> = {}): ListingBusiness {
    return {
        ...place,
        id: over.id ?? `b-${place.areaId ?? place.area}`,
        slug: "a-business",
        handle: null,
        name: "A Business",
        description: null,
        logoUrl: null,
        categoryId: "cat-cafes",
        categoryName: "Cafés & coffee",
        createdAt: "2026-01-01T00:00:00.000Z",
        offerCount: 0,
        coverImageUrl: null,
        isSample: false,
        topOffer: null,
        ...over,
    };
}

function offer(place: ListingPlace, over: Partial<ListingOffer> = {}): ListingOffer {
    return {
        id: over.id ?? `o-${place.areaId ?? place.area}`,
        slug: "an-offer",
        title: "Free pastry",
        discount: "Free pastry",
        description: "With any hot drink.",
        availability: "Weekdays",
        expiresAt: "2026-12-01",
        createdAt: "2026-01-01T00:00:00.000Z",
        imageUrl: null,
        categoryId: "cat-cafes",
        categoryName: "Cafés & coffee",
        kind: "freebie",
        redemptionCount: 0,
        maxRedemptions: null,
        ...over,
        business: {
            ...place,
            id: "b-1",
            slug: "a-business",
            name: "A Business",
            logoUrl: null,
            isSample: false,
            ...over.business,
        },
    };
}

const groups: CategoryGroup[] = [
    {
        id: "cat-food",
        parent_id: null,
        slug: "food-drink",
        name: "Food & drink",
        description: null,
        image_url: null,
        sort_order: 1,
        is_active: true,
        subcategories: [
            {
                id: "cat-cafes",
                parent_id: "cat-food",
                slug: "cafes-coffee",
                name: "Cafés & coffee",
                description: null,
                image_url: null,
                sort_order: 1,
                is_active: true,
            },
        ],
    },
];

test("two cities' areas with the same name stay apart", () => {
    const areas = areasFrom([places.bristolCentre, places.bathCentre, places.bathCentre]);

    assert.equal(areas.length, 2, "City Centre should be two areas, not one");

    const bath = areas.find((area) => area.cityId === BATH);
    const bristol = areas.find((area) => area.cityId === BRISTOL);

    assert.equal(bath?.name, "City Centre");
    assert.equal(bath?.cityName, "Bath");
    assert.equal(bath?.count, 2);
    assert.equal(bristol?.count, 1);
});

test("areas come back busiest first", () => {
    const areas = areasFrom([places.bristolClifton, places.bathCentre, places.bathCentre]);
    assert.deepEqual(areas.map((area) => `${area.name}/${area.count}`), ["City Centre/2", "Clifton/1"]);
});

test("a location saved before areas had ids still groups with its own city", () => {
    const areas = areasFrom([places.legacyClifton, places.legacyClifton]);

    assert.equal(areas.length, 1);
    assert.equal(areas[0].id, null);
    assert.equal(areas[0].cityId, BRISTOL);
    assert.equal(areas[0].count, 2);
});

test("a listing is only in its own city's area of that name", () => {
    const [bathCentre] = areasFrom([places.bathCentre]);

    assert.ok(isInArea(places.bathCentre, bathCentre));
    assert.ok(!isInArea(places.bristolCentre, bathCentre), "Bristol's City Centre is a different area");
    assert.ok(!isInArea(places.bathKeynsham, bathCentre));
});

test("citiesWithArea finds every city using an area name", () => {
    const all = [places.bristolCentre, places.bathCentre, places.bathKeynsham];

    assert.equal(citiesWithArea(all, "City Centre").length, 2);
    assert.deepEqual(citiesWithArea(all, "Keynsham"), [BATH]);
    assert.deepEqual(citiesWithArea(all, "Nowhere"), []);
});

test("the ?area= filter narrows by name, and no area means everything", () => {
    assert.ok(inArea(places.bathKeynsham, "Keynsham"));
    assert.ok(!inArea(places.bathKeynsham, "Clifton"));
    assert.ok(inArea(places.bathKeynsham, undefined));
});

test("searching finds a listing by the city it is in", () => {
    const offers = [offer(places.bathKeynsham), offer(places.bristolClifton, { id: "o-2" })];

    assert.deepEqual(filterOffers(offers, groups, { search: "bath" }).map((item) => item.id), ["o-a-ba-keynsham"]);
    assert.deepEqual(filterOffers(offers, groups, { search: "bristol" }).map((item) => item.id), ["o-2"]);
    assert.equal(filterOffers(offers, groups, { search: "keynsham" }).length, 1);
    assert.equal(filterOffers(offers, groups, { search: "wells" }).length, 0);
});

test("businesses are searchable by city too", () => {
    const businesses = [business(places.bathKeynsham), business(places.bristolClifton)];

    assert.equal(filterBusinesses(businesses, groups, { search: "Bath" }).length, 1);
    assert.equal(filterBusinesses(businesses, groups, { search: "Bristol" }).length, 1);
});

test("filtering by area still works inside one city", () => {
    const offers = [offer(places.bathCentre), offer(places.bathKeynsham, { id: "o-2" })];

    assert.deepEqual(filterOffers(offers, groups, { area: "Keynsham" }).map((item) => item.id), ["o-2"]);
});

test("the type filter narrows to one kind of offer", () => {
    const offers = [
        offer(places.bathCentre, { id: "free", kind: "freebie" }),
        offer(places.bathCentre, { id: "half", kind: "percent_off" }),
        offer(places.bathKeynsham, { id: "two-for-one", kind: "two_for_one" }),
    ];

    assert.deepEqual(filterOffers(offers, groups, { kind: "freebie" }).map((item) => item.id), ["free"]);
    assert.deepEqual(filterOffers(offers, groups, { kind: "2-for-1" }).map((item) => item.id), ["two-for-one"]);
});

test("a type nobody recognises shows everything, rather than nothing", () => {
    // A stale or hand-typed link is a full listing, not an empty page.
    const offers = [offer(places.bathCentre, { id: "free" }), offer(places.bathCentre, { id: "half", kind: "percent_off" })];

    assert.equal(filterOffers(offers, groups, { kind: "half-price" }).length, 2);
    assert.equal(filterOffers(offers, groups, { kind: "" }).length, 2);
    assert.equal(filterOffers(offers, groups, {}).length, 2);
    // The escape hatch is not a filter: its slug is null, so it never matches.
    assert.equal(filterOffers(offers, groups, { kind: "other" }).length, 2);
});

test("type, category and area narrow together", () => {
    const offers = [
        offer(places.bathCentre, { id: "cafe-free" }),
        offer(places.bathKeynsham, { id: "keynsham-free" }),
        offer(places.bathCentre, { id: "salon-free", categoryId: "cat-salons" }),
        offer(places.bathCentre, { id: "cafe-percent", kind: "percent_off" }),
    ];

    assert.deepEqual(
        filterOffers(offers, groups, { kind: "freebie", category: "food-drink", area: "City Centre" }).map(
            (item) => item.id,
        ),
        ["cafe-free"],
    );
});

test("the filter offers the types this listing has, and counts them", () => {
    const offers = [
        offer(places.bathCentre, { id: "free-1" }),
        offer(places.bathCentre, { id: "free-2" }),
        offer(places.bathCentre, { id: "percent", kind: "percent_off" }),
        offer(places.bathCentre, { id: "odd", kind: "other" }),
    ];

    // The picker's order, not the busiest first, so the filter doesn't
    // reshuffle as offers come and go. "Something else" is never offered.
    assert.deepEqual(
        kindsFrom(offers).map((item) => [item.slug, item.label, item.count]),
        [
            ["percent-off", "% off", 1],
            ["freebie", "Freebies", 2],
        ],
    );

    assert.deepEqual(kindsFrom([]), []);
    assert.deepEqual(kindsFrom([offer(places.bathCentre, { kind: "other" })]), []);
});

test("a list spanning cities takes one from each in turn", () => {
    // Newest-first across three cities would put all of Bath's first.
    const offers = [
        offer(places.bathCentre, { id: "bath-1" }),
        offer(places.bathKeynsham, { id: "bath-2" }),
        offer(places.bathCentre, { id: "bath-3" }),
        offer(places.bristolClifton, { id: "bristol-1" }),
        offer(places.bristolCentre, { id: "bristol-2" }),
    ];

    const mixed = interleaveByCity(offers, (item) => item.business.cityId);

    assert.deepEqual(mixed.map((item) => item.id), ["bath-1", "bristol-1", "bath-2", "bristol-2", "bath-3"]);
    assert.equal(mixed.length, offers.length, "nothing may be dropped");
});

test("one city's list is left exactly as it is", () => {
    const offers = [offer(places.bathCentre, { id: "a" }), offer(places.bathKeynsham, { id: "b" })];

    assert.deepEqual(
        interleaveByCity(offers, (item) => item.business.cityId).map((item) => item.id),
        ["a", "b"],
    );
});

test("listings with no city still come back", () => {
    const nowhere: ListingPlace = { area: null, areaId: null, city: null, cityId: null };
    const offers = [offer(nowhere, { id: "a" }), offer(places.bathCentre, { id: "b" })];

    assert.equal(interleaveByCity(offers, (item) => item.business.cityId).length, 2);
});

test("a neighbourhood borrows its picture from a business in it", () => {
    const shops = [
        business(places.bristolClifton, { id: "newest", createdAt: "2026-03-01T00:00:00.000Z", coverImageUrl: "/new.jpg" }),
        business(places.bristolClifton, { id: "oldest", createdAt: "2026-01-01T00:00:00.000Z", coverImageUrl: "/old.jpg" }),
    ];

    // The longest-standing one, so a new arrival doesn't change the page.
    assert.equal(areaPhoto(shops), "/old.jpg");
});

test("a business with no picture is passed over, not treated as the answer", () => {
    const shops = [
        business(places.bristolClifton, { id: "oldest", createdAt: "2026-01-01T00:00:00.000Z", coverImageUrl: null }),
        business(places.bristolClifton, { id: "newer", createdAt: "2026-02-01T00:00:00.000Z", coverImageUrl: "/has-one.jpg" }),
    ];

    assert.equal(areaPhoto(shops), "/has-one.jpg");
});

test("a neighbourhood with nothing to show says so, and the caller falls back", () => {
    assert.equal(areaPhoto([]), null);
    assert.equal(areaPhoto([business(places.bristolClifton, { coverImageUrl: null })]), null);
});

test("pageOf shows a screenful at a time and adds up", () => {
    const items = Array.from({ length: 60 }, (_, index) => index);

    const first = pageOf(items, undefined);
    assert.equal(first.shown.length, PAGE_SIZE);
    assert.equal(first.total, 60);
    assert.equal(first.more, PAGE_SIZE * 2);

    const second = pageOf(items, String(first.more));
    assert.equal(second.shown.length, PAGE_SIZE * 2);
    assert.deepEqual(second.shown.slice(0, PAGE_SIZE), first.shown);
    assert.equal(second.more, PAGE_SIZE * 3);

    // The last press shows the rest, and offers no more.
    const third = pageOf(items, String(second.more));
    assert.equal(third.shown.length, 60);
    assert.equal(third.more, null);
    assert.equal(third.capped, false);
});

test("pageOf is not told what to do by the URL", () => {
    const items = Array.from({ length: 500 }, (_, index) => index);

    // Nonsense, negative and zero all mean the first screenful.
    for (const show of [undefined, "", "banana", "-40", "0", "NaN"]) {
        assert.equal(pageOf(items, show).shown.length, PAGE_SIZE, `show=${show}`);
    }

    // Half a screenful rounds up to one, never down to none.
    assert.equal(pageOf(items, "1").shown.length, PAGE_SIZE);
    assert.equal(pageOf(items, "25").shown.length, PAGE_SIZE * 2);

    // And nobody gets the whole catalogue in one page by asking for it.
    const greedy = pageOf(items, "999999");
    assert.equal(greedy.shown.length, MAX_PAGES * PAGE_SIZE);
    assert.equal(greedy.more, null);
    assert.equal(greedy.capped, true);
});

test("pageOf asks for no more than there is", () => {
    const items = [1, 2, 3];
    const page = pageOf(items, undefined);

    assert.deepEqual(page.shown, items);
    assert.equal(page.more, null);
    assert.equal(page.capped, false);
});

test("pageOf counts in whatever screenful it is given", () => {
    const items = Array.from({ length: 40 }, (_, index) => index);
    const first = pageOf(items, undefined, BUSINESS_PAGE_SIZE);

    assert.equal(first.shown.length, BUSINESS_PAGE_SIZE);
    assert.equal(first.more, BUSINESS_PAGE_SIZE * 2);
    assert.equal(first.paged, true);

    // The next press adds one of its own screenfuls, not an offers-sized one.
    const second = pageOf(items, String(first.more), BUSINESS_PAGE_SIZE);
    assert.equal(second.shown.length, BUSINESS_PAGE_SIZE * 2);

    // And a listing that fits says it is not paged.
    assert.equal(pageOf(items.slice(0, 10), undefined, BUSINESS_PAGE_SIZE).paged, false);
    assert.equal(pageOf(items.slice(0, 10), undefined, BUSINESS_PAGE_SIZE).more, null);
});

// The picture at the top of a category page. A subcategory has its own
// when somebody has set one in /admin/categories, and the fallback is the
// parent's rather than a guessed /images/categories/<slug>.jpg: six of
// those files exist, one per top-level group, against forty-four
// subcategories.
test("a category page shows a subcategory's own picture, else its parent's", () => {
    const group = { slug: "things-to-do", image_url: null };

    // No subcategory at all: the group's own page.
    assert.equal(categoryPageImage(group), "/images/categories/things-to-do.jpg");

    // A subcategory with nothing set falls back to the parent, not to
    // /images/categories/activities-experiences.jpg, which is not there.
    assert.equal(
        categoryPageImage(group, { image_url: null }),
        "/images/categories/things-to-do.jpg",
    );

    // And its own once it has one.
    assert.equal(
        categoryPageImage(group, { image_url: "https://cdn.example/abseiling.jpg" }),
        "https://cdn.example/abseiling.jpg",
    );

    // A group with its own uploaded picture still wins over the file.
    assert.equal(
        categoryPageImage({ slug: "things-to-do", image_url: "https://cdn.example/group.jpg" }),
        "https://cdn.example/group.jpg",
    );
});

// Ordering a listing by how near it is. The point comes from the address
// bar -- "Use my location", or a postcode the visitor typed -- and nothing
// about them is stored to work it out (docs/MULTI-CITY.md).
test("a point in the address bar is read, and nonsense in it is not", () => {
    assert.deepEqual(parseNear("51.4545,-2.5879"), { latitude: 51.4545, longitude: -2.5879 });
    assert.deepEqual(parseNear("51.4545, -2.5879"), { latitude: 51.4545, longitude: -2.5879 });
    // A postcode is handed back to be looked up, because that needs the
    // network and this file has none.
    assert.deepEqual(parseNear("BS7 8AA"), { postcode: "BS7 8AA" });
    assert.equal(parseNear(undefined), null);
    assert.equal(parseNear("   "), null);
    // Off the planet, so not a point.
    assert.equal(parseNear("91,0"), null);
    assert.equal(parseNear("0,181"), null);
});

test("nearest first, and anything with no coordinates last", () => {
    const bristol = { latitude: 51.4545, longitude: -2.5879 };
    const items = [
        { id: "far", place: { area: null, areaId: null, city: null, cityId: null, latitude: 53.8, longitude: -1.57 } },
        { id: "unknown", place: { area: null, areaId: null, city: null, cityId: null, latitude: null, longitude: null } },
        { id: "near", place: { area: null, areaId: null, city: null, cityId: null, latitude: 51.46, longitude: -2.59 } },
    ];

    const order = [...items].sort(byDistanceFrom(bristol, (item) => item.place)).map((item) => item.id);

    // Behind the furthest rather than in front of the nearest: a business
    // whose postcode has not been looked up yet is not nearby, it is
    // unknown, and putting it first would be a guess dressed as an answer.
    assert.deepEqual(order, ["near", "far", "unknown"]);
});

test("nearest is only an order when there is somewhere to measure from", () => {
    assert.equal(parseOfferSort("nearest"), "nearest");
    assert.equal(parseOfferSort("sideways"), "newest");
    assert.equal(parseOfferSort(undefined), "newest");
});
