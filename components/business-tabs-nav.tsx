"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { dashboardTabs, tabForPath, type DashboardTab } from "@/lib/dashboard-nav";
import { EVENTS_ENABLED } from "@/lib/features";

// The dashboard's navigation on a wide screen: a row of pills
// (docs/restyle/mockups/01-dashboard-today.html), and under it the
// items of whichever one is open.
//
// Two levels, because fourteen items grouped into five is only an
// improvement if the other thirteen are still one click away. The
// first level is where you are going; the second is what is there.

// What is left of the path after /business/<id>, which is what
// lib/dashboard-nav.ts matches on.
export function sectionOf(pathname: string, businessId: string) {
    const base = `/business/${businessId}`;
    return pathname.startsWith(base) ? pathname.slice(base.length) : "";
}

export function BusinessTabsNav({
    businessId,
    canManage,
}: {
    businessId: string;
    canManage: boolean;
}) {
    const pathname = usePathname();
    const tabs = dashboardTabs({ canManage, eventsEnabled: EVENTS_ENABLED });
    const section = sectionOf(pathname, businessId);
    const active = tabForPath(tabs, section);
    const open: DashboardTab | undefined = tabs.find((tab) => tab.id === active);

    return (
        <div className="space-y-4">
            <nav aria-label="Dashboard sections" className="flex flex-wrap gap-2">
                {tabs.map((tab) => {
                    const isActive = tab.id === active;

                    return (
                        <Link
                            key={tab.id}
                            href={`/business/${businessId}${tab.path}`}
                            aria-current={isActive ? "page" : undefined}
                            className={`flex min-h-11 items-center rounded-full px-[18px] text-[15px] font-semibold transition-colors ${
                                isActive
                                    ? "bg-brand-paper text-brand-ink"
                                    : "bg-[#24221F] text-brand-paper hover:bg-[#2f2d29]"
                            }`}
                        >
                            {tab.label}
                        </Link>
                    );
                })}
            </nav>

            {/* Only when there is more than one thing behind the tab --
                a row of one is a label, not a choice. */}
            {open && open.items.length > 1 && (
                <nav aria-label={open.label} className="flex flex-wrap gap-x-5 gap-y-2">
                    {open.items.map((item) => {
                        const href = `/business/${businessId}${item.path}`;
                        const isHere =
                            section === item.path || section.startsWith(`${item.path}/`);

                        return (
                            <Link
                                key={href}
                                href={href}
                                aria-current={isHere ? "page" : undefined}
                                className={`text-sm transition-colors ${
                                    isHere
                                        ? "font-semibold text-brand-accent"
                                        : "text-brand-paper/60 hover:text-brand-paper"
                                }`}
                            >
                                {item.label}
                            </Link>
                        );
                    })}
                </nav>
            )}
        </div>
    );
}
