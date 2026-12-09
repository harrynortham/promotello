"use client";

import Link from "next/link";
import { FiCreditCard, FiHome, FiMapPin, FiTag } from "react-icons/fi";
import type { IconType } from "react-icons";

import { useHere } from "@/components/site/customer-header";
import { CUSTOMER_LINKS } from "@/lib/customer-menu";
import { cn } from "@/lib/utils";

// The tabs at the foot of a phone inside the customer area (mockup 206,
// scenario 3). Four of them: Home, Cards, Offers and Places.
//
// This was the whole of the customer area's navigation -- a cream bar
// across the top with a bell in it, and five tabs below. The bar is
// CustomerHeader now, shared with an offer's page and a place's page,
// and the bell went with it: "What's new" is a row in the menu behind
// the avatar, and a lime dot on the avatar says when something is
// unread. "You" went the same way, into "Your account", which is what
// left room for Places.
//
// On an offer's page and a place's page there are no tabs at all, which
// is why this is its own component and not part of the header: only the
// customer area mounts it.

const ICONS: Record<string, IconType> = {
    home: FiHome,
    card: FiCreditCard,
    tag: FiTag,
    pin: FiMapPin,
};

export function CustomerNav() {
    const here = useHere();

    return (
        <nav
            aria-label="Your things"
            className="fixed inset-x-4 bottom-0 z-40 flex gap-1 rounded-[22px] bg-brand-ink p-1.5 lg:hidden"
            style={{ marginBottom: "max(12px, env(safe-area-inset-bottom))" }}
        >
            {CUSTOMER_LINKS.map((link) => {
                const Icon = ICONS[link.icon];
                const on = here(link.href);

                return (
                    <Link
                        key={link.href}
                        href={link.href}
                        aria-current={on ? "page" : undefined}
                        className={cn(
                            "flex min-h-14 flex-1 flex-col items-center justify-center gap-[3px] rounded-[16px] text-[12px] font-semibold",
                            on ? "bg-brand-accent text-brand-ink" : "text-brand-paper",
                        )}
                    >
                        <Icon aria-hidden="true" className="size-5" />
                        {link.short}
                    </Link>
                );
            })}
        </nav>
    );
}
