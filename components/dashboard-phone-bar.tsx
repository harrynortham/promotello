"use client";

import Link from "next/link";
import { FiBell } from "react-icons/fi";

import { DashboardAccountMenu } from "@/components/dashboard-account-menu";
import { useUnreadNotifications } from "@/components/site/use-unread-notifications";

// The slim top bar on a phone
// (docs/restyle/mockups/85-dashboard-phone-navigation.html): the shop
// it belongs to, the bell with its count, and the avatar that opens
// the same menu as the rail's, from the bottom.
export function DashboardPhoneBar({
    businessName,
    shopCount,
    role,
}: {
    businessName: string;
    shopCount: number;
    role: string;
}) {
    const unread = useUnreadNotifications();

    return (
        <header className="flex items-center justify-between gap-3 pb-2 lg:hidden">
            <div className="flex min-w-0 flex-col">
                <Link href="/" className="font-heading text-lg font-extrabold leading-none tracking-[-0.5px]">
                    promotello<span className="text-brand-accent">.</span>
                </Link>

                <span className="truncate text-sm text-[#A8A39A]">{businessName}</span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
                <Link
                    href="/notifications"
                    className="relative flex size-11 items-center justify-center rounded-full bg-[#24221F]"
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

                <DashboardAccountMenu
                    variant="sheet"
                    shopCount={shopCount}
                    role={role}
                />
            </div>
        </header>
    );
}
