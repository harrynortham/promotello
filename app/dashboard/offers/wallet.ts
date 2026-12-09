import { redirect } from "next/navigation";

import { addressParts } from "@/lib/address";
import { createClient } from "@/utils/supabase/server";

import { groupVouchers, sortVouchers, type WalletRedemption } from "./voucher-status";
import { scheduleFrom } from "@/lib/schedule";

// The signed-in customer's vouchers: offers they claimed, and gift vouchers
// from businesses' automations. Pass an id to load just that one. Rows are
// limited to the customer's own by RLS and the user_id filter.

function firstRelation<T>(value: T | T[] | null): T | null {
    return Array.isArray(value) ? value[0] ?? null : value;
}

const giftLabels: Record<string, string> = {
    welcome: "Welcome gift",
    birthday: "Birthday treat",
    winback: "Come-back gift",
};

export async function getWallet(userId: string, id?: string): Promise<{ vouchers: WalletRedemption[]; error: boolean }> {
    const supabase = await createClient();

    let claimed = supabase
        .from("offer_redemptions")
        .select(
            `
                id,
                redemption_code,
                redeemed_at,
                used_at,
                offers (
                    slug,
                    title,
                    description,
                    discount,
                    availability,
                    schedule_days,
                    schedule_start,
                    schedule_end,
                    expires_at,
                    terms,
                    approval_status,
                    image_url,
                    businesses (
                        id,
                        slug,
                        name,
                        approval_status,
                        bio_accent,
                        business_handles ( handle, is_current ),
                        business_locations (
                            name,
                            address_line_1,
                            address_line_2,
                            city,
                            region,
                            postal_code,
                            street_private
                        )
                    )
                )
            `,
        )
        .eq("user_id", userId)
        .order("redeemed_at", { ascending: false, nullsFirst: false });

    let gifts = supabase
        .from("reward_vouchers")
        .select("id, code, kind, reward, terms, image_url, created_at, expires_at, used_at, businesses ( id, slug, name, bio_accent, business_handles ( handle, is_current ) )")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

    if (id) {
        claimed = claimed.eq("id", id);
        gifts = gifts.eq("id", id);
    }

    const [{ data, error }, { data: giftRows }] = await Promise.all([claimed, gifts]);

    if (error) {
        return { vouchers: [], error: true };
    }

    // Quiet hours are enforced only on Growth, so only a business on
    // Growth has a window worth warning anybody about. Telling somebody
    // their voucher will not scan before five, when it will, is the
    // kind of thing that stops them going in at all.
    const businessIds = [
        ...new Set(
            (data ?? [])
                .map((row) => firstRelation(firstRelation(row.offers)?.businesses)?.id)
                .filter((id): id is string => Boolean(id)),
        ),
    ];

    const { data: growthRows } = businessIds.length
        ? await supabase.rpc("businesses_with_growth", { requested_ids: businessIds })
        : { data: null };

    const enforces = new Set(
        ((growthRows ?? []) as { business_id: string }[]).map((row) => row.business_id),
    );

    const redemptions: WalletRedemption[] = (data ?? []).map((redemption) => {
        const offer = firstRelation(redemption.offers);
        const business = offer ? firstRelation(offer.businesses) : null;
        const locations = business?.business_locations;
        const location = locations ? firstRelation(locations) : null;

        return {
            id: redemption.id,
            code: redemption.redemption_code,
            claimedAt: redemption.redeemed_at,
            usedAt: redemption.used_at,
            offer: offer
                ? {
                    slug: offer.slug,
                    title: offer.title,
                    description: offer.description,
                    discount: offer.discount,
                    availability: offer.availability,
                    window:
                        business && enforces.has(business.id)
                            ? scheduleFrom(offer.schedule_days, offer.schedule_start, offer.schedule_end)
                            : null,
                    expiresAt: offer.expires_at,
                    terms: offer.terms,
                    approved: offer.approval_status === "approved" && business?.approval_status === "approved",
                    imageUrl: offer.image_url,
                }
                : null,
            business: business
                ? {
                      id: business.id,
                      slug: business.slug,
                      name: business.name,
                      address: addressParts(location).join(", "),
                      // The place's own colour and address, so the
                      // voucher is drawn in them (mockups 200 to 202).
                      accent: business.bio_accent ?? null,
                      handle:
                          (business.business_handles ?? []).find((one) => one.is_current)?.handle ??
                          null,
                  }
                : null,
        };
    });

    const giftVouchers: WalletRedemption[] = (giftRows ?? []).map((gift) => {
        const business = firstRelation(gift.businesses);

        return {
            id: gift.id,
            code: gift.code,
            claimedAt: gift.created_at,
            usedAt: gift.used_at,
            offer: {
                slug: null,
                title: gift.reward,
                description: null,
                discount: giftLabels[gift.kind] ?? "Gift",
                availability: "One use. Show the code or QR to staff.",
                window: null,
                expiresAt: gift.expires_at,
                // The business's own terms when they wrote some, and the
                // standing line when they did not. A gift carries what
                // it was issued with, so this is what the email said.
                terms: gift.terms ?? "A personal gift from the business. It can't be swapped for cash.",
                approved: true,
                imageUrl: gift.image_url,
            },
            business: business
                ? {
                      id: business.id,
                      slug: business.slug,
                      name: business.name,
                      address: "",
                      accent: business.bio_accent ?? null,
                      handle:
                          (business.business_handles ?? []).find((one) => one.is_current)?.handle ??
                          null,
                  }
                : null,
        };
    });

    const vouchers = [...giftVouchers, ...redemptions].sort((a, b) => (b.claimedAt ?? "").localeCompare(a.claimedAt ?? ""));

    return { vouchers, error: false };
}

// For the vouchers pages: the signed-in customer's vouchers, grouped by
// status. Sends anyone signed out to log in and back.
export async function getGroupedWallet(next: string) {
    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect(`/login?next=${encodeURIComponent(next)}`);
    }

    const { vouchers, error } = await getWallet(user.id);
    const groups = groupVouchers(vouchers);

    return {
        error,
        total: vouchers.length,
        // The wallet as one list, and as its groups: the page shows the
        // list, the filter counts the groups.
        all: sortVouchers([...groups.ready, ...groups.unavailable, ...groups.used, ...groups.expired]),
        groups,
        counts: { ready: groups.ready.length, used: groups.used.length, expired: groups.expired.length },
    };
}
