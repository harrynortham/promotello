// Who sees what in the menu behind the avatar.
//
// docs/ACCOUNT-MENU.md is the spec and says why this is a file of its
// own: the menu looks like one component and is really five, and every
// time it was built inline the cases that were not the author's own
// account went wrong. A pure function can be read in one sitting and
// tested without a browser.
//
// Drawn in docs/restyle/mockups/123-avatar-menu-who-sees-what.html.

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

export type MenuReader = {
    shops: MenuShop[];
    // Their own, as a customer. An owner who has never collected a
    // stamp is not shown a screen with nothing on it.
    holdsCards: boolean;
    holdsVouchers: boolean;
};

export type MenuRow =
    | {
          kind: "link";
          label: string;
          href: string;
          // Under the label: a handle, or what a shop's state is.
          note?: string;
          icon?: "grid" | "page" | "card" | "tag" | "bell" | "cog" | "scan" | "plus" | "shop";
          // Notifications shows its count.
          unread?: boolean;
      }
    | { kind: "note"; label: string };

export type MenuGroup = { label?: string; rows: MenuRow[] };

// Where the one button and the first row of the menu point, which is
// the same answer: the shop if there is one, the chooser if there are
// several, their own area if there is none.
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

// Their page, for "View my page". Only with exactly one shop: with
// several there is no "my page" to open, and guessing is worse than
// leaving it out.
export function myPageFor(shops: MenuShop[]) {
    if (shops.length !== 1) return null;

    return shops[0].handle ? `/@${shops[0].handle}` : null;
}

const owns = (shop: MenuShop) => shop.role === "owner";

// How many shops the menu names before it stops and points at the
// full list instead.
export const MOST_SHOPS_SHOWN = 4;

// The tail everybody gets. Their own cards and vouchers are always
// offered to somebody with no shop -- that is what their account is
// for -- and otherwise only when they hold one, so an owner is not
// sent to two empty screens.
function tail(reader: MenuReader): MenuGroup[] {
    const noShop = reader.shops.length === 0;
    const mine: MenuRow[] = [];

    if (noShop || reader.holdsCards) {
        mine.push({ kind: "link", label: "My stamp cards", href: "/dashboard/loyalty", icon: "card" });
    }

    if (noShop || reader.holdsVouchers) {
        mine.push({ kind: "link", label: "My offers", href: "/dashboard/redemptions", icon: "tag" });
    }

    return [
        ...(mine.length ? [{ rows: mine }] : []),
        {
            rows: [
                { kind: "link", label: "Notifications", href: "/notifications", icon: "bell", unread: true },
                { kind: "link", label: "Account settings", href: "/account", icon: "cog" },
            ],
        },
    ];
}

export function accountMenu(reader: MenuReader): MenuGroup[] {
    const { shops } = reader;
    const theirs = shops.filter(owns);
    const staffAt = shops.filter((shop) => !owns(shop));

    // Somebody with no shop of their own. The offer to run one sits
    // near the bottom, and names its condition: "Claim your free page"
    // on its own is the main button a stranger sees, and to a person
    // who already has an account "your free page" reads as the page
    // they have (docs/VOICE.md).
    if (shops.length === 0) {
        return [
            ...tail(reader),
            {
                label: "Run a business?",
                rows: [
                    { kind: "link", label: "Claim your free page", href: "/business/register", icon: "shop" },
                ],
            },
        ];
    }

    // On someone's team and running nothing of their own: straight to
    // the one screen they are there for, and none of the settings they
    // cannot change.
    if (theirs.length === 0) {
        const [shop] = staffAt;

        return [
            {
                label: shop.name,
                rows: [
                    {
                        kind: "link",
                        label: "Scan a customer",
                        href: `/business/${shop.id}/redemptions`,
                        icon: "scan",
                    },
                    { kind: "note", label: "You're on the team" },
                ],
            },
            ...tail(reader),
        ];
    }

    if (theirs.length === 1) {
        const [shop] = theirs;
        const rows: MenuRow[] = [
            shop.stillSettingUp
                ? {
                      kind: "link",
                      label: "Finish setting up",
                      href: `/business/setup/${shop.id}`,
                      icon: "grid",
                  }
                : { kind: "link", label: "Dashboard", href: `/business/${shop.id}`, icon: "grid" },
        ];

        // A page nobody can open yet is not worth offering.
        if (shop.handle && !shop.stillSettingUp) {
            rows.push({
                kind: "link",
                label: "View my page",
                href: `/@${shop.handle}`,
                note: `@${shop.handle}`,
                icon: "page",
            });
        }

        return [{ label: shop.name, rows }, ...tail(reader)];
    }

    // Several. Each by name with where it has got to, because "go to
    // my dashboard" means nothing when there are four of them.
    //
    // Capped, which the mockup does not say because it draws two: the
    // sample account runs twenty-one, and every one of them in the
    // menu pushes Notifications and Sign out off the bottom of the
    // screen. The rest are a press away behind "All my shops", which
    // says how many it is holding.
    const shown = theirs.slice(0, MOST_SHOPS_SHOWN);
    const rest = theirs.length - shown.length;

    return [
        {
            label: "Your places",
            rows: [
                ...shown.map((shop): MenuRow => ({
                    kind: "link",
                    label: shop.name,
                    href: shop.stillSettingUp ? `/business/setup/${shop.id}` : `/business/${shop.id}`,
                    note: shop.stillSettingUp ? "Still setting up" : "Live",
                    icon: "shop",
                })),
                {
                    kind: "link",
                    label: "All my places",
                    href: "/business/dashboard",
                    icon: "grid",
                    ...(rest > 0 ? { note: `${rest} more` } : {}),
                },
                { kind: "link", label: "And add another", href: "/business/setup/new", icon: "plus" },
            ],
        },
        ...tail(reader),
    ];
}
