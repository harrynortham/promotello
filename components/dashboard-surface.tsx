"use client";

import { usePathname } from "next/navigation";

// What the dashboard's pages sit on.
//
// The shell is dark now, and the overview is built for it. The other
// thirteen pages were written for a light page: they are full of ink
// text, hairline ink borders and white cards, and roughly four
// hundred of those. Most are right as they are -- a paper card on ink
// is exactly the mockup -- and only the text directly on the
// background is wrong, which cannot be told apart by searching for a
// class name. It needs looking at, page by page.
//
// So until a page has been through that, it gets a paper surface and
// reads as it always did. This is a bridge, not a design: a page that
// still needs it is a page that has not been converted yet.
const darkPages = [
    /^$/,
    /^\/offers$/,
    /^\/offers\/new$/,
    /^\/offers\/[^/]+\/edit$/,
    // Rebuilt to mockup 74, which is dark like the shell.
    /^\/settings$/,
    // And mockup 73, the same.
    /^\/billing$/,
    // And mockup 72.
    /^\/team$/,
    // And mockups 59 and 149: the page editor's panels sit straight
    // on the shell, with no paper card behind them.
    /^\/page$/,
    // And 60 and 150, the business profile, the same.
    /^\/edit$/,
    // And mockup 71, where the first photo is the cover.
    /^\/photos$/,
    // And mockup 70, the eight messages.
    /^\/automations$/,
    // And mockup 69, how it's going.
    /^\/how-its-going$/,
    // And mockup 68, the people themselves.
    /^\/customers$/,
    // And mockup 67, the record of what happened.
    /^\/used-and-stamped$/,
    // And mockups 94 to 98, the stamp card.
    /^\/stamp-card/,
    // And mockups 99 to 104, the posters.
    /^\/posters/,
];

export function DashboardSurface({
    businessId,
    children,
}: {
    businessId: string;
    children: React.ReactNode;
}) {
    const pathname = usePathname();
    const base = `/business/${businessId}`;
    const section = pathname.startsWith(base) ? pathname.slice(base.length) : "";

    if (darkPages.some((pattern) => pattern.test(section))) {
        return <main className="min-w-0">{children}</main>;
    }

    return (
        <main className="min-w-0 rounded-[22px] bg-brand-paper p-6 text-brand-ink sm:p-8">
            {children}
        </main>
    );
}
