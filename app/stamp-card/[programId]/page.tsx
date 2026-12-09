import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { FiArrowRight } from "react-icons/fi";

import { CustomerFooter } from "@/components/site/customer-footer";
import { CustomerHeader } from "@/components/site/customer-header";
import { CustomerNav } from "@/components/site/customer-nav";
import { FollowNudge } from "@/components/follow-nudge";
import { LiveStampCardCard } from "@/components/live-stamp-card";
import { StampCardCardsLive } from "@/components/stamp-cards-live";
import { Skeleton } from "@/components/ui/skeleton";
import { getStampCards } from "@/app/dashboard/stamp-cards/cards";
import { qrSvg } from "@/lib/qr";
import { requestOrigin } from "@/lib/request-origin";
import { businessPath } from "@/lib/slugs";
import { createClient } from "@/utils/supabase/server";

// One card, on its own.
//
// Somebody who has just scanned a poster in a shop is standing at a
// counter with a phone in their hand, and the card is the only thing
// they want: not a list of the others, not a nudge about their
// birthday, not a page they have to scroll. So this is outside the
// customer dashboard's shell — the header and the footer, and the card
// in the first screenful.

export const metadata: Metadata = {
    title: "Your stamp card",
    robots: { index: false, follow: false },
};

type PageProps = { params: Promise<{ programId: string }> };

function CardLoading() {
    return (
        <div role="status" aria-label="Loading your card" className="space-y-4">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-[30rem] rounded-xl" />
        </div>
    );
}

async function Card({ params }: PageProps) {
    await connection();

    const { programId } = await params;
    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect(`/login?next=${encodeURIComponent(`/stamp-card/${programId}`)}`);
    }

    // A card joined as a guest with this email becomes theirs here, the
    // same as on the list: somebody can arrive at either first.
    await supabase.rpc("claim_guest_stamp_cards");

    const cards = await getStampCards(user.id);
    const card = cards.find((held) => held.programId === programId);

    // Not theirs, or not a card at all. The business's page is where it
    // is offered, and the list is where the rest of theirs are.
    if (!card) {
        notFound();
    }

    const origin = await requestOrigin();
    const qr = await qrSvg(`${origin}/stamp/${card.code}`);
    const business = card.business;

    // Asked on the card because this is the page somebody lands on when
    // they join and the one they hold out to be stamped -- the two
    // moments where coming back is already the point. Nothing is asked
    // of somebody who follows already.
    const { data: follows } = business
        ? await supabase
            .from("business_followers")
            .select("business_id")
            .eq("business_id", business.id)
            .eq("user_id", user.id)
            .maybeSingle()
        : { data: null };

    return (
        <>
            {/* The card going grey is its own doing; the way on to the
                card that replaced it comes from the server. */}
            <StampCardCardsLive userId={user?.id} />

            {/* The card is the first thing under the header and the
                words come after it: on a small phone anything above it
                pushes the code off the bottom of the screen, and the
                code is what somebody at a counter is holding the phone
                out to show. */}
            <h1 className="sr-only">
                Your stamp card at {business?.name ?? "this business"}
            </h1>

            <div>
                <LiveStampCardCard
                    cardId={card.id}
                    id={card.programId}
                    businessName={business?.name ?? "Business"}
                    businessHref={business ? businessPath(business) : "/businesses"}
                    logoUrl={business?.logo_url}
                    stampsRequired={card.stampsRequired}
                    reward={card.reward}
                    stamps={card.stamps}
                    rewardsRedeemed={card.rewardsRedeemed}
                    active={card.active}
                    terms={card.terms}
                    colour={card.cardColour}
                    header={card.cardHeader}
                    accent={card.cardAccent}
                    stampIcon={card.stampIcon}
                    code={card.code}
                    lastOne={card.closed && !card.finished && !card.rewardReady}
                    finished={card.finished}
                    newCardHref={
                        card.newCardProgramId ? `/stamp-card/${card.newCardProgramId}` : undefined
                    }
                    qr={<span className="block size-full" dangerouslySetInnerHTML={{ __html: qr }} />}
                    // A shade smaller than the list's, so the whole
                    // card lands inside the shortest phone's screen.
                    qrSize="size-44 sm:size-32"
                    className="border-brand-ink/10"
                />
            </div>

            <p className="mt-5 text-sm leading-6 text-brand-ink/70">
                {card.finished
                    ? "This card is done: the reward on it has been claimed, and it stays here as part of your history."
                    : "Show this when you pay and staff scan the code to add a stamp. Add the page to your home screen and it is one tap away when you pay."}
            </p>

            {business && !business.is_sample && !follows && !card.finished && (
                <FollowNudge
                    businessId={business.id}
                    businessName={business.name}
                    reason={`Get an email when ${business.name} has a new offer, and any treat they send you.`}
                />
            )}

            <Link
                href="/dashboard/stamp-cards"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-brand-accent-text underline-offset-4 hover:underline"
            >
                All my stamp cards
                <FiArrowRight aria-hidden="true" className="size-4" />
            </Link>
        </>
    );
}

export default function StampCardCardPage(props: PageProps) {


    return (
        <div className="flex min-h-dvh flex-col bg-[#F4F0E6] text-[#151412]">
            {/* Streamed for the reason app/dashboard/layout.tsx
                gives: the nav reads the current path, which is only
                known at request time, and a bare one fails the
                production build. */}
            {/* The bar, then the tabs at the foot. The stand-in has to
                be the ink the bar will be and the height it will be at
                this width, or the page opens with a cream gap that turns
                dark as the session arrives (mockup 206, scenario 5). */}
            <Suspense fallback={<div className="h-16 bg-brand-ink lg:h-[76px]" />}>
                <CustomerHeader />
            </Suspense>

            <Suspense fallback={null}>
                <CustomerNav />
            </Suspense>

            <div
                className="flex-1 px-6 pt-4 sm:px-10 sm:pt-8"
            >
                <div className="mx-auto max-w-lg">
                    <Suspense fallback={<CardLoading />}>
                        <Card {...props} />
                    </Suspense>
                </div>
            </div>

            <CustomerFooter variant="area" />
        </div>
    );
}
