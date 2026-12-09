"use client";

import { usePathname } from "next/navigation";

import { CustomerHeader } from "@/components/site/customer-header";
import { HomeCustomerStrip } from "@/components/site/customer-strip";
import { MarketingHeader } from "@/components/site/headers";

// Which header the public site draws.
//
// Almost every page under app/(marketing) is selling Promotello to a
// business, and wears the marketing header: How it works, Features,
// Pricing, Claim your free page.
//
// An offer's page is not. It is what a customer opens from a link a
// place has shared, and mockups 203 and 205 draw the customer header
// over it -- no Pricing, no Features, nothing about running a shop
// (mockup 206). The page lives under (marketing) because that is where
// its route is; this is the one thing it does not share with its
// neighbours.
//
// Kept as a switch here rather than by moving the route into a group of
// its own, which would mean moving the page, its not-found, its social
// images and its opengraph image to change one line of chrome.
export function PublicHeader() {
    const pathname = usePathname();
    const forCustomers = pathname.startsWith("/offers/") && pathname !== "/offers";

    if (forCustomers) return <CustomerHeader />;

    // The strip is a sibling above the bar rather than part of it, so
    // it scrolls away while the bar stays stuck to the top (mockup
    // 210). It draws nothing anywhere but the home page.
    return (
        <>
            <HomeCustomerStrip />
            <MarketingHeader />
        </>
    );
}
