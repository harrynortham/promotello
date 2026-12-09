"use client";

import { usePathname } from "next/navigation";

import { CustomerFooter } from "@/components/site/customer-footer";
import { MarketingFooter } from "@/components/site/footers";

// Which footer the public site draws, the same question as
// components/site/public-header.tsx and answered the same way.
//
// The marketing footer is six columns of what Promotello sells a
// business -- Features, Pricing, FAQs, Getting started, QR posters, a
// blog. An offer's page is not that page: mockups 203 and 205 end it
// with 209's band, which keeps one business line and drops the rest.
export function PublicFooter() {
    const pathname = usePathname();
    const forCustomers = pathname.startsWith("/offers/") && pathname !== "/offers";

    return forCustomers ? <CustomerFooter variant="public" /> : <MarketingFooter />;
}
