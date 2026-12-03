"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { DashboardAccountMenu } from "@/components/dashboard-account-menu";
import { dashboardTabs, sectionOf, tabForPath, type DashboardTab } from "@/lib/dashboard-nav";
import { EVENTS_ENABLED } from "@/lib/features";

// The dashboard's navigation on a wide screen: a 232px rail
// (docs/restyle/mockups/57 to 69, every desktop dashboard screen).
//
// This replaced a row of pills, which came from the earlier
// setup-and-dashboard-flow mockup. The dashboard mockups drawn since
// all have the rail, and a phone keeps the bottom bar -- 55 and 56 are
// the phone screens and have neither.

// Exported so the demo page draws the same rail rather than a
// picture of one that was right in March.
export const paths: Record<DashboardTab["id"], { d: string; width: string }> = {
    today: { d: "M4 11l8-7 8 7v9H4z", width: "2.2" },
    offers: {
        d: "M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v8a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2zM14 7v10",
        width: "2.2",
    },
    customers: { d: "M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8zM4 20c0-4 4-6 8-6s8 2 8 6", width: "2.2" },
    page: { d: "M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2", width: "2.2" },
    more: { d: "M5 12h.01M12 12h.01M19 12h.01", width: "3.5" },
};

export function BusinessSidebarNav({
    businessId,
    businessName,
    canManage,
    plan,
    shopCount,
    role,
}: {
    businessId: string;
    businessName: string;
    canManage: boolean;
    // The line at the foot: what they are on, and the way up.
    plan: { label: string; showUpgrade: boolean };
    // How many shops this sign-in has, which decides whether the menu
    // offers to switch between them.
    shopCount: number;
    role: string;
}) {
    const pathname = usePathname();
    const tabs = dashboardTabs({ canManage, eventsEnabled: EVENTS_ENABLED });
    const active = tabForPath(tabs, sectionOf(pathname, businessId));

    return (
        <nav
            aria-label="Dashboard"
            // The height of the screen, not of the page. self-stretch grew it
            // to whatever the content came to, so a long offers list left a
            // 3,000px rail with its account button at the very bottom.
            // Sticky so it stays put while the page scrolls past it; the
            // 2.5rem is the wrapper's p-5, top and bottom.
            className="sticky top-5 hidden h-[calc(100vh-2.5rem)] w-[232px] shrink-0 flex-col gap-1.5 rounded-3xl bg-[#24221F] px-3.5 py-5 lg:flex"
        >
            <div className="flex flex-col gap-0.5 px-2.5 pb-4 pt-1">
                <Link href="/" className="font-heading text-[22px] font-extrabold tracking-[-0.5px]">
                    promotello<span className="text-brand-accent">.</span>
                </Link>

                {/* The way between businesses, now that the header
                    and its switcher are gone. Somebody with one shop
                    reads it as a label; somebody with seventeen gets
                    back to the list of them. */}
                <Link
                    href="/business/dashboard"
                    className="truncate text-sm text-[#A8A39A] hover:text-brand-paper"
                >
                    {businessName}
                </Link>
            </div>

            <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
            {tabs.map((tab) => {
                const isActive = tab.id === active;
                const icon = paths[tab.id];

                return (
                    <Link
                        key={tab.id}
                        href={`/business/${businessId}${tab.path}`}
                        aria-current={isActive ? "page" : undefined}
                        className={`flex min-h-12 items-center gap-3 rounded-[14px] px-3.5 text-base font-semibold transition-colors ${
                            isActive
                                ? "bg-brand-paper text-brand-ink"
                                : "text-brand-paper hover:bg-brand-paper/10"
                        }`}
                    >
                        <svg
                            aria-hidden="true"
                            width="22"
                            height="22"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={icon.width}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <path d={icon.d} />
                        </svg>
                        {tab.label}
                    </Link>
                );
            })}

            </div>

            <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#3A3731] px-2.5 pb-1 pt-3.5 text-sm">
                <span className="text-[#A8A39A]">{plan.label}</span>

                {plan.showUpgrade && (
                    <Link
                        href="/pricing"
                        className="rounded-full bg-brand-accent px-3 py-1.5 font-heading text-[13px] font-extrabold text-brand-on-accent"
                    >
                        Go Pro
                    </Link>
                )}
            </div>

            {/* The account menu, at the foot of the rail and opening
                upwards (docs/restyle/mockups/84). */}
            <DashboardAccountMenu shopCount={shopCount} role={role} />
        </nav>
    );
}
