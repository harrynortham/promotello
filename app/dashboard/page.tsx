import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { PlaceNews, PlaceRowBox, type PlaceRow } from "@/components/place-row";
import { StampCardCardsLive } from "@/components/stamp-cards-live";
import { Skeleton } from "@/components/ui/skeleton";
import { bioAccent } from "@/lib/bio-sections";
import { holdsNothing, homeGreeting, homeSummary } from "@/lib/customer-home";
import { placeNews, type PlaceOffer } from "@/lib/place-news";
import { stillRunning } from "@/lib/offers";
import { createClient } from "@/utils/supabase/server";

import { Greeting, ReviewPrompt, SectionHead } from "./home-parts";
import { NothingYetHome } from "./nothing-yet-home";
import { OfferItem } from "./offers/offer-list";
import { groupVouchers } from "./offers/voucher-status";
import { getWallet } from "./offers/wallet";
import { CardTile } from "./stamp-cards/card-parts";
import { byLatestStamp, getStampCards, type CustomerStampCardCard } from "./stamp-cards/cards";

// The customer's home (227 phone, 228 desktop).
//
// Three sections, each a heading, a link to its full page and at most
// three things. A section with nothing in it is not drawn at all --
// no heading, no link, no dashed box saying what is missing, which is
// what 75 and 81 did three times over.

// Three on this page; the rest are behind the section's link.
const ON_THIS_PAGE = 3;

