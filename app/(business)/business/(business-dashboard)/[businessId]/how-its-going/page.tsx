import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { businessTier } from "@/lib/billing";
import {
    comparedWithBefore,
    londonDay,
    periodFrom,
    periods,
    quietestDay,
    rangeFor,
    turnUpLine,
    type PeriodId,
} from "@/lib/how-its-going";
import { readRepeatVisits } from "@/lib/repeat-visits";
import { createClient } from "@/utils/supabase/server";
import { Charts, type Step } from "./how-its-going";
import { RepeatVisitsPanel } from "./repeat-visits-panel";

// How it's going (docs/restyle/mockups/69-dashboard-how-its-going.html).
//
// The rule the whole page is built on: never show a number the data
// cannot back. Where a figure would be a guess the section says so in
// plain words instead, and a business with nothing yet sees a page
// that looks finished rather than a wall of zeros.

type PageProps = {
    params: Promise<{ businessId: string }>;
    searchParams: Promise<{ show?: string }>;
};

type OfferRow = {
    id: string;
    title: string;
    redemption_count: number;
    approval_status: string;
};

const CARD = "flex flex-col gap-[18px] rounded-[24px] bg-[#24221F] p-[26px]";
const HEADING = "m-0 font-heading text-[22px] font-extrabold";
const CAPTION = "m-0 text-[15px] leading-[1.5] text-[#D9D4C8]";

function LoadingState() {
    return (
        <div className="flex flex-col gap-6 text-brand-paper">
            <div className="flex flex-col gap-3">
                <Skeleton className="h-10 w-72 rounded-2xl bg-brand-paper/10" />
                <Skeleton className="h-5 w-96 max-w-full rounded-lg bg-brand-paper/10" />
                <Skeleton className="h-11 w-full max-w-[460px] rounded-full bg-brand-paper/10" />
            </div>

            {/* The hero, which is the shape people wait for. */}
            <Skeleton className="h-[176px] w-full rounded-[28px] bg-brand-paper/15" />

            {[1, 2, 3].map((one) => (
                <Skeleton key={one} className="h-[240px] w-full rounded-[24px]" />
            ))}

            <div className="flex flex-wrap gap-6">
                {[1, 2, 3].map((one) => (
                    <Skeleton key={one} className="h-[104px] flex-[1_1_180px] rounded-[24px]" />
                ))}
            </div>
        </div>
    );
}

function Tile({ value, label, note }: { value: number; label: string; note?: string }) {
    return (
        <div className="flex flex-[1_1_180px] flex-col gap-1.5 rounded-[24px] bg-[#24221F] p-6">
            <span className="font-heading text-[44px] font-extrabold leading-[0.95] tracking-[-1.5px] tabular-nums">
                {value}
            </span>
            <span className="text-[15px] font-semibold">{label}</span>
            {note && <span className="text-[13px] text-[#A8A39A]">{note}</span>}
        </div>
    );
}

export default function AnalyticsPage(props: PageProps) {
    return (
        <Suspense fallback={<LoadingState />}>
            <Analytics {...props} />
        </Suspense>
    );
}

