import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { Skeleton } from "@/components/ui/skeleton";
import { getLiveOffers } from "@/lib/listings";
import { getVisitorContext } from "@/lib/visitor";
import { createClient } from "@/utils/supabase/server";

import { byNextReward, getStampCards } from "./stamp-cards/cards";
import { StampCard } from "@/components/stamp-card";
import {
    FollowRow,
    GrabbedOffer,
    Greeting,
    NothingYet,
    ReviewPrompt,
    RewardReady,
    SectionHead,
} from "./home-parts";
import { holdsNothing, homeGreeting, homeSummary } from "@/lib/customer-home";
import { NothingYetHome } from "./nothing-yet-home";
import { groupVouchers } from "./offers/voucher-status";
import { getWallet } from "./offers/wallet";

function LoadingState() {
    return (
        <div>
            <div className="mx-auto max-w-[1120px]">
                <Skeleton className="h-10 w-64 rounded-lg" />
                <div className="mt-8 grid gap-5 sm:grid-cols-3">
                    {[1, 2, 3].map((item) => (
                        <Skeleton key={item} className="h-28 rounded-xl" />
                    ))}
                </div>
                <Skeleton className="mt-10 h-64 rounded-xl" />
            </div>
        </div>
    );
}

type ReviewPromptRow = {
    business_id: string;
    business_name: string;
    logo_url: string | null;
    source: "voucher" | "stamp_card";
    happened_at: string;
};

// "today", "yesterday", or how many days back.
function visitedLabel(happenedAt: string) {
    const days = Math.floor((Date.now() - new Date(happenedAt).getTime()) / 86_400_000);

    if (days <= 0) return "today";
    if (days === 1) return "yesterday";

    return `${days} days ago`;
}

type FollowedPlace = {
    business_id: string;
    businesses: { slug: string | null; name: string } | null;
};

