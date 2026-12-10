"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { dashboardTabs, itemForPath, sectionOf } from "@/lib/dashboard-nav";
import { EVENTS_ENABLED } from "@/lib/features";

// The screens inside the open tab, as one row of pills above the page
// title (docs/restyle/mockups/87 desktop, 89 and 90 phone).
//
// The five tabs themselves are the rail and the bottom bar; they are
// deliberately not drawn again up here. This is the second level only:
// where you are in the tab, and what else is in it.
//
// It renders on a screen that is one of the tab's own, and not on one
// a level deeper -- /offers has the row, /offers/new has a back link.
// A tab with a single screen has no row at all: a row of one is a
// label, not a choice, which is why Today has none.

const PILL =
    "inline-flex flex-none items-center rounded-full border-2 px-[18px] text-[15px] font-semibold whitespace-nowrap transition-colors min-h-[46px]";

const PILL_ON = "border-brand-paper bg-brand-paper text-brand-ink";
const PILL_OFF = "border-[#4A463F] text-brand-paper hover:border-brand-paper/60";

export function DashboardSectionNav({
    businessId,
    canManage,
}: {
    businessId: string;
    canManage: boolean;
}) {
    const pathname = usePathname();
    const tabs = dashboardTabs({ canManage, eventsEnabled: EVENTS_ENABLED });
    const section = sectionOf(pathname, businessId);
    const here = itemForPath(tabs, section);

    const row = useRef<HTMLElement>(null);
    const current = useRef<HTMLAnchorElement>(null);

    // On a phone the row scrolls, and the screen you are on can start
    // off past the right edge. Nudge it into view by moving the row's
    // own scroll rather than calling scrollIntoView, which would take
    // the page with it and jump the title off the top.
    useEffect(() => {
        const strip = row.current;
        const pill = current.current;
        if (!strip || !pill) return;

        const overflowsRight = pill.offsetLeft + pill.offsetWidth > strip.scrollLeft + strip.clientWidth;
        const overflowsLeft = pill.offsetLeft < strip.scrollLeft;
        if (!overflowsRight && !overflowsLeft) return;

        // A pill width of room on the left, so it does not sit flush
        // against the edge looking like the first of them.
        strip.scrollLeft = Math.max(0, pill.offsetLeft - 56);
    }, [section]);

    // Nothing to offer: either a screen a level deeper, or a tab with
    // one screen in it.
    // A screen a level deeper has a back link instead, so it keeps
    // nothing back for a row it never has.
    if (!here) return null;

    // A tab with one screen draws no row and holds no height. It used
    // to hold 46px on a desktop so Home's title lined up with every
    // other tab's, which was the same 46px the bell beside it needed.
    // With the bell gone that space was the page starting lower than
    // the rail next to it, so Home begins at the top and its title
    // sits a row above a tab that has pills -- level with the rail,
    // which is the thing on screen to line up with.
    if (here.tab.items.length < 2) return null;

    return (
        <nav
            ref={row}
            aria-label={`${here.tab.label} sections`}
            // On a phone it runs off both edges of the page padding so
            // the next pill shows at the edge, which is what says it
            // scrolls. On a desktop there is room, so it wraps.
            className="-mx-4 flex flex-nowrap gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:flex-wrap lg:overflow-x-visible lg:px-0 lg:pb-0"
        >
            {here.tab.items.map((item) => {
                const isHere = item.path === here.item.path;

                return (
                    <Link
                        key={item.path}
                        ref={isHere ? current : undefined}
                        href={`/business/${businessId}${item.path}`}
                        aria-current={isHere ? "page" : undefined}
                        className={`${PILL} ${isHere ? PILL_ON : PILL_OFF}`}
                    >
                        {item.label}
                    </Link>
                );
            })}
        </nav>
    );
}
