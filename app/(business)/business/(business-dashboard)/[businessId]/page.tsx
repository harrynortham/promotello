import { Suspense } from "react";

import { ScanAndLookUp } from "./scan-and-look-up";
import Link from "next/link";
import { connection } from "next/server";

import { daysAgo } from "@/lib/dates";
import {
    setupSteps,
    type SetupState,
    type SetupStepId,
    type TodayStepId,
} from "@/lib/setup-steps";
import { absoluteUrl } from "@/lib/site";
import { handlePath } from "@/lib/slugs";
import { notFound } from "next/navigation";
import { FiCamera, FiExternalLink } from "react-icons/fi";

import {
    BusinessOnboardingChecklist,
    FinishSettingUpLink,
    SetupDoneCard,
    type ChecklistStep,
} from "@/components/business-onboarding-checklist";
import { FromYourEmail } from "@/components/from-your-email";
import { WhyNotApproved } from "@/components/why-not-approved";
import { reopenBusiness } from "./settings/actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { BackToFree } from "@/components/back-to-free";
import { loadWhatIsPaused } from "@/lib/what-is-paused";
import { TrialNeedsACard } from "@/components/trial-needs-a-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { businessHasPro, isLiveOffer } from "@/lib/billing";
import { helloLine } from "@/lib/hello-line";
import { readStarter, starterToShow } from "@/lib/starter";
import { businessPath } from "@/lib/slugs";
import { createClient } from "@/utils/supabase/server";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

type PageProps = {
    params: Promise<{
        businessId: string;
    }>;
    searchParams?: Promise<{ welcome?: string; reopened?: string; sent?: string; error?: string; scan?: string }>;
};

type OfferSummary = {
    id: string;
    title: string;
    approval_status: string;
    // What isLiveOffer needs: an expired or plan-paused offer is not
    // something to point a poster at. closed_at and review_requested_at
    // stood here and were never selected or read.
    expires_at: string;
    plan_paused_at: string | null;
    max_redemptions: number | null;
    redemption_count: number;
};

// Today's shape while it is still arriving.
//
// It was drawn for a page this one stopped being: a light-theme grey
// on #151412, four tiles where there are three, and two full-width
// slabs where the checklist and "So far" sit side by side. What
// loaded then jumped.
//
// Skeleton's own bg-muted is the light-theme token, so the pieces are
// tinted from the paper at the weight DarkPageLoading uses, and the
// boxes are the real ones: the title and its line, three tiles in the
// same sm:grid-cols-3, then flex-[3_1_460px] and flex-[2_1_300px]
// with the same gap-6, so nothing moves sideways when the page lands.
//
// The button is here too. It is the one thing on Today that is always
// in the same place, and leaving it out moved the title on arrival.
//
// The tall column's height is the one number that cannot be right for
// everybody: the checklist is 700px with all eight steps showing and
// shrinks as they are ticked off, down to a single line once it is
// put away. 700 is the case that matters -- a business new enough to
// still be waiting on this screen -- and the only thing below it is
// the footer, so being wrong costs a footer that settles rather than
// a page that rearranges itself.
function LoadingState() {
    return (
        <div>
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                    <Skeleton className="h-[50px] w-44 rounded-xl bg-brand-paper/10" />
                    <Skeleton className="mt-3 h-6 w-80 max-w-full rounded-lg bg-brand-paper/10" />
                </div>

                <Skeleton className="h-[52px] w-40 rounded-full bg-brand-paper/10" />
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-3">
                {[0, 1, 2].map((tile) => (
                    <Skeleton key={tile} className="h-[104px] rounded-[22px] bg-brand-paper/10" />
                ))}
            </div>

            <div className="mt-6 flex flex-wrap items-start gap-6">
                <Skeleton className="h-[700px] min-w-0 flex-[3_1_460px] rounded-3xl bg-brand-paper/15" />
                <Skeleton className="h-[240px] min-w-0 flex-[2_1_300px] rounded-3xl bg-brand-paper/10" />
            </div>
        </div>
    );
}

