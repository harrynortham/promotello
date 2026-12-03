"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FiBell, FiCreditCard, FiHome, FiMapPin, FiTag, FiUser } from "react-icons/fi";

import { useCurrentUser } from "@/components/site/use-current-user";
import { useUnreadNotifications } from "@/components/site/use-unread-notifications";
import { cn } from "@/lib/utils";

// The customer area's navigation, drawn in mockups 81 (desktop) and
// 75 (phone).
//
// One list of links, two shapes: a row of pills across the top on a
// desktop, and a fixed bar of tabs at the foot of a phone. The bell
// is its own control in both, because it is a place to go rather
// than a page you are on.
//
// Places is where a person sees who they follow. It had nowhere to
// point until /dashboard/places, because following was only ever
// visible as a list of switches inside /account/emails -- which is
// about email, not about the places.

const LINKS = [
    { href: "/dashboard", label: "Home", short: "Home", icon: FiHome },
    { href: "/dashboard/stamp-cards", label: "Stamp cards", short: "Cards", icon: FiCreditCard },
    { href: "/dashboard/offers", label: "Offers", short: "Offers", icon: FiTag },
    { href: "/dashboard/places", label: "Places", short: "Places", icon: FiMapPin },
    { href: "/account", label: "You", short: "You", icon: FiUser },
];

function useHere() {
    const pathname = usePathname();

    return (href: string) =>
        href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(href);
}

export function CustomerNav() {
    const here = useHere();
    // In the browser, where the session already is. Taking it from
    // the server meant every page in the area waited on getUser()
    // before it could render anything -- including its own loading
    // state -- for a count that only the bell uses.
    const { user } = useCurrentUser();
    const unread = useUnreadNotifications(user?.id);

    return (
        <>
            {/* The top bar. On a phone it carries the wordmark and the
                bell only: the links are in the tabs at the foot.

                Sticky, with the area's own cream behind it: without a
                background the page scrolls through it. Same z as the
                tabs at the foot, which are fixed. */}
            <header className="sticky top-0 z-40 flex flex-wrap items-center justify-between gap-3 bg-[#F4F0E6] px-6 py-5 sm:px-10">
                <Link
                    href="/dashboard"
                    className="font-heading text-[24px] font-extrabold tracking-[-0.5px] text-[#151412]"
                >
                    promotello<span className="text-[#C8F53C]">.</span>
                </Link>

                <nav aria-label="Your things" className="hidden flex-wrap gap-1 lg:flex">
                    {LINKS.map((link) => (
                        <Link
                            key={link.href}
                            href={link.href}
                            aria-current={here(link.href) ? "page" : undefined}
                            className={cn(
                                "inline-flex min-h-11 items-center rounded-full px-4 text-[15px] font-semibold",
                                here(link.href)
                                    ? "bg-[#151412] text-[#F4F0E6]"
                                    : "bg-transparent text-[#151412]",
                            )}
                        >
                            {link.label}
                        </Link>
                    ))}
                </nav>

                <Bell unread={unread} here={here("/notifications")} />
            </header>

            {/* The tabs. Fixed at the foot, clearing the home
                indicator; the layout reserves the same height below
                the page so the last thing on it is never covered. */}
            <nav
                aria-label="Your things"
                className="fixed inset-x-3 bottom-0 z-40 flex gap-0.5 rounded-[22px] bg-[#151412] p-1.5 lg:hidden"
                style={{ marginBottom: "max(12px, env(safe-area-inset-bottom))" }}
            >
                {LINKS.map((link) => {
                    const Icon = link.icon;
                    const on = here(link.href);

                    return (
                        <Link
                            key={link.href}
                            href={link.href}
                            aria-current={on ? "page" : undefined}
                            className={cn(
                                "flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-semibold",
                                on ? "bg-[#C8F53C] text-[#151412]" : "text-[#F4F0E6]",
                            )}
                        >
                            <Icon aria-hidden="true" className="size-5" />
                            {link.short}
                        </Link>
                    );
                })}
            </nav>
        </>
    );
}

function Bell({ unread, here }: { unread: number; here: boolean }) {
    return (
        <Link
            href="/notifications"
            aria-current={here ? "page" : undefined}
            // The count is in the label rather than left to the badge,
            // which is decoration: a screen reader should hear what is
            // waiting, not that there is a dot.
            // The same words the avatar menu uses on the business
            // side, so one contract covers both: "3 unread
            // notifications" rather than two ways of saying it.
            aria-label={
                unread > 0
                    ? `Notifications, ${unread} unread ${unread === 1 ? "notification" : "notifications"}`
                    : "Notifications"
            }
            className={cn(
                "relative flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-[#151412]",
                here ? "bg-[#151412] text-[#F4F0E6]" : "text-[#151412]",
            )}
        >
            <FiBell aria-hidden="true" className="size-5" />

            {unread > 0 && (
                <span
                    aria-hidden="true"
                    data-slot="unread-dot"
                    className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-[9px] bg-[#151412] px-1 text-[11px] font-semibold text-[#F4F0E6]"
                >
                    {unread > 99 ? "99+" : unread}
                </span>
            )}
        </Link>
    );
}
