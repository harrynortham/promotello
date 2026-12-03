// The three ready-made offers step 5 of setup suggests, by the kind
// of place picked at step 1 (mockups 176, 184, 186 and 187).
//
// Wording from docs/restyle/mockups/onboarding-starter-offers.md.
// It lives here as data so it can be changed without touching the
// screen, which is what that file asks for.
//
// The seven kinds are the buttons on step 1, not the 53 categories a
// business can be listed under: "Something else" covers every trade
// not named -- a dentist, a gym, a garage, a florist -- and takes
// their own words.

export const PLACE_KINDS = [
    "cafe",
    "restaurant",
    "pub",
    "barber",
    "salon",
    "shop",
    "other",
] as const;

export type PlaceKind = (typeof PLACE_KINDS)[number];

type Kind = {
    label: string;
    // The category a place of this kind is listed under. "Something
    // else" has none: the business types its own and the database
    // keeps what they said.
    slug: string | null;
    offers: [string, string, string];
    // The hint in "Or write your own", which follows the kind too.
    placeholder: string;
};

export const PLACE_KIND: Record<PlaceKind, Kind> = {
    cafe: {
        label: "Cafe",
        slug: "cafes-coffee",
        offers: [
            "Free pastry with any coffee",
            "2 for 1 on flat whites before 10",
            "10% off your first visit",
        ],
        placeholder: "Free side with any main",
    },
    restaurant: {
        label: "Restaurant",
        slug: "restaurants",
        offers: [
            "Free starter with any main",
            "2 for 1 on mains, Monday to Wednesday",
            "Free dessert when you book for four",
        ],
        placeholder: "Free side with any main",
    },
    pub: {
        label: "Pub or bar",
        slug: "pubs-bars",
        offers: [
            "2 for 1 on pints before 7",
            "Free bar snack with your first round",
            "10% off food, Sunday to Thursday",
        ],
        placeholder: "Free bar snack with your first round",
    },
    barber: {
        label: "Barber",
        slug: "hair-barbers",
        offers: [
            "£5 off your first cut",
            "Free beard trim with any haircut",
            "10% off before noon on weekdays",
        ],
        placeholder: "£5 off your first cut",
    },
    salon: {
        label: "Salon",
        slug: "beauty-nails",
        offers: [
            "15% off your first appointment",
            "Free treatment with any colour",
            "£10 off when you bring a friend",
        ],
        placeholder: "15% off your first appointment",
    },
    shop: {
        label: "Shop",
        slug: "shopping",
        offers: [
            "10% off your first visit",
            "Free gift when you spend £20",
            "2 for £10 on selected items",
        ],
        placeholder: "10% off your first visit",
    },
    other: {
        label: "Something else",
        slug: null,
        offers: [
            "Free first consultation",
            "10% off your first visit",
            "Bring a friend and you both save £10",
        ],
        placeholder: "Free check-up for new patients",
    },
};

export function isPlaceKind(value: string): value is PlaceKind {
    return (PLACE_KINDS as readonly string[]).includes(value);
}

// Which kind a place already listed under a category counts as, so a
// page we built arrives at step 5 with the right three. Anything not
// one of the six named kinds falls to "Something else", whose offers
// are written to suit any trade.
export function kindForCategory(slug: string | null | undefined): PlaceKind {
    if (!slug) return "other";

    const found = PLACE_KINDS.find((kind) => PLACE_KIND[kind].slug === slug);

    return found ?? "other";
}

export function startersFor(kind: PlaceKind) {
    return PLACE_KIND[kind].offers;
}
