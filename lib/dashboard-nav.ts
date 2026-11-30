// The dashboard's five destinations, and the screens under each.
//
// Fourteen items stay as features; they are grouped rather than cut
// (docs/RESTYLE-PLAN.md phase 6, confirmed against the map in
// docs/restyle/mockups/88-dashboard-navigation-map.html -- the
// 01-dashboard-today mockup shows an older set and is not the one to
// follow).
//
// Here rather than in a nav component because three navigations read
// it: a rail on a wide screen, bottom tabs on a phone, and the row of
// pills above the title on whichever screen is open. They have to
// agree about what is where.

export type DashboardItem = {
    label: string;
    // Appended to /business/<id>. Empty is the overview itself.
    path: string;
    // Screens that belong to this item but get no pill of their own:
    // one level deeper, reached from the screen itself and carrying a
    // back link instead (components/back-button.tsx). They are here so
    // the rail still lights up the right tab while you are on them.
    also?: string[];
};

export type DashboardTab = {
    id: "today" | "offers" | "customers" | "page" | "more";
    label: string;
    // The path the tab itself opens: always its first screen, so
    // tapping the tab you are already on comes back to the top of it.
    path: string;
    items: DashboardItem[];
    // Only owners and admins see this one.
    manageOnly?: boolean;
};

export function dashboardTabs({
    canManage,
    eventsEnabled,
}: {
    canManage: boolean;
    eventsEnabled: boolean;
}): DashboardTab[] {
    const tabs: Omit<DashboardTab, "path">[] = [
        {
            // "Home" rather than "Today": it is the screen somebody
            // presses to get back to the start, and the heading on it
            // greets them by name rather than naming the day.
            id: "today",
            label: "Home",
            items: [{ label: "Home", path: "" }],
        },
        {
            id: "offers",
            // Somebody on the team gets the counter and nothing else.
            // Every write on this side of the dashboard is gated on
            // 'admin' in the database -- offers, the stamp card, the
            // business row, QR codes -- so the screens behind the
            // other tabs are screens where every button fails. Mockup
            // 123 says the same thing in words: straight to scanning,
            // none of the settings they cannot change.
            label: canManage ? "Offers" : "Used and stamped",
            items: canManage
                ? [
                      { label: "Offers", path: "/offers" },
                      { label: "Used and stamped", path: "/redemptions" },
                      ...(eventsEnabled ? [{ label: "Events", path: "/events" }] : []),
                  ]
                : [{ label: "Used and stamped", path: "/redemptions" }],
        },
        {
            id: "customers",
            label: "Customers",
            manageOnly: true,
            items: canManage ? [
                // "Stamp card", always (docs/RESTYLE-PLAN.md, item 6).
                //
                // Mockup 88 draws a "Customers" screen first -- a list
                // of the people themselves. It does not exist, so the
                // tab opens on the stamp card and there is no pill for
                // a screen you cannot reach.
                { label: "Stamp card", path: "/loyalty" },
                { label: "On autopilot", path: "/automations" },
                { label: "How it's going", path: "/analytics" },
            ] : [],
        },
        {
            id: "page",
            label: "My page",
            manageOnly: true,
            items: canManage ? [
                { label: "Your page", path: "/bio" },
                {
                    label: "Business profile",
                    path: "/edit",
                    // The profile's own fields, each on its own screen.
                    also: ["/address", "/cover", "/description", "/hours", "/logo"],
                },
                { label: "Photos", path: "/photos" },
                { label: "QR posters", path: "/qr" },
            ] : [],
        },
        {
            id: "more",
            label: "More",
            manageOnly: true,
            items: canManage
                ? [
                      { label: "Team", path: "/team" },
                      { label: "Billing", path: "/billing" },
                      { label: "Settings", path: "/settings" },
                  ]
                : [],
        },
    ];

    return tabs
        .filter((tab) => tab.items.length > 0)
        // Derived rather than written down twice: a tab opens on its
        // first screen, and reordering the items moves the tab with
        // them instead of leaving it pointing at the old one.
        .map((tab) => ({ ...tab, path: tab.items[0].path }));
}

// Every path an item answers for: its own, and the deeper screens
// that have no pill.
function pathsOf(item: DashboardItem) {
    return [item.path, ...(item.also ?? [])];
}

// Which tab a path belongs to, for highlighting. The longest matching
// path wins, so /offers and /offers/new do not disagree.
export function tabForPath(tabs: DashboardTab[], path: string): DashboardTab["id"] | null {
    let best: { id: DashboardTab["id"]; length: number } | null = null;

    for (const tab of tabs) {
        for (const item of tab.items) {
            for (const candidate of pathsOf(item)) {
                const matches =
                    candidate === "" ? path === "" : path === candidate || path.startsWith(`${candidate}/`);

                if (matches && (!best || candidate.length > best.length)) {
                    best = { id: tab.id, length: candidate.length };
                }
            }
        }
    }

    return best?.id ?? null;
}

// The row of pills belongs on a screen that is one of the tab's own,
// not on one a level below it (docs/restyle/mockups/87, 89, 90).
// /offers gets the row; /offers/new keeps its back link instead.
export function itemForPath(tabs: DashboardTab[], path: string) {
    for (const tab of tabs) {
        for (const item of tab.items) {
            if (item.path === path) return { tab, item };
        }
    }

    return null;
}

// What is left of the path after /business/<id>, which is what the
// item paths above are written against.
export function sectionOf(pathname: string, businessId: string) {
    const base = `/business/${businessId}`;
    return pathname.startsWith(base) ? pathname.slice(base.length) : "";
}
