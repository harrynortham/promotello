// The dashboard's five destinations.
//
// Fourteen items stay as features; they are grouped rather than cut
// (docs/RESTYLE-PLAN.md phase 6, confirmed against the tab list in
// mockups/source/setup-and-dashboard-flow.dc.html -- the
// 01-dashboard-today mockup shows an older set and is not the one to
// follow).
//
// Here rather than in the nav component because two navigations read
// it: a rail on a wide screen and bottom tabs on a phone, and they
// have to agree about what is where.

export type DashboardItem = {
    label: string;
    // Appended to /business/<id>. Empty is the overview itself.
    path: string;
};

export type DashboardTab = {
    id: "today" | "offers" | "customers" | "page" | "more";
    label: string;
    // The path the tab itself opens. The first of its items.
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
    return [
        {
            id: "today",
            label: "Today",
            path: "",
            items: [{ label: "Overview", path: "" }],
        },
        {
            id: "offers",
            label: "Offers",
            path: "/offers",
            items: [
                { label: "Offers", path: "/offers" },
                { label: "Redemptions", path: "/redemptions" },
                ...(eventsEnabled ? [{ label: "Events", path: "/events" }] : []),
            ],
        },
        {
            id: "customers",
            label: "Customers",
            path: "/loyalty",
            items: [
                // "Stamp card", always (docs/RESTYLE-PLAN.md, item 6).
                { label: "Stamp card", path: "/loyalty" },
                { label: "Automations", path: "/automations" },
                { label: "Analytics", path: "/analytics" },
            ],
        },
        {
            id: "page",
            label: "My page",
            path: "/bio",
            items: [
                { label: "Bio link", path: "/bio" },
                { label: "Business profile", path: "/edit" },
                { label: "Photos", path: "/photos" },
                { label: "QR posters", path: "/qr" },
            ],
        },
        {
            id: "more",
            label: "More",
            path: "/settings",
            manageOnly: true,
            items: canManage
                ? [
                      { label: "Team", path: "/team" },
                      { label: "Settings", path: "/settings" },
                      { label: "Billing", path: "/billing" },
                  ]
                : [],
        },
    ].filter((tab) => tab.items.length > 0) as DashboardTab[];
}

// Which tab a path belongs to, for highlighting. The longest matching
// item wins, so /offers and /offers/new do not disagree.
export function tabForPath(tabs: DashboardTab[], path: string): DashboardTab["id"] | null {
    let best: { id: DashboardTab["id"]; length: number } | null = null;

    for (const tab of tabs) {
        for (const item of tab.items) {
            const matches = item.path === "" ? path === "" : path.startsWith(item.path);

            if (matches && (!best || item.path.length > best.length)) {
                best = { id: tab.id, length: item.path.length };
            }
        }
    }

    return best?.id ?? null;
}
