import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { FiChevronDown, FiChevronLeft, FiMapPin } from "react-icons/fi";

import { CustomerFooter } from "@/components/site/customer-footer";
import { CustomerHeader } from "@/components/site/customer-header";
import { CustomerNav } from "@/components/site/customer-nav";
import { FollowNudge } from "@/components/follow-nudge";
import { LiveStampCardCard } from "@/components/live-stamp-card";
import { StampCardCardsLive } from "@/components/stamp-cards-live";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { directionsFor, getStampCards, placePath } from "@/app/dashboard/stamp-cards/cards";
import { qrSvg } from "@/lib/qr";
import { requestOrigin } from "@/lib/request-origin";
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

// 224 writes it long: a card is opened from a poster as often as from
// the list, and "Back" tells somebody who arrived that way nothing.
function BackLink() {
    return (
        <Link
            href="/dashboard/stamp-cards"
            className="inline-flex min-h-11 items-center gap-1.5 self-start text-[15px] font-semibold text-[#151412]"
        >
            <FiChevronLeft aria-hidden="true" className="size-[18px] shrink-0" />
            Your stamp cards
        </Link>
    );
}

function CardLoading() {
    return (
        <div role="status" aria-label="Loading your card" className="flex flex-col gap-3.5">
            <Skeleton className="h-11 w-40 rounded-full" />
            {/* The card's own shape, so the page does not jump when it
                arrives (DASHBOARD-PAGES.md). */}
            <Skeleton className="h-[640px] rounded-[24px]" />
            <div className="flex gap-2.5">
                <Skeleton className="h-[52px] flex-1 rounded-full" />
                <Skeleton className="h-[52px] flex-1 rounded-full" />
            </div>
        </div>
    );
}

// When they started it, and when it was last stamped (224). A card
// with no stamps on it has nothing to say about the second.
const STARTED = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });
const STAMPED = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" });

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

    const directions = directionsFor(business);
    const theirPage = placePath(business);

    return (
        <>
            {/* The card going grey is its own doing; the way on to the
                card that replaced it comes from the server. */}
            <StampCardCardsLive userId={user?.id} />

            <h1 className="sr-only">
                Your stamp card at {business?.name ?? "this business"}
            </h1>

            <BackLink />

            {/* The card is the first thing under the back link and the
                words come after it: on a small phone anything above it
                pushes the code off the bottom of the screen, and the
                code is what somebody at a counter is holding the phone
                out to show. */}
            <LiveStampCardCard
                cardId={card.id}
                id={card.programId}
                businessName={business?.name ?? "Business"}
                businessHref={theirPage}
                logoUrl={business?.logo_url}
                stampsRequired={card.stampsRequired}
                reward={card.reward}
                stamps={card.stamps}
                rewardsRedeemed={card.rewardsRedeemed}
                active={card.active}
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
                // What staff will do with it, which changes once the
                // card is full (226).
                // The card is the screen here, so the code is drawn
                // at the size 224 draws it rather than scaled to the
                // column.
                qrScale="page"
                qrNote={
                    card.finished
                        ? "This card is done. It stays here as part of your history."
                        : card.rewardReady
                          ? "Staff scan it to give you your reward."
                          : "Staff scan it and your stamp lands straight away."
                }
                // 224 draws a third line here, the card's own rule.
                // Nothing in the product stores one -- a programme has
                // terms, and those open under the card -- so the line
                // is left out rather than filled with the terms twice.
                facts={[
                    `Started ${STARTED.format(new Date(card.startedAt))}${
                        card.lastStampedAt
                            ? ` \u00b7 Last stamp ${STAMPED.format(new Date(card.lastStampedAt))}`
                            : ""
                    }`,
                ]}
                // Under the card instead, as 224 draws them.
                footLinks={false}
                className="border-brand-ink/10"
            />

            {/* Both at once on a phone, each taking half the row; one
                alone fills it. Ink is what the screen asks for and
                outline is the second choice (191). */}
            <div className="flex flex-wrap gap-2.5">
                {directions && (
                    <Button
                        render={<a href={directions} target="_blank" rel="noopener noreferrer" />}
                        nativeButton={false}
                        variant="ink"
                        className="flex-[1_1_150px]"
                    >
                        <FiMapPin aria-hidden="true" />
                        Get directions
                    </Button>
                )}

                {theirPage && (
                    <Button
                        render={<Link href={theirPage} />}
                        nativeButton={false}
                        variant="outline"
                        className="flex-[1_1_150px]"
                    >
                        See their page
                    </Button>
                )}
            </div>

            {card.terms && (
                <details className="group border-y border-[#CFC8B8]">
                    <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between font-heading text-[17px] font-extrabold [&::-webkit-details-marker]:hidden">
                        Card terms
                        <FiChevronDown
                            aria-hidden="true"
                            className="size-5 shrink-0 transition-transform group-open:rotate-180"
                        />
                    </summary>

                    <p className="m-0 whitespace-pre-line pb-4 text-[15px] leading-[1.55] text-[#4F4A42]">
                        {card.terms}
                    </p>
                </details>
            )}

            {business && !business.is_sample && !follows && !card.finished && (
                <FollowNudge
                    businessId={business.id}
                    businessName={business.name}
                    reason={`Get an email when ${business.name} has a new offer, and any treat they send you.`}
                />
            )}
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

            {/* 224: 14px down the top, 16px each side, 28px at the
                foot, and one 440px column on a desktop (225) -- the
                same column the voucher page stands in. */}
            <div className="flex-1 px-4 pb-7 pt-3.5">
                <div className="mx-auto flex max-w-[440px] flex-col gap-3.5">
                    <Suspense fallback={<CardLoading />}>
                        <Card {...props} />
                    </Suspense>
                </div>
            </div>

            <CustomerFooter variant="area" />
        </div>
    );
}
