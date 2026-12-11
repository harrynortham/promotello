// Who sees what in the menu behind the avatar.
//
// docs/ACCOUNT-MENU.md is the spec and says why this is a file of its
// own: the menu looks like one component and is really five, and every
// time it was built inline the cases that were not the author's own
// account went wrong. A pure function can be read in one sitting and
// tested without a browser.
//
// Drawn in docs/restyle/mockups/211-avatar-menu-everywhere.html, which
// replaces 123. One menu now, behind the avatar on the marketing
// pages, an offer's page, a place's page and the customer area: what
// is in it is decided by the person, never by the page. The business
// dashboard keeps its own.

export type MenuShop = {
    id: string;
    name: string;
    handle: string | null;
    // Not reached our queue yet: no description, address or hours.
    // queue_business_if_ready() decides this, not us.
    stillSettingUp: boolean;
    // Anything other than "owner" is somebody on the team.
    role: string;
};

// Everything the menu is allowed to know. One field: a person is what
// they run, and nothing about the page they are reading gets in here.
export type MenuReader = {
    shops: MenuShop[];
    // A platform admin's way into /admin. Not a situation like the
    // five below -- it is a capability, and the only door to /admin
    // from a page that is not the admin area, which carries no header
    // of its own. The row only links; /admin enforces access.
    isAdmin?: boolean;
};

// Named by the job rather than the glyph, so the set can change
// without the names becoming lies. The component maps them to 211's
// own drawings.
export type MenuIcon =
    | "home"
    | "card"
    | "tag"
    | "places"
    | "bell"
    | "account"
    | "help"
    | "dashboard"
    | "page"
    | "scan"
    | "admin";

export type MenuRow = {
    label: string;
    href: string;
    icon: MenuIcon;
    // Under the label: the address a page is at, or how many places
    // the list is holding back.
    note?: string;
    // Beside it, as a pill: where a place has got to.
    state?: "live" | "settingUp";
    // What's new carries the unread count.
    unread?: boolean;
};

export type MenuGroup = {
    label?: string;
    rows: MenuRow[];
    // A line under the rows that is not a link: why the rest of this
    // group is missing. Only somebody on a team has one.
    note?: string;
};

// Where the one button in the marketing header points, which is the
// same answer the menu's first row gives: the place if there is one,
// the chooser if there are several, their own area if there is none.
export function dashboardFor(shops: MenuShop[]) {
    if (shops.length === 0) {
        return { label: "My stamp cards and offers", href: "/dashboard" };
    }

    if (shops.length === 1) {
        const [shop] = shops;

        return shop.stillSettingUp
            ? { label: "Finish setting up", href: `/business/setup/${shop.id}` }
            : { label: "Go to my dashboard", href: `/business/${shop.id}` };
    }

    return { label: "Go to my dashboard", href: "/business/dashboard" };
}

// Their page, for "View my page". Only with exactly one place: with
// several there is no "my page" to open, and guessing is worse than
// leaving it out.
export function myPageFor(shops: MenuShop[]) {
    if (shops.length !== 1) return null;

    return shops[0].handle ? `/@${shops[0].handle}` : null;
}

const owns = (shop: MenuShop) => shop.role === "owner";

// How many places the menu names before it stops and points at the
// full list instead.
//
// Two, and only when there are two: with three or more it names one
// and sends the rest behind the link. Naming two of twenty-one is a
// list that has stopped being a list, and on a phone every row here
// pushes Your account and Sign out nearer the bottom of the screen.
export const MOST_SHOPS_SHOWN = 2;
export const SHOPS_SHOWN_WHEN_MANY = 1;

// What the address is called when it is shown to somebody, which is
// how it is printed on a poster and in the page editor: no scheme and
// no www.
export const handleNote = (handle: string) => `promotello.com/@${handle}`;

