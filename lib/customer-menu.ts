// The four links a customer has in the bar above an offer, a place and
// their own area, and the four tabs at the foot of a phone (mockup 206).
//
// The bar itself, which is what this list is for, says nothing about
// running a place to anybody: there is no field below that could show a
// link to one person and hide it from another, and nothing here reads
// whether the signed-in person has one.
//
// The menu behind the avatar is a different question and lives
// somewhere else: lib/account-menu.ts builds it, from the places that
// person runs (mockup 211, docs/ACCOUNT-MENU.md). Somebody with a place
// sees it there, under their place's name -- never here.
//
// tests/unit/the-customer-header-is-only-the-customer.test.ts fails the
// build if a business word or address appears in the bar, or in the
// menu of somebody who has no place.

export type CustomerRow = {
    label: string;
    href: string;
    // Named by the job rather than the glyph, so the icon set can change
    // without the names becoming lies. customer-header.tsx maps them.
    icon: "home" | "card" | "tag" | "pin";
};

// The four beside the logo on a desktop, and the four tabs at the foot of
// a phone inside the customer area. "Stamp cards" shortens to "Cards" in
// the tabs, where four have to fit across a 390px screen.
//
// "You" used to be a fifth tab pointing at /account. It is a row in the
// menu now ("Your account"), which is what made room for Places.
export const CUSTOMER_LINKS: (CustomerRow & { short: string })[] = [
    { href: "/dashboard", label: "Home", short: "Home", icon: "home" },
    { href: "/dashboard/stamp-cards", label: "Stamp cards", short: "Cards", icon: "card" },
    { href: "/dashboard/offers", label: "Offers", short: "Offers", icon: "tag" },
    { href: "/dashboard/places", label: "Places", short: "Places", icon: "pin" },
];

// Where the logo goes, for everyone (mockup 206). Signed in or out, it
// is the same address.
export const CUSTOMER_HOME = "/me";

// The pages a person has to be signed in to see. Signing out of one of
// these cannot leave them on it, so it sends them to the front page
// instead; signing out of an offer or a place leaves them there, reading
// the same page as anybody else (mockup 206).
export const GATED_PREFIXES = ["/dashboard", "/notifications", "/account", "/stamp-card"];
