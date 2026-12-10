"use client";

import Link from "next/link";

import { Wordmark as SiteWordmark } from "@/components/wordmark";
import { FiBell } from "react-icons/fi";

import { DashboardAccountMenu } from "@/components/dashboard-account-menu";
import { useState } from "react";

import { useUnreadNotifications } from "@/components/site/use-unread-notifications";
import { WhatsNewPanel } from "@/components/site/whats-new-panel";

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
    const [whatsNew, setWhatsNew] = useState(false);
    const unread = useUnreadNotifications();

    return (
        <header className="flex items-center justify-between gap-3 pb-6 lg:hidden">
            <div className="flex min-w-0 flex-col">
                <SiteWordmark className="w-[98px]" />

                <span className="truncate text-sm text-[#A8A39A]">{businessName}</span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
                <Link
                    href="/notifications"
                    // Opens over the dashboard like every other way
                    // in (mockup 229); the href is what a browser
                    // without JavaScript follows.
                    onClick={(event) => {
                        event.preventDefault();
                        setWhatsNew(true);
                    }}
                    className="relative flex size-11 items-center justify-center rounded-full bg-[#24221F]"
                >
                    <span className="sr-only">
                        What&rsquo;s new{unread > 0 ? `, ${unread} unread` : ""}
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

            {whatsNew && <WhatsNewPanel onClose={() => setWhatsNew(false)} />}
        </header>
    );
}
