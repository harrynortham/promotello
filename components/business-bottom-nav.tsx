"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { sectionOf } from "@/components/business-tabs-nav";
import { dashboardTabs, tabForPath, type DashboardTab } from "@/lib/dashboard-nav";
import { EVENTS_ENABLED } from "@/lib/features";

// The same five destinations on a phone, as a bottom bar
// (docs/restyle/mockups/source/setup-and-dashboard-flow.dc.html).
//
// Bottom rather than top because this is the one navigation on the
// site that somebody uses standing behind a counter, one-handed.

// Straight from the mockup's tabDefs, so the icons are the ones that
// were drawn rather than the nearest in an icon set.
const paths: Record<DashboardTab["id"], string> = {
    today: "M4 11l8-7 8 7v9H4z",
    offers: "M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v8a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2zM14 7v10",
    customers: "M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8zM4 20c0-4 4-6 8-6s8 2 8 6",
    page: "M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2",
    more: "M5 12h.01M12 12h.01M19 12h.01",
};

export function BusinessBottomNav({
    businessId,
    canManage,
}: {
    businessId: string;
    canManage: boolean;
}) {
    const pathname = usePathname();
    const tabs = dashboardTabs({ canManage, eventsEnabled: EVENTS_ENABLED });
    const active = tabForPath(tabs, sectionOf(pathname, businessId));

    return (
        <nav
            aria-label="Dashboard sections"
            // Above the home indicator on a phone, and out of the way of
            // anything the page puts at its own foot.
            className="fixed inset-x-0 bottom-0 z-40 border-t border-brand-paper/10 bg-brand-ink pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
            <ul className="flex">
                {tabs.map((tab) => {
                    const isActive = tab.id === active;

                    return (
                        <li key={tab.id} className="flex-1">
                            <Link
                                href={`/business/${businessId}${tab.path}`}
                                aria-current={isActive ? "page" : undefined}
                                className={`flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[11px] font-semibold ${
                                    isActive ? "text-brand-accent" : "text-brand-paper/60"
                                }`}
                            >
                                <svg
                                    aria-hidden="true"
                                    width="22"
                                    height="22"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <path d={paths[tab.id]} />
                                </svg>
                                {tab.label}
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
