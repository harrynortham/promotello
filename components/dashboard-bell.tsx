"use client";

import Link from "next/link";
import { FiBell } from "react-icons/fi";

import { useUnreadNotifications } from "@/components/site/use-unread-notifications";

// The bell, for the desktop dashboard.
//
// The phone bar has carried one since it was built; on a desktop
// there was no top bar to put one in, so notifications were only
// reachable through the avatar menu. This sits at the top right of
// the content column, on the row the section pills are on, which is
// the top right of the dashboard on a desktop.
//
// Same shape and the same words as the phone bar's, so one contract
// covers both: the count is in the label rather than left to the
// badge, which is decoration.

export function DashboardBell() {
    const unread = useUnreadNotifications();

    return (
        <Link
            href="/notifications"
            className="relative hidden size-11 shrink-0 items-center justify-center rounded-full bg-[#24221F] lg:flex"
        >
            <span className="sr-only">
                Notifications{unread > 0 ? `, ${unread} unread` : ""}
            </span>

            <FiBell aria-hidden="true" className="size-5" />

            {unread > 0 && (
                <span
                    aria-hidden="true"
                    className="absolute -right-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-brand-accent px-1 text-[11px] font-semibold text-brand-on-accent"
                >
                    {unread}
                </span>
            )}
        </Link>
    );
}