async function BusinessOverviewContent({ params, searchParams }: PageProps) {
    await connection();

    const { businessId } = await params;
    const search = await searchParams;
    const isWelcome = search?.welcome === "1";
    const supabase = await createClient();

    // Whose screen this is. Somebody on the team can open Today, but
    // the setup checklist is the owner's job and the steps are things
    // a member cannot do (docs/ACCOUNT-MENU.md). Signing in lands them
    // at the counter instead; this is for when they come here anyway.
    const { data: { user: viewer } } = await supabase.auth.getUser();
    const { data: seat } = await supabase
        .from("business_members")
        .select("role")
        .eq("business_id", businessId)
        .eq("user_id", viewer?.id ?? "")
        .maybeSingle();
    const canManage = seat?.role === "owner" || seat?.role === "admin";

    const { data: business } = await supabase
        .from("businesses")
        .select(
            `
                id,
                slug,
                name,
                category,
                description,
                logo_url,
                cover_image_url,
                website_url,
                contact_email,
                approval_status,
                review_reason,
                review_note,
                closed_at,
                review_requested_at,
                google_review_url,
                handle_chosen_at,
                bio_accent,
                bio_link_copied_at,
                setup_hidden_at,
                setup_done_seen_at,
                business_handles ( handle, is_current )
            `,
        )
        .eq("id", businessId)
        .single();

    if (!business) {
        notFound();
    }

    const weekAgo = daysAgo(7);
    // Midnight this morning, for "Just now".
    const startOfToday = new Date(new Date().setHours(0, 0, 0, 0)).toISOString();

    const [
        { data: offerRows },
        { count: redemptionCount },
        { count: weekRedemptions },
        { count: weekFollowers },
        { data: locations },
        { data: hours },
        { count: printedPosterCount },
        { count: stampCardCount },
        { count: pageViews },
        { count: stampsGiven },
        hasPro,
        { data: usedToday, count: usedTodayCount },
        { data: stampedToday, count: stampedTodayCount },
        starter,
        { data: trial },
    ] = await Promise.all([
        supabase
            .from("offers")
            .select(
                "id, title, approval_status, max_redemptions, redemption_count, expires_at, plan_paused_at",
            )
            .eq("business_id", businessId)
            .order("redemption_count", { ascending: false }),

        supabase
            .from("offer_redemptions")
            .select(
                `
                    id,
                    offers!inner (
                        business_id
                    )
                `,
                { count: "exact", head: true },
            )
            .eq("offers.business_id", businessId),

        // The same two, for the last seven days: what the overview
        // opens with is this week rather than all time, because a
        // number that only ever goes up stops being news.
        supabase
            .from("offer_redemptions")
            .select(
                `
                    id,
                    offers!inner (
                        business_id
                    )
                `,
                { count: "exact", head: true },
            )
            .eq("offers.business_id", businessId)
            .gte("created_at", weekAgo),

        supabase
            .from("business_followers")
            .select("business_id", { count: "exact", head: true })
            .eq("business_id", businessId)
            .gte("created_at", weekAgo),

        supabase
            .from("business_locations")
            .select("id")
            .eq("business_id", businessId),

        supabase
            .from("business_hours")
            .select("day_of_week")
            .eq("business_id", businessId),


        supabase
            // Printed, not made: a code sitting in the dashboard has never
            // been in a window. poster_printed_at is set when the poster is
            // printed or saved as a PDF.
            .from("qr_codes")
            .select("id", { count: "exact", head: true })
            .eq("business_id", businessId)
            .is("archived_at", null)
            .not("poster_printed_at", "is", null),

        supabase
            .from("stamp_card_programs")
            .select("id", { count: "exact", head: true })
            .eq("business_id", businessId),

        // Any at all ticks the step. Paused ones count: they uploaded
        // them, and being on Free is not a reason to be asked again for
        // something already done.

        supabase
            .from("page_views")
            .select("id", { count: "exact", head: true })
            .eq("business_id", businessId),
        // Stamps, not joins: the number is how many times somebody
        // stood at the counter, which is the thing a card is for.
        // stamp_card_events has no business of its own, so it is reached
        // through the cards and the programmes they belong to.
        supabase
            .from("stamp_card_events")
            .select("id, stamp_cards!inner ( stamp_card_programs!inner ( business_id ) )", {
                count: "exact",
                head: true,
            })
            .eq("kind", "stamp")
            .eq("stamp_cards.stamp_card_programs.business_id", businessId),
        businessHasPro(supabase, businessId),

        // "Just now": the last few vouchers used and stamps given
        // today. Three of each is plenty -- the panel shows three in
        // all and links to the full list.
        supabase
            .from("offer_redemptions")
            .select("id, used_at, redemption_code, offers!inner ( title, business_id ), profiles ( full_name )", {
                count: "exact",
            })
            .eq("offers.business_id", businessId)
            .not("used_at", "is", null)
            .gte("used_at", startOfToday)
            .order("used_at", { ascending: false })
            .limit(3),

        supabase
            .from("stamp_card_events")
            .select(
                "id, created_at, kind, stamp_cards!inner ( card_code, stamps, customer_name, stamp_card_programs!inner ( business_id, stamps_required ) )",
                { count: "exact" },
            )
            .eq("kind", "stamp")
            .eq("stamp_cards.stamp_card_programs.business_id", businessId)
            .gte("created_at", startOfToday)
            .order("created_at", { ascending: false })
            .limit(3),

        // The offer and the reward we put in their preview email, so
        // the first screen after claiming is the thing they said yes to
        // rather than a blank form (docs/LAUNCH-FUNNEL.md).
        readStarter(supabase, businessId),

        // A trial can now start without a card, and then the day it ends
        // is the day Pro stops. The billing page says so and an email
        // says so five days out; neither is where a business spends its
        // time (docs/LAUNCH-FUNNEL.md).
        supabase
            .from("subscriptions")
            .select("status, trial_end, has_payment_method")
            .eq("business_id", businessId)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
    ]);

    // One free trial per business (billing/actions.ts: trialEligible is
    // existing.length === 0). A business that has already had one is
    // offered a card form, not a trial, so offering it "Try Pro free" is
    // advertising something it cannot have.
    const trialSpent = Boolean(trial);

    // Only for a business that had a plan and lost it: a healthy one pays
    // nothing for these, which is why they are not in the batch above.
    const backToFree = trialSpent && !hasPro;
    const whatIsPaused = backToFree ? await loadWhatIsPaused(supabase, businessId) : null;

    const trialNeedsACard =
        trial?.status === "trialing" && trial.has_payment_method === false && trial.trial_end
            ? trial.trial_end
            : null;

    const offers = (offerRows ?? []) as OfferSummary[];

    // Only the halves they haven't done themselves.
    const fromEmail = starterToShow(starter, {
        hasOffer: offers.length > 0,
        hasStampCard: (stampCardCount ?? 0) > 0,
    });


    const approvedOffers = offers.filter(
        (offer) => offer.approval_status === "approved",
    );

    const lowInventoryOffers = approvedOffers.filter((offer) => {
        if (offer.max_redemptions === null) {
            return false;
        }

        const remaining =
            offer.max_redemptions - offer.redemption_count;

        return remaining <= 10 && remaining > 0;
    });

    const totalClaims = offers.reduce(
        (total, offer) => total + offer.redemption_count,
        0,
    );

    const base = `/business/${businessId}`;

    // Live: customers can find them, so there is something to measure.
    // Awaiting send: the page has not yet reached the bar that puts it in
    // front of us, which is a thing that happens rather than a thing they
    // do (20270123090000_the_queue_fills_itself.sql).
    const isLive = business.approval_status === "approved" && !business.closed_at;
    const awaitingSend = business.approval_status === "pending" && !business.review_requested_at;


    // The offer a poster would open: live, and approved, since a poster
    // cannot point at one still being checked. Whichever has been claimed
    // most, because the offers come back in that order and the one that
    // already works on people is the one worth putting in the window.
    const posterOffer =
        offers.find(
            (offer) => offer.approval_status === "approved" && isLiveOffer(offer),
        ) ?? null;

    // One poster is the ask, and it is finished by any of them: a poster
    // aimed at the business page still lands somebody on the page, where
    // the offers and the card are both there to take. A poster aimed at
    // one thing is better — it puts that thing straight on the phone —
    // but it is not the only door, and asking a business that has
    // already taped something up for a second and a third is a chore
    // list rather than help.
    //
    // What it is aimed at decides the words while they have none, so the
    // one poster they do make is the one worth most: the card if they
    // hand one out, otherwise the offer they are running.
    const hasPoster = Boolean(printedPosterCount);
    const posterFor = stampCardCount ? "stamp_card" : posterOffer?.id ?? null;

    // The eight steps, from the one list that defines them
    // (lib/setup-steps.ts). Today adds only what it takes to act on
    // each: where the button goes, what it says, and -- once a step is
    // done -- the answer it got, so a finished row shows their handle
    // rather than repeating the question.
    // Their address on Promotello, which is both the answer to the
    // handle step and the thing the bio-link step copies.
    const handle =
        (business.business_handles ?? []).find(
            (row: { handle: string; is_current: boolean }) => row.is_current,
        )?.handle ?? null;
    const bioLink = handle ? absoluteUrl(handlePath(handle)) : null;

    const setupState: SetupState = {
        choseHandle: Boolean(business.handle_chosen_at),
        choseColour: Boolean(business.bio_accent),
        hasLogo: Boolean(business.logo_url),
        hasDescription: Boolean(business.description?.trim()),
        hasAddress: Boolean(locations?.length),
        hasHours: Boolean(hours?.length),
        copiedLink: Boolean(business.bio_link_copied_at),
        hasOffer: offers.length > 0,
        hasPoster,
        sentForReview:
            Boolean(business.review_requested_at) || business.approval_status === "approved",
    };

    const doing: Record<
        TodayStepId,
        { href: string; action: string; short?: string; answer?: string }
    > = {
        handle: {
            href: `${base}/page`,
            action: "Change it",
            short: bioLink?.replace(/^https?:\/\//, "") ?? "Your address on Promotello",
            answer: bioLink?.replace(/^https?:\/\//, ""),
        },
        colour: { href: `${base}/page`, action: "Pick one", short: "It runs through your page." },
        logo: { href: `${base}/logo`, action: "Add it" },
        description: { href: `${base}/description`, action: "Write it" },
        place: {
            href: locations?.length ? `${base}/hours` : `${base}/address`,
            action: "Add them",
        },
        // The href is the link itself: this button copies rather than
        // navigates, and the card reads the address from here.
        bio_link: { href: bioLink ?? "", action: "Copy my link" },
        offer: { href: `${base}/offers/new`, action: "Drop an offer" },
        poster: {
            href: posterFor ? `${base}/posters/new?for=${posterFor}` : `${base}/posters`,
            action: "Make a poster",
        },
    };

    const checklist: ChecklistStep[] = setupSteps(setupState).map((step) => ({
        ...step,
        ...doing[step.id],
    }));
    const stepsLeft = checklist.filter((step) => !step.done).length;

    // Four states, three of which show something:
    //
    //   unfinished, not hidden   the card
    //   unfinished, hidden       one line that brings it back
    //   finished, not yet seen   the "You're set" card, once
    //   finished, seen           nothing; Today is the ordinary page
    const checklistHidden = Boolean(business.setup_hidden_at);
    const showSetupDone = stepsLeft === 0 && !business.setup_done_seen_at;

    // "Saturday 28 November", in the shop's own time rather than the
    // server's: a dashboard that says yesterday is worse than one that
    // says nothing (docs/restyle/mockups/92).
    const today = new Intl.DateTimeFormat("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
        timeZone: DEFAULT_TIME_ZONE,
    }).format(new Date());

    // A shop with nothing to count yet. Not "unfinished checklist":
    // somebody can be four steps in and already have had a customer,
    // and "Welcome in." over a real number would be daft.
    const stillSettingUp = stepsLeft > 0 && !weekRedemptions && !offers.length;

    const canScan = isLive && Boolean(posterOffer || stampCardCount);
    const checklistDone = stepsLeft === 0;
    // Always open for somebody on the team: scanning is the whole
    // reason they are here, and the checklist it otherwise waits for
    // is the owner's to finish, not theirs.
    const showScan = canScan && (checklistDone || !canManage || search?.scan === "1");

    // Beside the checklist for an owner, and on its own for somebody
    // on the team, who gets no checklist -- it used to be nested
    // inside it, so hiding one hid both.
    type JustNow = { id: string; kind: "offer" | "stamp"; what: string; who: string; at: string };

    const justNow: JustNow[] = [
        ...((usedToday ?? []) as unknown as {
            id: string;
            used_at: string;
            offers: { title: string } | null;
            profiles: { full_name: string | null } | null;
        }[]).map((row) => ({
            id: row.id,
            kind: "offer" as const,
            what: row.offers?.title ?? "An offer",
            who: row.profiles?.full_name?.trim() || "A customer",
            at: row.used_at,
        })),
        ...((stampedToday ?? []) as unknown as {
            id: string;
            created_at: string;
            stamp_cards: {
                card_code: string;
                stamps: number;
                customer_name: string | null;
                stamp_card_programs: { stamps_required: number } | null;
            } | null;
        }[]).map((row) => ({
            id: row.id,
            kind: "stamp" as const,
            what: `Stamp ${row.stamp_cards?.stamps ?? 0} of ${
                row.stamp_cards?.stamp_card_programs?.stamps_required ?? 0
            }`,
            // No name on a guest card, so the code's tail, which is
            // what is printed on the card they are holding.
            who:
                row.stamp_cards?.customer_name?.trim() ||
                `Card ending ${(row.stamp_cards?.card_code ?? "").slice(-4)}`,
            at: row.created_at,
        })),
    ]
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, 3);

    // The week in three numbers.
    //
    // Defined once and placed twice rather than written out
    // twice: on a wide screen they sit under the heading where
    // they always have, and on a phone they go below the
    // checklist. A business still working through its setup opens
    // Today to do the next thing, and three zeros above it is a
    // screen answering a question nobody has asked yet.
    //
    // The hidden copy is display:none, so a screen reader is read
    // the one that is showing and not both.
    // Three zeros are not a dashboard, they are a reminder that
    // nothing has happened yet -- which the checklist underneath is
    // already saying, better. So the numbers wait for two things: a
    // finished setup, and something to count.
    //
    // Once both are true they are the first thing under the greeting,
    // which is where a business that is actually trading wants them.
    const hasNumbers =
        (weekRedemptions ?? 0) > 0 ||
        (weekFollowers ?? 0) > 0 ||
        Math.max((totalClaims ?? 0) - (redemptionCount ?? 0), 0) > 0;
    const numbers = isLive && stepsLeft === 0 && hasNumbers ? (
                <dl className="mt-8 grid gap-4 sm:grid-cols-3">
                    {[
                        {
                            value: weekRedemptions ?? 0,
                            label: "walked in and used it",
                        },
                        {
                            value: weekFollowers ?? 0,
                            label: "new faces this week",
                        },
                        {
                            // Claimed and not yet spent: people who
                            // mean to come in and have not yet.
                            value: Math.max((totalClaims ?? 0) - (redemptionCount ?? 0), 0),
                            label: "still holding a coupon",
                        },
                    ].map((tile) => (
                        <div
                            key={tile.label}
                            className="rounded-[22px] bg-[#24221F] px-6 py-5"
                        >
                            <dt className="sr-only">{tile.label}</dt>
                            <dd>
                                <span className="block font-heading text-4xl font-extrabold tracking-tight">
                                    {tile.value}
                                </span>
                                <span className="mt-1 block text-sm text-brand-paper/60">
                                    {tile.label}
                                </span>
                            </dd>
                        </div>
                    ))}
                </dl>
    ) : null;

    // What the line under the greeting says, from the counts already
    // read above (lib/hello-line.ts).
    const cameInToday = (usedTodayCount ?? 0) + (stampedTodayCount ?? 0);

    const soFar = (
                    <section
            aria-labelledby="so-far"
            className="flex min-w-0 flex-[2_1_300px] flex-col gap-[18px] rounded-3xl bg-[#24221F] p-[26px]"
        >
            <h2 id="so-far" className="font-heading text-[22px] font-extrabold">
                So far
            </h2>

            <dl className="flex flex-wrap gap-3">
                {[
                    // "1 people grabbed an offer" is what the first
                    // one ever reads, which is the number a business
                    // cares most about seeing (L6).
                    {
                        value: totalClaims ?? 0,
                        label:
                            totalClaims === 1
                                ? "person grabbed an offer"
                                : "people grabbed an offer",
                    },
                    {
                        value: stampsGiven ?? 0,
                        label: stampsGiven === 1 ? "stamp given" : "stamps given",
                    },
                    { value: pageViews ?? 0, label: "looked at your page" },
                ].map((tile) => (
                    <div key={tile.label} className="min-w-0 flex-[1_1_180px]">
                        <dt className="sr-only">{tile.label}</dt>
                        <dd>
                            <span className="block font-heading text-4xl font-extrabold tracking-tight">
                                {tile.value}
                            </span>
                            <span className="mt-1 block text-sm text-brand-paper/60">
                                {tile.label}
                            </span>
                        </dd>
                    </div>
                ))}
            </dl>

            <p className="text-sm text-brand-faint-on-ink">
                These fill up once your link is in your bio and a poster is in the
                window.
            </p>
        </section>
    );

    return (
        <div className="space-y-8">
            {/* The overview opens with a sentence rather than a
                dashboard (docs/restyle/mockups/_superseded/01-dashboard-today.html).
                The number is the week's, and the words around it say
                what it means without anybody having to work it out.

                Before there is anything to count it says what happens
                next instead, because "0 people grabbed your offer" is a
                worse first screen than no screen at all. */}
            <section>
                {/* Two openings. A shop with nothing to count says
                    hello (docs/restyle/mockups/91); one with a day
                    behind it says what day it is and gets on with the
                    numbers (mockup 92). Reciting three zeros under
                    "This week on your street" was the worst of both. */}
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div className="min-w-0">
                        <h1 className="max-w-3xl font-heading text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
                            {stillSettingUp
                                ? "Welcome in."
                                : !isLive
                                    ? "Your page is nearly ready."
                                    : business.name}
                        </h1>

                        <p className="mt-3 max-w-2xl text-[17px] text-brand-muted-on-ink">
                            {stillSettingUp
                                ? "Nothing live yet. Your street's waiting."
                                : !isLive
                                    ? "We are reading your page. Nothing to do but wait."
                                    : `${today}. ${helloLine({
                                          cameInToday,
                                          somethingLive: canScan,
                                          pageIsLive: isLive,
                                      })}`}
                        </p>
                    </div>

                    {/* One thing to press, and which one depends on
                        whether there is a page to look at yet. */}
                    <div className="flex flex-wrap gap-2.5">
                        {canScan && !showScan && (
                            <Button
                                render={<Link href="?scan=1" scroll={false} />}
                                nativeButton={false}
                                variant="onInk"
                                className="shrink-0"
                            >
                                <FiCamera aria-hidden="true" />
                                Scan a code
                            </Button>
                        )}

                        {/* Nothing here for somebody on the team: a new
                            offer is the owner's to write, and /offers/new
                            turns them away anyway (docs/ACCOUNT-MENU.md). */}
                        {canManage && (stillSettingUp ? (
                            bioLink && (
                                <Button
                                    render={<Link href={bioLink} target="_blank" rel="noreferrer" />}
                                    nativeButton={false}
                                    variant="onInk"
                                >
                                    View my page
                                </Button>
                            )
                        ) : (
                            <Button variant="primary"
                                render={<Link href={`${base}/offers/new`} />}
                                nativeButton={false}
                            >
                                Drop an offer
                            </Button>
                        ))}
                    </div>
                </div>

                {showScan ? (
                    <div className="mt-8">
                        <ScanAndLookUp
                            businessId={businessId}
                            hasStampCard={Boolean(stampCardCount) && hasPro}
                        />
                    </div>
                ) : null}

                {/* Just now: the last three things that happened,
                    so somebody behind the phone can see a scan landed
                    without opening another page. Hidden until there is
                    something, because an empty list of today's work
                    says less than no list. */}
                {isLive && !stillSettingUp && justNow.length > 0 && (
                    <section className="mt-6 flex flex-col gap-[18px] rounded-[24px] bg-[#24221F] p-[26px]">
                        <h2 className="font-heading text-[22px] font-extrabold tracking-normal">
                            Just now
                        </h2>

                        <ul className="m-0 flex list-none flex-col p-0">
                            {justNow.map((row) => (
                                <li
                                    key={row.id}
                                    className="flex min-h-[56px] items-center gap-3 border-t border-[#3A3731] py-1.5"
                                >
                                    <span
                                        className={`min-w-16 flex-none rounded-[6px] border-2 px-1.5 py-[3px] text-center text-[11px] font-semibold uppercase tracking-[1px] ${
                                            row.kind === "offer"
                                                ? "border-brand-paper text-brand-paper"
                                                : "border-brand-accent text-brand-accent"
                                        }`}
                                    >
                                        {row.kind === "offer" ? "Offer" : "Stamp"}
                                    </span>

                                    <span className="flex min-w-0 flex-1 flex-col">
                                        <span className="truncate text-[16px] font-semibold">
                                            {row.what}
                                        </span>
                                        <span className="truncate text-[13px] text-[#A8A39A]">
                                            {row.who}
                                        </span>
                                    </span>

                                    <span className="text-[14px] text-[#A8A39A]">
                                        {new Date(row.at)
                                            .toLocaleTimeString("en-GB", {
                                                hour: "numeric",
                                                minute: "2-digit",
                                                hour12: true,
                                            })
                                            .replace(/\s/g, "")
                                            .toLowerCase()}
                                    </span>
                                </li>
                            ))}
                        </ul>

                        <Link
                            href={`${base}/used-and-stamped`}
                            className="inline-flex min-h-[44px] items-center self-start text-[15px] font-semibold"
                        >
                            See everything used and stamped
                        </Link>
                    </section>
                )}

                {numbers}
            </section>

            {/* The owner's banner. "Pick up from the steps below" points
                at a checklist a member never sees -- Today draws no
                setup steps for one (docs/ACCOUNT-MENU.md) -- and
                "<place> is set up" is news to whoever set it up, not to
                somebody who has just been added to the team (L7). */}
            {isWelcome && !awaitingSend && canManage && (
                <Alert kind="success">
                    <AlertTitle>Welcome to Promotello, {business.name} is set up</AlertTitle>
                    <AlertDescription>
                        {business.approval_status === "approved"
                            ? "Your business is live. Pick up from the steps below."
                            : business.review_requested_at
                                ? "Our team checks every new business before it appears publicly. You can set everything up in the meantime, starting with the steps below."
                                : "It's yours now, and nothing is public yet. Have a look through what we set up and change anything that isn't right."}
                    </AlertDescription>
                </Alert>
            )}

            {business.closed_at && (
                <Alert kind="warning">
                    <AlertTitle>This business is closed</AlertTitle>
                    <AlertDescription>
                        <p>
                            Its page is down, its offers aren&apos;t showing and
                            nobody new can join its stamp card. Nothing has been deleted,
                            and the stamps and vouchers your customers are holding are
                            still theirs. Anything else you run is unaffected.
                        </p>

                        <form action={reopenBusiness} className="mt-4">
                            <input type="hidden" name="businessId" value={businessId} />
                            <Button variant="primary" type="submit" size="sm">
                                Reopen {business.name}
                            </Button>
                        </form>
                    </AlertDescription>
                </Alert>
            )}

            {search?.reopened && !business.closed_at && (
                <Alert kind="success">
                    <AlertTitle>{business.name} is open again</AlertTitle>
                    <AlertDescription>
                        Its page is back exactly as it was, with its offers and
                        its stamp card.
                    </AlertDescription>
                </Alert>
            )}

            {search?.error === "reopen" && (
                <Alert kind="error">
                    <AlertTitle>We couldn&apos;t reopen it</AlertTitle>
                    <AlertDescription>Please try again.</AlertDescription>
                </Alert>
            )}

            {awaitingSend && (
                <Alert kind="info" id="send-for-review" className="scroll-mt-24">
                    <AlertTitle>Your page isn&apos;t live yet</AlertTitle>
                    <AlertDescription>
                        {/* There is nothing to press any more, and
                            nothing to wait for: the page publishes
                            itself once it is a listing
                            (20270409090000_a_finished_page_goes_live).
                            It used to say "nothing is public until
                            we've checked it", which stopped being true
                            that day. */}
                        <p>
                            {isWelcome ? "It's yours now. " : ""}Open it to see what a customer
                            would see, and work down the list below. It goes live on its own
                            once it has a description, an address and your opening hours —
                            nothing to send, and nobody to wait for. We read it afterwards.
                        </p>

                        {/* "This page" read as the dashboard, which is where they
                            are standing. The page it means is a click away. */}
                        <div className="mt-4 flex flex-wrap items-center gap-2">
                            <Button
                                render={<Link href={businessPath(business)} target="_blank" rel="noreferrer" />}
                                nativeButton={false}
                                variant="onInk"
                                size="sm"
                            >
                                See your page
                                <FiExternalLink aria-hidden="true" />
                            </Button>

                        </div>
                    </AlertDescription>
                </Alert>
            )}

            {business.approval_status === "pending" && business.review_requested_at && !isWelcome && (
                <Alert kind="info">
                    <AlertTitle>{business.name} is with us</AlertTitle>
                    <AlertDescription>
                        We check every page before it goes live — usually the same
                        day — and we&apos;ll email you the moment yours does. Carry
                        on in the meantime: everything here works, and your offers are
                        read one by one as you write them.
                    </AlertDescription>
                </Alert>
            )}

            {(business.approval_status === "rejected" || business.approval_status === "suspended") && (
                <div className="space-y-3">
                    <Alert kind="error">
                        <AlertTitle>
                            {business.approval_status === "rejected" ? "Your business wasn't approved" : "Your business is suspended"}
                        </AlertTitle>
                        <AlertDescription>
                            It isn&apos;t visible to customers.{" "}
                            {business.approval_status === "suspended"
                                ? "Nothing is deleted: your offers, your stamp cards and their stamps are all still here."
                                : null}{" "}
                            <Link href="/contact" className="underline underline-offset-4">
                                Contact us
                            </Link>{" "}
                            and we&apos;ll help sort it out.
                        </AlertDescription>
                    </Alert>

                    {/* The reason, where they are when they read the
                        banner — rather than in an email they have to go
                        and find. */}
                    <WhyNotApproved
                        of="business"
                        action={business.approval_status === "suspended" ? "suspended" : "rejected"}
                        reason={business.review_reason}
                        note={business.review_note}
                    />
                </div>
            )}

            {/* Both of these ask for a card, and both link to
                Billing, which sits under a tab somebody on the team
                cannot open. Paying for the place is the owner's
                business (docs/ACCOUNT-MENU.md). */}
            {canManage && trialNeedsACard && (
                <TrialNeedsACard businessId={businessId} trialEnd={trialNeedsACard} />
            )}

            {canManage && whatIsPaused && (
                <BackToFree businessId={businessId} standing={whatIsPaused} />
            )}

            {/* Above the checklist: what they came for comes before the
                list of what we want from them. */}
            <FromYourEmail businessId={businessId} offer={fromEmail.offer} card={fromEmail.card} />

            {/* The checklist, what is left of it when it is put away,
                or the card that says it is done -- never more than one
                (docs/restyle/mockups/91 to 93). */}
            {!canManage ? (
                soFar
            ) : showSetupDone ? (
                <SetupDoneCard businessId={businessId} total={checklist.length} />
            ) : stepsLeft > 0 ? (
                /* The checklist, and beside it on a wide screen the
                   numbers it is working towards -- below it on a phone
                   (docs/restyle/mockups/91 and 93). Zeros included:
                   the panel says what fills them rather than hiding
                   until there is something to boast about.
                
                   Putting the card away does not put the numbers away
                   with it. Hidden, the wide column is one line that
                   brings it back, and "So far" stays where it was --
                   otherwise Today is an empty screen for exactly the
                   shop that needs it least. */
                <div className="flex flex-wrap items-start gap-6">
                    <div className="min-w-0 flex-[3_1_460px]">
                        {checklistHidden ? (
                            <FinishSettingUpLink businessId={businessId} left={stepsLeft} />
                        ) : (
                            <BusinessOnboardingChecklist businessId={businessId} steps={checklist} />
                        )}
                    </div>

                    {soFar}
                </div>
            ) : null}

            {lowInventoryOffers.length > 0 && (
                <Alert kind="warning">
                    <AlertTitle>
                        Offers nearing their limits
                    </AlertTitle>

                    <AlertDescription>
                        {lowInventoryOffers.length} offer
                        {lowInventoryOffers.length === 1 ? "" : "s"} has
                        limited redemptions remaining.
                    </AlertDescription>
                </Alert>
            )}

            {/* Offer performance, Recent redemptions and Quick actions
                were here. Today is the day, not a report: mockups 91 to
                93 draw the numbers, the checklist and one way to drop
                an offer, and nothing else.

                None of that is lost. Per-offer figures are on the offer
                itself and under How it's going; the latest vouchers are
                At the counter; and every quick action was a second door
                to a place the rail already leads.

                Sharing went with them. The page link is still copyable
                from My page, which is where somebody goes to look at
                the page anyway; the share pictures and the WhatsApp
                hand-off are gone from the dashboard. */}
        </div>
    );
}

export default function BusinessOverviewPage({ params, searchParams }: PageProps) {
    return (
        <Suspense fallback={<LoadingState />}>
            <BusinessOverviewContent params={params} searchParams={searchParams} />
        </Suspense>
    );
}