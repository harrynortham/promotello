"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useCurrentUser } from "@/components/site/use-current-user";
import { CUSTOMER_HOME } from "@/lib/customer-menu";

// The one line on the home page that is addressed to a customer
// (mockup 210).
//
// The home page sells Promotello to a business: its headline, its
// photographs and its buttons are all for somebody deciding whether to
// put their place on it. A customer who has grabbed an offer or
// started a stamp card lands there too -- off a poster, off a search --
// and had nowhere to go. This sends them to /me without taking an
// owner's eye off the headline, which is why it is a quiet panel above
// the bar rather than anything lime.
//
// Above the header and outside it, so it scrolls away while the header
// goes on sticking. The home page only: on the other marketing pages
// the visitor came looking for Promotello itself.
//
// Signed out only, and only once we know: somebody already signed in
// has their own way in behind the avatar, and a strip that appeared
// and then vanished would be worse than one that never came. Nothing
// is reserved for it, so there is nothing to collapse for them.
export function HomeCustomerStrip() {
    const pathname = usePathname();
    const { user, isLoading } = useCurrentUser();

    if (pathname !== "/" || isLoading || user) return null;

    return (
        <div className="flex min-h-11 items-center justify-center gap-2 whitespace-nowrap border-b border-[#3A3731] bg-[#24221F] px-4 font-sans text-[13.5px] leading-[1.2] lg:text-[14px]">
            <span className="text-[#A8A39A]">Grabbed an offer or collecting stamps?</span>

            {/* 44px of tap area, which is the whole height of the
                strip. The ring is the one thing 210 draws no state for,
                and it is the same ring every other link on ink has. */}
            <Link
                href={CUSTOMER_HOME}
                className="inline-flex min-h-11 items-center font-semibold text-brand-paper underline underline-offset-[3px] outline-none focus-visible:outline-solid focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-paper"
            >
                Find yours &rarr;
            </Link>
        </div>
    );
}