async function Analytics({ params, searchParams }: PageProps) {
    await connection();

    const { businessId } = await params;
    const { show } = await searchParams;
    const period: PeriodId = periodFrom(show);

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) redirect(`/login?next=/business/${businessId}/how-its-going`);

    const { data: membership } = await supabase
        .from("business_members")
        .select("role")
        .eq("business_id", businessId)
        .eq("user_id", user.id)
        .maybeSingle();

    if (!membership || !["owner", "admin"].includes(membership.role)) {
        // Home, not Offers: Offers is manageOnly too, and sending
        // them there was one locked door opening onto another (M8).
        redirect(`/business/${businessId}`);
    }

    const { data: business } = await supabase
        .from("businesses")
        .select("id, name, created_at")
        .eq("id", businessId)
        .single();

    if (!business) notFound();

    const today = londonDay(new Date());
    const joined = londonDay(new Date(business.created_at));
    const range = rangeFor(period, today, joined);
    const chosen = periods.find((p) => p.id === period);
    const word = chosen?.word ?? "";

    const [{ data: figures, error }, tier, { data: repeatRows }, { data: programs }] =
        await Promise.all([
            supabase.rpc("business_analytics_range", {
                requested_business_id: businessId,
                from_day: range.from,
                to_day: range.to,
            }),
            businessTier(supabase, businessId).catch(() => "free" as const),
            supabase.rpc("business_repeat_visits", { requested_business_id: businessId, months: 3 }),
            supabase
                .from("stamp_card_programs")
                .select("id")
                .eq("business_id", businessId)
                .limit(1),
        ]);

    if (error) console.error("How it's going: failed to load", error);

    const totals = (figures?.totals ?? {}) as Record<string, { current: number; previous: number }>;
    const sources = (figures?.sources ?? {}) as Record<string, number>;
    const byDay = (figures?.busiest ?? {}) as Record<number, number>;

    const of = (metric: string) => totals[metric]?.current ?? 0;
    const before = (metric: string) => totals[metric]?.previous ?? 0;

    // Who came in because of Promotello: an offer used, or a stamp
    // given. Not deduplicated per person -- a stamp is per card and a
    // redemption per user, and a guest card has no account at all, so
    // there is no key the two share. "How we count" says so.
    const cameIn = of("used") + of("stamp_card_stamps");
    const cameInBefore = before("used") + before("stamp_card_stamps");

    const sawYourPage = of("profile_views") + of("offer_views");
    const grabbed = of("claims");
    const tapped = of("taps");

    const hasCard = (programs ?? []).length > 0;
    const thisPeriod = chosen?.phrase ?? "this month";

    // Taps have only been recorded since the tracking was added, so
    // the step is left out until there is something in it rather than
    // shown as a flat zero between two real numbers.
    const steps: Step[] = [
        { label: "Saw your page", value: sawYourPage },
        ...(tapped > 0 ? [{ label: "Tapped something", value: tapped }] : []),
        { label: "Grabbed an offer", value: grabbed },
        { label: "Used it", value: of("used") },
    ];

    const found: Step[] = [
        { label: "Instagram bio", value: sources.bio ?? 0 },
        { label: "Posters", value: sources.posters ?? 0 },
        { label: "Shared links", value: sources.share ?? 0 },
        { label: "Everywhere else", value: sources.elsewhere ?? 0 },
    ];

    const quiet = quietestDay(byDay, range.days);
    const comparison = comparedWithBefore(cameIn, cameInBefore, word, range.comparable);

    const offers = ((await supabase
        .from("offers")
        .select("id, title, redemption_count, approval_status")
        .eq("business_id", businessId)
        .order("redemption_count", { ascending: false })).data ?? []) as OfferRow[];

    const repeatVisits = readRepeatVisits(repeatRows);

    return (
        <div className="flex flex-col gap-6 text-brand-paper">
            <div className="flex flex-col gap-3">
                <h1 className="m-0 font-heading text-[40px] font-extrabold leading-[1] tracking-[-1.5px]">
                    How it&apos;s going
                </h1>
                <p className={CAPTION}>Linktree counts clicks. This counts who walked in.</p>

                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#A8A39A]">
                        Show
                    </span>

                    {periods.map((one) => (
                        <Link
                            key={one.id}
                            href={`/business/${businessId}/how-its-going?show=${one.id}`}
                            aria-current={one.id === period ? "page" : undefined}
                            className={`inline-flex min-h-11 items-center rounded-full border-2 px-4 text-[15px] font-semibold ${
                                one.id === period
                                    ? "border-brand-paper bg-brand-paper text-brand-ink"
                                    : "border-[#4A463F] text-brand-paper"
                            }`}
                        >
                            {one.label}
                        </Link>
                    ))}
                </div>
            </div>

            <section className="flex flex-wrap items-center gap-x-8 gap-y-3 rounded-[28px] bg-brand-accent px-9 py-8 text-brand-ink">
                <span className="font-heading text-[120px] font-extrabold leading-[0.82] tracking-[-5px] tabular-nums">
                    {cameIn}
                </span>

                <div className="flex flex-[1_1_280px] flex-col gap-1.5">
                    <h2 className="m-0 font-heading text-[34px] font-extrabold leading-[1] tracking-[-1px]">
                        {cameIn === 1 ? "person" : "people"} walked in because of Promotello{" "}
                        {thisPeriod}.
                    </h2>

                    <span className="text-[16px] font-medium">
                        That&apos;s offers used and stamps given.{comparison ? ` ${comparison}` : ""}
                    </span>
                </div>
            </section>

            <Charts
                steps={steps}
                stepsCaption={`How many people got to each step ${thisPeriod}.`}
                turnUp={turnUpLine(grabbed, of("used"))}
                found={found}
                foundCaption={`Visits to your page ${thisPeriod}, by where the visit started.`}
                foundNote={
                    (sources.bio ?? 0) === 0
                        ? "Instagram visits have only been told apart since 30 November 2026. Before that they are in Everywhere else."
                        : null
                }
                byDay={byDay}
                daysCaption={`People through the door ${thisPeriod}, by day of the week.`}
                enoughDays={range.days >= 14}
            />

            <div className="flex flex-wrap gap-6">
                <Tile
                    value={repeatVisits?.returned ?? 0}
                    label="came back for more"
                    note="Used a second offer or stamp"
                />

                {hasCard && (
                    <>
                        <Tile value={of("stamp_card_stamps")} label="stamps given" />
                        <Tile value={of("rewards")} label="rewards earned" />
                    </>
                )}
            </div>

            {quiet && (
                <section className="flex flex-col gap-3.5 rounded-[24px] bg-[#24221F] p-6 text-brand-paper">
                    <h2 className="m-0 font-heading text-[24px] font-extrabold leading-[1.02] tracking-[-0.5px]">
                        Try this
                    </h2>
                    <p className={CAPTION}>
                        {quiet.day}s are one of your quietest days. An offer that only runs
                        on {quiet.day}s could fill it.
                    </p>

                    <div className="flex">
                        <Link
                            href={`/business/${businessId}/offers/new?day=${quiet.index}`}
                            className="inline-flex min-h-11 items-center self-start rounded-full bg-brand-paper px-[18px] text-[15px] font-semibold text-brand-ink"
                        >
                            Drop a {quiet.day} offer
                        </Link>
                    </div>
                </section>
            )}

            <section className={CARD}>
                <h2 className={HEADING}>Offer by offer</h2>

                {offers.length === 0 ? (
                    <p className={CAPTION}>
                        No offers yet. The first one is what gives the rest of this page
                        something to count.
                    </p>
                ) : (
                    <ul className="m-0 flex list-none flex-col gap-3 p-0">
                        {offers.map((offer) => (
                            <li key={offer.id} className="flex items-center justify-between gap-4">
                                <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">
                                    {offer.title}
                                </span>
                                <span className="whitespace-nowrap text-[15px] text-[#D9D4C8] tabular-nums">
                                    {offer.redemption_count} grabbed
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <RepeatVisitsPanel report={repeatVisits} businessId={businessId} detailed={tier === "growth"} />

            <section className={CARD}>
                <h2 className={HEADING}>How we count</h2>

                <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[15px] leading-[1.5] text-[#D9D4C8]">
                    <li>
                        <strong className="text-brand-paper">Walked in</strong> is offers
                        used plus stamps given. Somebody who uses an offer and collects a
                        stamp on the same visit counts twice — a stamp belongs to a card
                        and an offer to an account, and a guest card has no account, so
                        there is nothing the two share to join them by.
                    </li>
                    <li>
                        <strong className="text-brand-paper">Saw your page</strong> counts
                        every view of your page and your offers, not every person.
                    </li>
                    <li>
                        <strong className="text-brand-paper">Where they found you</strong>{" "}
                        is read from the link they arrived on: a poster scan, a shared
                        link, or your link-in-bio. A visit we cannot place goes in
                        Everywhere else.
                    </li>
                    <li>
                        <strong className="text-brand-paper">Days and weeks</strong> are
                        London ones, and a week starts on Monday.
                    </li>
                </ul>

                <div className="flex">
                    <Link
                        href="/help#how-its-going"
                        className="inline-flex min-h-11 items-center self-start rounded-full border-2 border-[#4A463F] px-[18px] text-[15px] font-semibold text-brand-paper"
                    >
                        What every number means
                    </Link>
                </div>
            </section>
        </div>
    );
}
