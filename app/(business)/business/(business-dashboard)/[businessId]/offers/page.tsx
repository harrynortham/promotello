import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
    FREE_LIVE_OFFER_LIMIT,
    businessHasPro,
    isLiveOffer,
} from "@/lib/billing";
import { FiPlus } from "react-icons/fi";

import { OfferGroups } from "./offer-groups-view";
import { bestOffer, groupOffers } from "./offer-groups";
import { createClient } from "@/utils/supabase/server";
import { OffersLoading } from "@/components/dashboard-skeletons";

type PageProps = {
    params: Promise<{
        businessId: string;
    }>;
};

type OfferStatus = "pending" | "approved" | "rejected" | "suspended";

type Offer = {
    id: string;
    slug: string;
    title: string;
    category: string;
    discount: string;
    description: string;
    availability: string;
    expires_at: string;
    terms: string;
    image_url: string | null;
    approval_status: OfferStatus;
    review_reason: string | null;
    review_note: string | null;
    max_redemptions: number | null;
    redemption_count: number;
    plan_paused_at: string | null;
    // 20270331090000: waiting to start, unfinished, and paused by the
    // owner (which plan_paused_at is not).
    starts_at: string | null;
    draft_at: string | null;
    paused_at: string | null;
};

type BusinessSummary = {
    id: string;
    name: string;
    logo_url: string | null;
};

type Membership = {
    role: "owner" | "admin" | "member";
    businesses: BusinessSummary | BusinessSummary[] | null;
};