async function CustomerDashboardContent() {
    await connection();

    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login");
    }

    // Suggestions come from the city they're browsing, like the home page.
    const visitor = await getVisitorContext();

    const [{ vouchers }, stampCards, liveOffers] = await Promise.all([
        getWallet(user.id),
        getStampCards(user.id),
        getLiveOffers(visitor.city?.id),
    ]);


    const { ready } = groupVouchers(vouchers);

    const firstName =
        (typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name.split(" ")[0]) ||
        null;

    // What they can use, not what they have had: a count of spent
    // vouchers and finished cards is history, and this is the top of
    // the page somebody opens at a counter.

    const rewardReady = stampCards.filter((card) => card.rewardReady && !card.finished);
    const [first, ...alsoReady] = rewardReady;
    const cards = stampCards.filter((card) => !card.finished).sort(byNextReward).slice(0, 2);
    const grabbed = ready.slice(0, 2);

    const { data: reviewPrompts } = await supabase.rpc("review_prompts_for_current_user");
    const prompts = (reviewPrompts ?? []) as ReviewPromptRow[];

    const { data: followRows } = await supabase
        .from("business_followers")
        .select("business_id, businesses ( slug, name )")
        .eq("user_id", user.id)
        .limit(6);

    const followed = ((followRows ?? []) as unknown as FollowedPlace[]).filter(
        (row) => row.businesses,
    );

    const follows = followed.map((row) => {
        const place = row.businesses!;
        const offer = liveOffers.find((one) => one.business?.slug === place.slug);

        return {
            id: row.business_id,
            title: offer ? `${place.name} dropped an offer` : place.name,
            detail: offer ? offer.title : "Nothing new this week",
            href: offer && place.slug ? `/@${place.slug}` : null,
        };
    });

    const greeting = homeGreeting(new Date(), firstName);
    const summary = homeSummary(rewardReady.length, ready.length);

    // Somebody who holds nothing at all gets the page that says how
    // it fills up (216, 217) instead of three empty boxes. Every
    // voucher counts, whatever state it is in: an offer that expired
    // last month still means they have been round the loop once.
    if (
        holdsNothing({
            stampCards: stampCards.length,
            offers: vouchers.length,
            follows: followed.length,
        })
    ) {
        return <NothingYetHome greeting={greeting} />;
    }

    // Mockups 75 and 81 order these differently, and both orders are
    // deliberate. A phone leads with the reward and the cards, which
    // are what somebody opens this at a counter for; a desktop puts
    // the reward and the offers down the left and the cards beside
    // them, because there is room for both at once.
    const rewardPanel = first ? (
        <RewardReady
            reward={first.reward}
            placeName={first.business?.name ?? "Your card"}
            href={`/dashboard/stamp-cards#${first.programId}`}
            alsoReady={alsoReady.length}
        />
    ) : null;

    const offers = (
        <>
            <SectionHead
                title="Offers you&rsquo;ve grabbed"
                seeAll={grabbed.length > 0 ? "See all" : undefined}
                seeAllHref="/dashboard/offers"
            />

            {grabbed.length > 0 ? (
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                    {grabbed.map(({ voucher }) => (
                        <GrabbedOffer
                            key={voucher.id}
                            placeName={voucher.business?.name ?? "Promotello"}
                            title={voucher.offer?.title ?? "Your offer"}
                            when={voucher.offer?.availability ?? null}
                            href={`/dashboard/offers#${voucher.id}`}
                        />
                    ))}
                </ul>
            ) : (
                <NothingYet
                    line="Nothing grabbed yet. Find an offer and it waits here until you use it."
                    action="Find offers"
                    href="/offers"
                />
            )}
        </>
    );

    const yourCards = (
        <>
            <SectionHead
                title="Your stamp cards"
                seeAll={cards.length > 0 ? `See all ${stampCards.filter((card) => !card.finished).length}` : undefined}
                seeAllHref="/dashboard/stamp-cards"
            />

            {cards.length > 0 ? (
                <div className="flex flex-col gap-3.5">
                    {/* The card itself, which is what 81 draws -- the
                        same component the customer opens, not a row
                        standing in for it. */}
                    {cards.map((card) => (
                        <StampCard
                            key={card.id}
                            businessName={card.business?.name ?? "Your card"}
                            logoUrl={card.business?.logo_url ?? null}
                            stampsRequired={card.stampsRequired}
                            reward={card.reward}
                            stamps={card.stamps}
                            colour={card.cardColour}
                            header={card.cardHeader}
                            accent={card.cardAccent}
                            stampIcon={card.stampIcon}
                            qr={false}
                            href={`/dashboard/stamp-cards#${card.programId}`}
                        />
                    ))}
                </div>
            ) : (
                <NothingYet
                    line="No stamp cards yet. Join one at a place you go to and it collects itself."
                    action="Find places"
                    href="/explore"
                />
            )}
        </>
    );

    return (
        <>
            <Greeting greeting={greeting} summary={summary} />

            <div className="flex flex-col gap-[18px] lg:flex-row lg:items-start lg:gap-6">
                <div className="flex min-w-0 flex-1 flex-col gap-3.5">
                    {rewardPanel}

                    {/* A phone shows the cards next, a desktop keeps
                        them in the column beside this one. */}
                    <div className="contents lg:hidden">{yourCards}</div>

                    {offers}
                </div>

                <div className="flex min-w-0 flex-1 flex-col gap-3.5">
                    <div className="hidden lg:contents">{yourCards}</div>

                    <SectionHead title="New from places you follow" />

                    {follows.length > 0 ? (
                        <ul className="m-0 flex list-none flex-col p-0">
                            {follows.map((row) => (
                                <FollowRow
                                    key={row.id}
                                    title={row.title}
                                    detail={row.detail}
                                    href={row.href}
                                />
                            ))}
                        </ul>
                    ) : (
                        <NothingYet
                            line="You don&rsquo;t follow anywhere yet. Follow a place and its new offers land here."
                            action="Find places"
                            href="/explore"
                        />
                    )}
                    {prompts.length > 0 && (
                        <>
                            <SectionHead title="How was your visit?" />

                            <ul
                                aria-label="Review your recent visits"
                                className="m-0 flex list-none flex-col gap-3 p-0"
                            >
                                {prompts.map((prompt) => (
                                    <ReviewPrompt
                                        key={prompt.business_id}
                                        businessName={prompt.business_name}
                                        source={prompt.source}
                                        visited={visitedLabel(prompt.happened_at)}
                                        href={`/review/${prompt.business_id}?source=${prompt.source}`}
                                    />
                                ))}
                            </ul>
                        </>
                    )}
                </div>
            </div>
        </>
    );
}


export default function CustomerDashboardPage() {
    return (
        <div className="flex flex-col gap-[18px] py-6">
            {/* No suggestion bar here. The birthday nudge was the
                first thing a brand-new customer met, above a greeting
                that had not said hello yet, and the first thing
                anybody else met every time they opened the app. It is
                going somewhere better; components/customer-
                announcements.tsx and lib/announcements.ts are still
                here, waiting for it. */}
            <Suspense fallback={<LoadingState />}>
                <CustomerDashboardContent />
            </Suspense>
        </div>
    );
}