// Their own things. Everybody gets these, whether they run a place or
// not -- an owner is a customer somewhere else, and before 211 a
// signed-in customer on the marketing pages had no row to /dashboard
// at all.
const CUSTOMER_ROWS: MenuRow[] = [
    { label: "Home", href: "/dashboard", icon: "home" },
    { label: "Stamp cards", href: "/dashboard/stamp-cards", icon: "card" },
    { label: "Offers", href: "/dashboard/offers", icon: "tag" },
    { label: "Places", href: "/dashboard/places", icon: "places" },
    { label: "What's new", href: "/notifications", icon: "bell", unread: true },
];

// The tail everybody gets. Sign out is the component's: it is a button
// rather than an address, and it sits in this group with no divider
// above it (211).
const ACCOUNT_ROWS: MenuRow[] = [
    { label: "Your account", href: "/account", icon: "account" },
    // The customer help pages, not /help, which opens the business
    // side's articles first.
    { label: "Help", href: "/me/help", icon: "help" },
];

// The group above their own things, for somebody who runs a place or
// is on a team. Null for a customer, which is what leaves the menu
// with nothing about business in it.
function placeGroup(shops: MenuShop[]): MenuGroup | null {
    if (shops.length === 0) return null;

    const theirs = shops.filter(owns);
    const staffAt = shops.filter((shop) => !owns(shop));

    // On someone's team and running nothing of their own: straight to
    // the one screen they are there for, and none of the settings they
    // cannot change.
    if (theirs.length === 0) {
        const [shop] = staffAt;

        return {
            label: shop.name,
            rows: [{ label: "Scan a customer", href: `/business/${shop.id}`, icon: "scan" }],
            // Why there is one row here and not six. Without it the
            // menu reads as though something is broken.
            note: "You're on the team here.",
        };
    }

    if (theirs.length === 1) {
        const [shop] = theirs;

        if (shop.stillSettingUp) {
            return {
                label: shop.name,
                rows: [
                    {
                        label: "Finish setting up",
                        href: `/business/setup/${shop.id}`,
                        icon: "dashboard",
                    },
                ],
            };
        }

        // A page nobody can open yet is not worth offering.
        const page: MenuRow[] = shop.handle
            ? [
                  {
                      label: "View my page",
                      href: `/@${shop.handle}`,
                      note: handleNote(shop.handle),
                      icon: "page",
                  },
              ]
            : [];

        return {
            label: shop.name,
            rows: [
                { label: "Business dashboard", href: `/business/${shop.id}`, icon: "dashboard" },
                ...page,
            ],
        };
    }

    // Several. Each by name with where it has got to, because "go to
    // my dashboard" means nothing when there are four of them.
    //
    // Capped, which the mockup does not say because it draws two: the
    // sample account runs twenty-one, and every one of them in the
    // menu pushes Your account and Sign out off the bottom of the
    // screen. The rest are a press away behind "All my places", which
    // says how many it is holding.
    const shown = theirs.slice(
        0,
        theirs.length > MOST_SHOPS_SHOWN ? SHOPS_SHOWN_WHEN_MANY : MOST_SHOPS_SHOWN,
    );
    const rest = theirs.length - shown.length;

    return {
        label: "Your places",
        rows: [
            ...shown.map((shop): MenuRow => ({
                label: shop.name,
                href: shop.stillSettingUp ? `/business/setup/${shop.id}` : `/business/${shop.id}`,
                state: shop.stillSettingUp ? "settingUp" : "live",
                icon: "places",
            })),
            {
                label: "All my places",
                href: "/business/dashboard",
                icon: "dashboard",
                ...(rest > 0 ? { note: `${rest} more` } : {}),
            },
        ],
    };
}

// The whole menu, in order: their place if they have one, then their
// own things, then their account.
//
// "As a customer" labels the second group only when a place sits above
// it (211). On its own, a customer's menu needs no label saying whose
// menu it is.
export function accountMenu({ shops, isAdmin = false }: MenuReader): MenuGroup[] {
    const place = placeGroup(shops);

    return [
        ...(place ? [place] : []),
        { ...(place ? { label: "As a customer" } : {}), rows: CUSTOMER_ROWS },
        {
            rows: [
                ...ACCOUNT_ROWS,
                ...(isAdmin
                    ? [{ label: "Platform admin", href: "/admin", icon: "admin" as const }]
                    : []),
            ],
        },
    ];
}
