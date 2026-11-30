"use client";

import { useEffect, useState } from "react";

import { createClient } from "@/utils/supabase/client";

// The shops this person runs, for the marketing header: whether to
// offer a dashboard at all, which one, and what to call the button.
//
// Marketing pages are static and shared, so this runs in the browser
// like useCurrentUser beside it. One query: the select policy on
// business_members is is_business_member(...), so it comes back with
// the shops you belong to and nothing else.

export type MyShop = {
    id: string;
    name: string;
    handle: string | null;
    // Still being built. The page reaches our queue the moment it has a
    // description, an address and hours -- that is
    // queue_business_if_ready() in 20270123090000, and review_requested_at
    // is it saying so. Pending with nothing requested means something is
    // still missing, which is when the button says "Finish setting up"
    // rather than offering a dashboard of empty screens.
    stillSettingUp: boolean;
};

type Row = {
    businesses: {
        id: string;
        name: string;
        approval_status: string;
        review_requested_at: string | null;
        business_handles: { handle: string; is_current: boolean }[] | null;
    } | null;
};

export function useMyShops() {
    const [shops, setShops] = useState<MyShop[]>([]);
    // Starts true and goes false once, so the header can hold the space
    // rather than flashing the signed-out buttons at somebody who runs a
    // shop.
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        let isMounted = true;

        createClient()
            .from("business_members")
            .select(
                `
                    businesses (
                        id,
                        name,
                        approval_status,
                        review_requested_at,
                        business_handles ( handle, is_current )
                    )
                `,
            )
            .then(({ data }) => {
                if (!isMounted) return;

                const rows = (data ?? []) as unknown as Row[];

                setShops(
                    rows
                        .map((row) => row.businesses)
                        .filter((shop): shop is NonNullable<Row["businesses"]> => Boolean(shop))
                        .map((shop) => ({
                            id: shop.id,
                            name: shop.name,
                            handle:
                                (shop.business_handles ?? []).find((one) => one.is_current)?.handle ??
                                null,
                            stillSettingUp:
                                shop.approval_status === "pending" && !shop.review_requested_at,
                        })),
                );
                setIsLoading(false);
            });

        return () => {
            isMounted = false;
        };
    }, []);

    return { shops, isLoading };
}

// What the one button in the header should say and open.
//
// No shop: the customer area, because a person who made an account to
// claim an offer has vouchers and stamp cards, not a dashboard. One
// shop: that shop, or its setup if the page is not finished. Several:
// the chooser, because picking for them is picking wrong half the time.
export function dashboardAction(shops: MyShop[]) {
    if (shops.length === 0) {
        return { label: "My stamp cards and offers", href: "/dashboard" };
    }

    if (shops.length === 1) {
        const [shop] = shops;

        return shop.stillSettingUp
            ? { label: "Finish setting up", href: `/business/setup/${shop.id}` }
            : { label: "Go to my dashboard", href: `/business/${shop.id}` };
    }

    return { label: "Go to my dashboard", href: "/business/dashboard" };
}

// The quiet offer beside it for somebody who is signed in and runs no
// shop. Not "Claim your free page", which is what a stranger is told:
// to a person who already has an account "your free page" can read as
// the page they have rather than one for a shop they may not run, so
// the question does the disambiguating (docs/VOICE.md).
export const RUN_A_SHOP = { label: "Run a shop? Claim your page", href: "/business/register" };

// Their page, for "View my page". Only with exactly one shop: with
// several there is no "my page" to open, and guessing is worse than
// leaving it out.
export function myPagePath(shops: MyShop[]) {
    if (shops.length !== 1) return null;

    const [shop] = shops;

    return shop.handle ? `/@${shop.handle}` : null;
}
