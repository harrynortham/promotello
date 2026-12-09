import { canManage } from "@/lib/manager-only";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
    FREE_LIVE_OFFER_LIMIT,
    businessHasPro,
    businessTier,
    isLiveOffer,
    plans,
} from "@/lib/billing";
import { FiPlus } from "react-icons/fi";

import { OfferGroups } from "./offer-groups-view";
import { RunAgainButton } from "./offer-buttons";
import { bestOffer, groupOffers, whyNotLive } from "./offer-groups";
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
        redirect(`/login?next=/business/${businessId}/offers`);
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

    // A member of the team has Home and "Used and stamped" and nothing
    // else (docs/ACCOUNT-MENU.md). The rail draws none of this, but the
    // address worked, and RLS then refused every write in silence (M8).
    //
    // Checked against the role already read rather than through
    // requireManager(), which would read the same row again (L11).
    if (!canManage(membership.role)) {
        redirect(`/business/${businessId}`);
    }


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
    //
    // The role came back with the membership read at the top of this
    // function. Asking again meant a second auth.getUser() and a
    // second business_members read -- two round trips for an answer
    // already in hand, on the page the brief measured as slow (L11).
    const mayBuy = canManage(membership.role);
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
        groups.ended.map((offer) => ({ id: offer.id, title: offer.title, used: offer.used })),
    );

    // The newest thing somebody could put on a poster, for the card
    // that suggests making one.
    const newestLive = groups.live.find((offer) => !whyNotLive(offer)) ?? null;

    // One extra read, and only when it is going to be shown.
    const { count: followerCount } = hasPro
        ? await supabase
              .from("business_followers")
              .select("user_id", { count: "exact", head: true })
              .eq("business_id", businessId)
        : { count: 0 };

    const followers = followerCount ?? 0;

    // Growth is the only plan where an offer can be held to its
    // hours, so it is the only one told about it.
    const tier = hasPro
        ? await businessTier(supabase, businessId).catch(() => "pro" as const)
        : ("free" as const);

    return (
        <div className="flex flex-col gap-6 text-brand-paper">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                    <h1 className="font-heading text-4xl font-extrabold tracking-tight">
                        Offers
                    </h1>

                    <p className="mt-2 text-lg text-[#A8A39A]">
                        One good offer beats five nobody remembers.
                    </p>
                </div>

                {canCreateOffer ? (
                    <Button variant="primary"
                        render={<Link href={`${base}/offers/new`} />}
                        nativeButton={false}
                        className="shrink-0"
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
                            className="shrink-0"
                        >
                            Go Pro for more offers
                        </Button>
                    )
                )}
            </header>

            {pausedOfferCount > 0 && (
                <Alert kind="plan">
                    <AlertTitle>
                        {pausedOfferCount === 1
                            ? "An offer is paused"
                            : `${pausedOfferCount} offers are paused`}
                    </AlertTitle>

                    <AlertDescription>
                        Free keeps your newest offer live and pauses the rest. They go back up
                        the moment you are on a paid plan again — nothing is deleted.
                    </AlertDescription>

                    <AlertAction>
                        <Link href={`/business/${businessId}/billing`}>See {plans.pro_monthly.name}</Link>
                    </AlertAction>
                </Alert>
            )}

            <div className="flex flex-wrap items-start gap-x-8 gap-y-8">
                <div className="min-w-0 flex-[3_1_460px]">
                    <OfferGroups base={base} groups={groups} />
                </div>

                {/* Worth knowing (docs/restyle/mockups/66). One
                    eyebrow above the column, then a card each: what
                    the plan does, and what the numbers say. */}
                <aside
                    aria-label="Worth knowing"
                    className="flex min-w-0 flex-[2_1_320px] flex-col gap-4"
                >
                    <span className="text-[13px] font-semibold uppercase tracking-[1.5px] text-[#A8A39A]">
                        Worth knowing
                    </span>

                    {/* One or the other, never both: the plan limit
                        for a business that has one, and what to do
                        with the offers for a business that does not. */}
                    {!hasPro && mayBuy ? (
                        <Card>
                            <CardHeading>
                                {FREE_LIVE_OFFER_LIMIT === 1
                                    ? "One live offer on Free."
                                    : `${FREE_LIVE_OFFER_LIMIT} live offers on Free.`}
                            </CardHeading>

                            <CardText>
                                Your Free plan runs{" "}
                                {FREE_LIVE_OFFER_LIMIT === 1 ? "one offer" : "these"} at a time. Pro
                                runs as many as you like.
                            </CardText>

                            <div>
                                <Button variant="primary" size="sm" render={<Link href="/pricing" />} nativeButton={false}>
                                    See Pro
                                </Button>
                            </div>
                        </Card>
                    ) : hasPro ? (
                        <Card>
                            <CardHeading>
                                {followers > 0
                                    ? "Every new offer goes to your followers."
                                    : "Get your first followers."}
                            </CardHeading>

                            <CardText>
                                {followers > 0
                                    ? `${followers === 1 ? "1 person follows" : `${followers} people follow`} you. They get an email the moment you put an offer live.`
                                    : "Nobody follows you yet. A poster by the door is the quickest way to change that."}
                            </CardText>

                            {/* Growth is the only plan where an offer
                                can be held to its hours, so it is the
                                only one told about it. */}
                            {tier === "growth" && newestLive && (
                                <CardText>
                                    <Link
                                        href={`${base}/offers/${newestLive.id}/edit`}
                                        className="underline underline-offset-4"
                                    >
                                        Set the hours it works in, so it only fills your quiet times.
                                    </Link>
                                </CardText>
                            )}

                            <div>
                                <Button
                                    variant="primary"
                                    size="sm"
                                    render={
                                        <Link
                                            href={newestLive ? `${base}/posters?for=${newestLive.id}` : `${base}/posters`}
                                        />
                                    }
                                    nativeButton={false}
                                >
                                    {newestLive ? "Make a poster for it" : "Make a poster"}
                                </Button>
                            </div>
                        </Card>
                    ) : null}

                    {/* Whenever there is anything to look back on.
                        With too little to go on it says so, rather
                        than leaving a business wondering where the
                        card went. */}
                    {offers.length > 0 && (
                        <Card>
                            <CardHeading>What worked best</CardHeading>

                            <CardText>
                                {best
                                    ? `Your ${best.title} offer brought in the most people: ${best.used} used it.`
                                    : "Not enough to go on yet. Once three offers have ended, we'll tell you which one brought the most people in."}
                            </CardText>

                            {best &&
                                (canCreateOffer ? (
                                    <div>
                                        <RunAgainButton offerId={best.id} />
                                    </div>
                                ) : (
                                    <CardText>
                                        {canManageOffers ? (
                                            <Link
                                                href={`${base}/billing`}
                                                className="underline underline-offset-4"
                                            >
                                                Running it again would be a second live offer. Go Pro
                                                for as many as you like.
                                            </Link>
                                        ) : (
                                            "Only an owner or admin can run an offer again."
                                        )}
                                    </CardText>
                                ))}
                        </Card>
                    )}
                </aside>
            </div>
        </div>
    );
}


// The three shapes the Worth knowing column is made of, with the
// mockup's values in one place rather than repeated on each card
// (docs/restyle/mockups/66).
function Card({ children }: { children: React.ReactNode }) {
    return (
        <section className="flex flex-col gap-3.5 rounded-[24px] bg-[#24221F] p-6 text-brand-paper">
            {children}
        </section>
    );
}

function CardHeading({ children }: { children: React.ReactNode }) {
    return (
        <h2 className="font-heading text-[24px] font-extrabold leading-[1.02] tracking-[-0.5px]">
            {children}
        </h2>
    );
}

function CardText({ children }: { children: React.ReactNode }) {
    return <p className="text-[15px] leading-[1.5] text-[#D9D4C8]">{children}</p>;
}

// The two buttons the mockup draws in these cards.

export default function BusinessOffersPage({ params }: PageProps) {
    return (
        <Suspense fallback={<OffersLoading />}>
            <OffersContent params={params} />
        </Suspense>
    );
}