// What happens once an offer exists, for the empty state. Deliberately
// not sample offer cards: those read as offers the business already has.
async function OffersContent({ params }: PageProps) {
    await connection();

    const { businessId } = await params;
    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login");
    }

    const { data: membershipData } = await supabase
        .from("business_members")
        .select("role, businesses (id, name, logo_url)")
        .eq("business_id", businessId)
        .eq("user_id", user.id)
        .maybeSingle();

    if (!membershipData) {
        notFound();
    }

    const membership = membershipData as unknown as Membership;

    const canManageOffers =
        membership.role === "owner" || membership.role === "admin";

    const { data: offers, error } = await supabase
        .from("offers")
        .select(
            `
        id,
        slug,
        title,
        category,
        discount,
        description,
        availability,
        expires_at,
        terms,
        image_url,
        approval_status,
        review_reason,
        review_note,
        max_redemptions,
        redemption_count,
        plan_paused_at,
        starts_at,
        draft_at,
        paused_at
      `,
        )
        .eq("business_id", businessId)
        .order("created_at", { ascending: false });

    if (error) {
        throw new Error(`Could not read this business's offers: ${error.message}`);
    }

    const typedOffers = (offers ?? []) as Offer[];

    // Changes waiting to be read. The offer itself is still live with the
    // wording we approved, which is the part a business needs told.

    // How many vouchers each offer has, and how many were used. Counted
    // rather than read off offers.redemption_count: that column is the
    // limit's counter, kept by redeem_offer(), and what this panel is
    // about is the vouchers themselves. A business has a handful of
    // offers, so a count each beats dragging every voucher back here.
    const voucherCounts = await Promise.all(
        typedOffers.map(async (offer) => {
            const forOffer = () =>
                supabase
                    .from("offer_redemptions")
                    .select("id", { count: "exact", head: true })
                    .eq("offer_id", offer.id);

            const [claimed, used] = await Promise.all([
                forOffer(),
                forOffer().not("used_at", "is", null),
            ]);

            return { id: offer.id, claimed: claimed.count ?? 0, used: used.count ?? 0 };
        }),
    );

    const vouchersByOffer = new Map(
        voucherCounts.map((row) => [row.id, { claimed: row.claimed, used: row.used }]),
    );

    const hasPro = await businessHasPro(supabase, businessId);

    // Buying the plan is the owner's business, so somebody on the team
    // is not sold to (docs/ACCOUNT-MENU.md).
    const { data: viewer } = await supabase.auth.getUser();
    const { data: seat } = await supabase
        .from("business_members")
        .select("role")
        .eq("business_id", businessId)
        .eq("user_id", viewer.user?.id ?? "")
        .maybeSingle();
    const mayBuy = seat?.role === "owner" || seat?.role === "admin";
    const liveOfferCount = typedOffers.filter(isLiveOffer).length;
    // On Free the one offer slot may already be taken, in which case the
    // way forward is Pro rather than another Create offer button.
    const canCreateOffer =
        canManageOffers && (hasPro || liveOfferCount < FREE_LIVE_OFFER_LIMIT);
    const pausedOfferCount = typedOffers.filter(
        (offer) => offer.plan_paused_at !== null,
    ).length;

    const base = `/business/${businessId}`;

    // Each offer with its two real counts: grabbed is a claim
    // (redeem_offer writes the row), used is the scan at the counter.
    const withCounts = typedOffers.map((offer) => ({
        ...offer,
        grabbed: vouchersByOffer.get(offer.id)?.claimed ?? 0,
        used: vouchersByOffer.get(offer.id)?.used ?? 0,
    }));

    const today = new Date().toISOString().slice(0, 10);
    const groups = groupOffers(withCounts, today);


    const best = bestOffer(
        groups.ended.map((offer) => ({ title: offer.title, used: offer.used })),
    );

    return (
        <div className="flex flex-col gap-6 text-brand-paper">
            <header className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                    <h1 className="font-heading text-4xl font-extrabold tracking-tight">
                        Offers
                    </h1>

                    <p className="mt-2 text-lg text-[#A8A39A]">
                        One good offer beats five nobody remembers.
                    </p>
                </div>

                {canCreateOffer ? (
                    <Button
                        render={<Link href={`${base}/offers/new`} />}
                        nativeButton={false}
                        className="min-h-[52px] shrink-0 rounded-full px-[26px] font-heading text-base font-extrabold"
                    >
                        <FiPlus aria-hidden="true" />
                        Drop an offer
                    </Button>
                ) : (
                    // Free is already running its one. Saying so here
                    // beats a form that the plan-limit trigger
                    // refuses after they have written it.
                    canManageOffers && (
                        <Button
                            render={<Link href="/pricing" />}
                            nativeButton={false}
                            variant="onInk"
                            className="min-h-[52px] shrink-0 rounded-full px-[26px] text-base"
                        >
                            Go Pro for more offers
                        </Button>
                    )
                )}
            </header>

            {pausedOfferCount > 0 && (
                <Alert className="mt-6">
                    <AlertTitle>
                        {pausedOfferCount === 1
                            ? "An offer is paused"
                            : `${pausedOfferCount} offers are paused`}
                    </AlertTitle>

                    <AlertDescription>
                        Free keeps your newest offer live and pauses the rest. They go back up
                        the moment you are on a paid plan again — nothing is deleted.
                    </AlertDescription>
                </Alert>
            )}

            <div className="mt-8 flex flex-wrap items-start gap-x-8 gap-y-8">
                <div className="min-w-0 flex-[3_1_460px]">
                    <OfferGroups base={base} groups={groups} />
                </div>

                <aside className="flex min-w-0 flex-[1_1_260px] flex-col gap-5">
                    {!hasPro && mayBuy && (
                        <div className="rounded-3xl bg-[#24221F] p-6">
                            <p className="text-xs font-semibold uppercase tracking-[1.4px] text-[#A8A39A]">
                                Worth knowing
                            </p>

                            <h2 className="mt-2 font-heading text-xl font-extrabold tracking-tight">
                                {FREE_LIVE_OFFER_LIMIT === 1
                                    ? "One live offer on Free."
                                    : `${FREE_LIVE_OFFER_LIMIT} live offers on Free.`}
                            </h2>

                            <p className="mt-2 text-sm leading-6 text-[#D9D4C8]">
                                Your Free plan runs{" "}
                                {FREE_LIVE_OFFER_LIMIT === 1 ? "one offer" : "these"} at a time.
                                Pro runs as many as you like.
                            </p>

                            <Link
                                href="/pricing"
                                className="mt-4 inline-flex min-h-11 items-center rounded-full bg-brand-accent px-4 text-sm font-semibold text-brand-on-accent"
                            >
                                See Pro
                            </Link>
                        </div>
                    )}

                    {/* Only when the numbers say something. Three
                        ended offers with uses, and a clear winner --
                        otherwise this is a card telling a shop to
                        repeat a coincidence (offer-groups.ts). */}
                    {best && (
                        <div className="rounded-3xl bg-[#24221F] p-6">
                            <h2 className="font-heading text-xl font-extrabold tracking-tight">
                                What worked best
                            </h2>

                            <p className="mt-2 text-sm leading-6 text-[#D9D4C8]">
                                “{best.title}” brought in the most people: {best.used} came to
                                the counter.
                            </p>
                        </div>
                    )}
                </aside>
            </div>
        </div>
    );
}

export default function BusinessOffersPage({ params }: PageProps) {
    return (
        <Suspense fallback={<OffersLoading />}>
            <OffersContent params={params} />
        </Suspense>
    );
}