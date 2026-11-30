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
    // Owner, or somebody on their team. The menu is a different menu
    // for each (docs/ACCOUNT-MENU.md).
    role: string;
    // Still being built. The page reaches our queue the moment it has a
    // description, an address and hours -- that is
    // queue_business_if_ready() in 20270123090000, and review_requested_at
    // is it saying so. Pending with nothing requested means something is
    // still missing, which is when the button says "Finish setting up"
    // rather than offering a dashboard of empty screens.
    stillSettingUp: boolean;
};

type Row = {
    role: string;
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
        const supabase = createClient();

        // Scoped to this person. A member of a shop may read the whole
        // team (is_business_member in the RLS policy), so without this
        // the list comes back with everybody's row: the shop appears
        // once per member, and somebody on the team inherits the
        // owner's row and the owner's menu with it.
        supabase.auth.getUser().then(({ data: { user } }) => {
            if (!user) {
                if (isMounted) setIsLoading(false);
                return;
            }

            supabase
            .from("business_members")
            .select(
                `
                    role,
                    businesses (
                        id,
                        name,
                        approval_status,
                        review_requested_at,
                        business_handles ( handle, is_current )
                    )
                `,
            )
            .eq("user_id", user.id)
            .then(({ data }) => {
                if (!isMounted) return;

                const rows = (data ?? []) as unknown as Row[];

                setShops(
                    rows
                        .filter((row) => Boolean(row.businesses))
                        .map((row) => ({
                            id: row.businesses!.id,
                            name: row.businesses!.name,
                            role: row.role,
                            handle:
                                (row.businesses!.business_handles ?? []).find((one) => one.is_current)
                                    ?.handle ?? null,
                            stillSettingUp:
                                row.businesses!.approval_status === "pending" &&
                                !row.businesses!.review_requested_at,
                        })),
                );
                setIsLoading(false);
            });
        });

        return () => {
            isMounted = false;
        };
    }, []);

    return { shops, isLoading };
}

// Whether they hold a stamp card or a voucher of their own. An owner
// who has never collected one is not offered two empty screens
// (docs/ACCOUNT-MENU.md); somebody with no shop always is, because
// that is what their account is for.
export function useWhatTheyHold() {
    const [holds, setHolds] = useState({ cards: false, vouchers: false });

    useEffect(() => {
        let isMounted = true;
        const supabase = createClient();

        Promise.all([
            supabase.from("loyalty_cards").select("id", { count: "exact", head: true }),
            supabase.from("offer_redemptions").select("id", { count: "exact", head: true }),
        ]).then(([cards, vouchers]) => {
            if (!isMounted) return;

            setHolds({
                cards: (cards.count ?? 0) > 0,
                vouchers: (vouchers.count ?? 0) > 0,
            });
        });

        return () => {
            isMounted = false;
        };
    }, []);

    return holds;
}