function LoadingState() {
    return (
        // The page is cream, and Skeleton's own bg-muted is a
        // light-theme token that reads as a cold near-white on it.
        // These tint from the ink instead (DASHBOARD-PAGES.md -- the
        // skeleton is part of the page).
        <div role="status" aria-label="Loading your home" className="flex flex-col gap-[18px]">
            {/* The greeting is 64 with its line under it, not one
                block: leaving the line out drops everything below by
                its height when the page lands. */}
            <div className="flex flex-col gap-1">
                <Skeleton className="h-[60px] w-72 rounded-xl bg-brand-ink/10" />
                <Skeleton className="h-[27px] w-80 max-w-full rounded-lg bg-brand-ink/10" />
            </div>

            {[1, 2].map((section) => (
                <div key={section} className="flex flex-col gap-3 lg:gap-6">
                    <Skeleton className="mt-1.5 h-[42px] w-48 rounded-lg bg-brand-ink/10 lg:mt-2.5" />

                    <div className="grid grid-cols-1 gap-3 lg:grid-cols-3 lg:gap-6">
                        {[1, 2, 3].map((card) => (
                            <Skeleton key={card} className="h-[369px] rounded-[26px] bg-brand-ink/10" />
                        ))}
                    </div>
                </div>
            ))}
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

type FollowRow = {
    business_id: string;
    businesses: {
        id: string;
        name: string;
        logo_url: string | null;
        bio_accent: string | null;
        business_handles: { handle: string; is_current: boolean }[] | null;
        business_locations: { region: string | null; city: string | null }[] | null;
    } | null;
};

type OfferRow = {
    id: string;
    business_id: string;
    discount: string | null;
    title: string | null;
    created_at: string;
    expires_at: string | null;
};

// One row a place, in the order the Places page has them, each with
// one line of what is latest there.
async function placesYouFollow(userId: string, today: string) {
    const supabase = await createClient();

    const [{ data: rows }, { data: held }] = await Promise.all([
        supabase
            .from("business_followers")
            .select(
                `business_id,
                 businesses (
                    id, name, logo_url, bio_accent,
                    business_handles ( handle, is_current ),
                    business_locations ( region, city )
                 )`,
            )
            .eq("user_id", userId),
        supabase.from("offer_redemptions").select("offer_id, offers ( business_id )").eq("user_id", userId),
    ]);

    const followed = ((rows ?? []) as unknown as FollowRow[]).filter((row) => row.businesses);

    if (followed.length === 0) return [];

    const ids = followed.map((row) => row.businesses!.id);

    // Every approved offer these places have, live or finished: which
    // of the two it is decides what the line says.
    const { data: offerRows } = await supabase
        .from("offers")
        .select("id, business_id, discount, title, created_at, expires_at")
        .eq("approval_status", "approved")
        .is("plan_paused_at", null)
        .in("business_id", ids)
        .order("created_at", { ascending: false });

    const { data: live } = await supabase
        .from("offers")
        .select("id")
        .eq("approval_status", "approved")
        .is("plan_paused_at", null)
        .or(stillRunning(today))
        .in("business_id", ids);

    const running = new Set(((live ?? []) as { id: string }[]).map((row) => row.id));

    const grabbedFrom = new Set(
        ((held ?? []) as unknown as { offers: { business_id: string } | null }[])
            .map((row) => row.offers?.business_id)
            .filter(Boolean) as string[],
    );

    const said = (row: OfferRow): PlaceOffer => ({
        headline: row.discount ?? row.title ?? "An offer",
        endsAt: row.expires_at,
        startedAt: row.created_at,
        expiresAt: row.expires_at,
    });

    const offers = (offerRows ?? []) as OfferRow[];

    return followed
        .map((row) => {
            const place = row.businesses!;
            const where = place.business_locations?.[0];
            const theirs = offers.filter((offer) => offer.business_id === place.id);

            // Newest first already, so the first match of each is the
            // one to speak about.
            const liveOne = theirs.find((offer) => running.has(offer.id)) ?? null;
            const endedOne = theirs.find((offer) => !running.has(offer.id)) ?? null;

            const news = placeNews(
                { live: liveOne ? said(liveOne) : null, ended: endedOne ? said(endedOne) : null },
                new Date(),
            );

            const place_: PlaceRow = {
                businessId: row.business_id,
                name: place.name,
                handle: place.business_handles?.find((one) => one.is_current)?.handle ?? null,
                area: where?.region ?? where?.city ?? null,
                logoUrl: place.logo_url,
                accent: bioAccent(place.bio_accent),
                // The same rule the Places page uses: a live offer
                // they have not taken.
                newOffer: Boolean(liveOne) && !grabbedFrom.has(place.id),
            };

            return { place: place_, news };
        })
        .sort((a, b) => a.place.name.localeCompare(b.place.name));
}

async function CustomerHome() {
    await connection();


    const supabase = await createClient();

    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login");
    }

    const today = new Date().toISOString().slice(0, 10);

    const [{ vouchers }, stampCards, places] = await Promise.all([
        getWallet(user.id),
        getStampCards(user.id),
        placesYouFollow(user.id, today),
    ]);

    const { ready } = groupVouchers(vouchers);

    const firstName =
        (typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name.split(" ")[0]) ||
        null;

    const greeting = homeGreeting(new Date(), firstName);

    // Somebody who holds nothing at all gets the page that says how
    // it fills up (216, 217) instead of a greeting over empty space.
    // Every voucher counts, whatever state it is in: an offer that
    // expired last month still means they have been round the loop.
    if (
        holdsNothing({
            stampCards: stampCards.length,
            offers: vouchers.length,
            follows: places.length,
        })
    ) {
        return <NothingYetHome greeting={greeting} />;
    }

    const live = stampCards.filter((card) => !card.finished);

    // Cards first, then offers, in the order each full page has them.
    const rewardReady = live.filter((card) => card.rewardReady).sort(byLatestStamp);
    const onTheGo = live.filter((card) => !card.rewardReady).sort(byLatestStamp);

    const { data: reviewPrompts } = await supabase.rpc("review_prompts_for_current_user");
    const prompts = (reviewPrompts ?? []) as ReviewPromptRow[];

    const readyToUse = [
        ...rewardReady.map((card) => ({ kind: "card" as const, card })),
        ...ready.map((item) => ({ kind: "offer" as const, item })),
    ].slice(0, ON_THIS_PAGE);

    return (
        <>
            {/* The cards here are drawn by the server, so a stamp
                landing at a counter moves nothing until it is asked
                again -- the same reason the stamp cards list says
                everyChange. */}
            <StampCardCardsLive userId={user.id} everyChange />

            <Greeting greeting={greeting} summary={homeSummary(rewardReady.length, ready.length)} />

            {readyToUse.length > 0 && (
                <section className="flex flex-col gap-3 lg:gap-6">
                    <SectionHead title="Ready to use" seeAll="All your offers" href="/dashboard/offers" />

                    <Grid label="Ready to use">
                        {readyToUse.map((thing) =>
                            thing.kind === "card" ? (
                                <CardTile key={thing.card.id} card={thing.card} />
                            ) : (
                                <OfferItem key={thing.item.voucher.id} item={thing.item} />
                            ),
                        )}
                    </Grid>
                </section>
            )}

            {onTheGo.length > 0 && (
                <section className="flex flex-col gap-3 lg:gap-6">
                    <SectionHead
                        title="Stamp cards on the go"
                        seeAll="All your stamp cards"
                        href="/dashboard/stamp-cards"
                    />

                    <Grid label="Stamp cards on the go">
                        {onTheGo.slice(0, ON_THIS_PAGE).map((card: CustomerStampCardCard) => (
                            <CardTile key={card.id} card={card} />
                        ))}
                    </Grid>
                </section>
            )}

            {places.length > 0 && (
                <section className="flex flex-col gap-3 lg:gap-6">
                    <SectionHead
                        title="From places you follow"
                        seeAll="All your places"
                        href="/dashboard/places"
                    />

                    <Grid label="From places you follow">
                        {places.slice(0, ON_THIS_PAGE).map(({ place, news }) => (
                            <PlaceRowBox
                                key={place.businessId}
                                place={place}
                                // No line at all for a place that has
                                // never had an offer: there is nothing
                                // true to put there (lib/place-news.ts).
                                foot={news ? <PlaceNews>{news}</PlaceNews> : undefined}
                            />
                        ))}
                    </Grid>
                </section>
            )}

            {prompts.length > 0 && (
                <section className="flex flex-col gap-3 lg:gap-6">
                    <h2 className="m-0 mt-1.5 font-heading text-[22px] font-extrabold tracking-[-0.5px] lg:mt-2.5 lg:text-[28px]">
                        How was your visit?
                    </h2>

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
                </section>
            )}
        </>
    );
}

// One a row on a phone, three on a desktop, each aligned to the top
// of its row -- the same grid as 220 to 222.
function Grid({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <ul
            aria-label={label}
            className="m-0 grid list-none grid-cols-1 gap-3 p-0 lg:grid-cols-3 lg:items-start lg:gap-6"
        >
            {children}
        </ul>
    );
}

export default function CustomerDashboardPage() {
    return (
        // The customer's lists share one column on a desktop (228).
        <div className="flex max-w-[1120px] flex-col gap-[18px] py-6">
            {/* No suggestion bar here. The birthday nudge was the
                first thing a brand-new customer met, above a greeting
                that had not said hello yet, and the first thing
                anybody else met every time they opened the app. It is
                going somewhere better; components/customer-
                announcements.tsx and lib/announcements.ts are still
                here, waiting for it. */}
            <Suspense fallback={<LoadingState />}>
                <CustomerHome />
            </Suspense>
        </div>
    );
}
