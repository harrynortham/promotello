import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { automationDetails } from "@/lib/automations";
import { businessTier, plans } from "@/lib/billing";
import {
    filterFrom,
    filters,
    joinedLine,
    lastVisitLine,
    type Filter,
    type Person,
} from "@/lib/customers";
import { createClient } from "@/utils/supabase/server";

// Customers (docs/restyle/mockups/68-dashboard-customers.html).
//
// Names and visits. No contact details: the function this reads has
// no column for an email or a phone number, so there is nothing for
// the page to leak even by accident.
//
// The mockup's Followers list is not built. The privacy policy says
// a business sees "statistics about their followers, such as how
// many there are, but not who they are", and business_followers has
// one select policy -- the follower's own. The count tile stays.

type PageProps = {
    params: Promise<{ businessId: string }>;
    searchParams: Promise<{ show?: string; find?: string; page?: string }>;
};

const PAGE_SIZE = 25;

const CARD = "flex flex-col gap-[18px] rounded-[24px] bg-[#24221F] p-[26px]";
const HEADING = "m-0 font-heading text-[22px] font-extrabold";
const CAPTION = "m-0 text-[15px] leading-[1.5] text-[#D9D4C8]";

function LoadingState() {
    return (
        <div className="flex flex-col gap-6 text-brand-paper">
            <Skeleton className="h-12 w-72 rounded-2xl bg-brand-paper/10" />
            <Skeleton className="h-5 w-[420px] max-w-full rounded-lg bg-brand-paper/10" />

            <div className="flex flex-wrap gap-3">
                {[1, 2, 3].map((one) => (
                    <Skeleton key={one} className="h-[112px] flex-[1_1_150px] rounded-[22px]" />
                ))}
            </div>

            <Skeleton className="h-11 w-full max-w-[520px] rounded-full bg-brand-paper/10" />

            <div className="flex flex-wrap items-start gap-6">
                <Skeleton className="h-[460px] flex-[3_1_460px] rounded-[24px] bg-brand-paper/15" />
                <Skeleton className="h-[260px] flex-[1_1_260px] rounded-[24px] bg-brand-paper/15" />
            </div>
        </div>
    );
}

function Tile({ value, label, paper }: { value: number; label: string; paper?: boolean }) {
    return (
        <li
            className={`flex flex-[1_1_150px] min-w-0 flex-col gap-1.5 rounded-[22px] px-[22px] py-5 ${
                paper ? "bg-brand-paper text-brand-ink" : "bg-[#24221F] text-brand-paper"
            }`}
        >
            <span className="font-heading text-[44px] font-extrabold leading-[0.95] tracking-[-1.5px] tabular-nums">
                {value}
            </span>
            <span className="text-[15px] font-semibold">{label}</span>
        </li>
    );
}

// The card as a row of dots, which is how somebody reads "nearly
// there" at a glance rather than doing the sum.
function Stamps({ on, of: size }: { on: number; of: number }) {
    return (
        <span aria-label={`${on} of ${size} stamps`} className="flex flex-none gap-1">
            {Array.from({ length: size }, (_, i) => (
                <span
                    key={i}
                    className={`size-3.5 rounded-full border-2 ${
                        i < on ? "border-brand-accent bg-brand-accent" : "border-[#4A463F]"
                    }`}
                />
            ))}
        </span>
    );
}

function Tag({ children }: { children: React.ReactNode }) {
    return (
        <span className="rounded-full bg-brand-accent px-2.5 py-1 text-[13px] font-semibold text-brand-ink">
            {children}
        </span>
    );
}

function Row({ person }: { person: Person }) {
    return (
        <li className="flex min-h-[60px] flex-wrap items-center gap-x-3.5 gap-y-2 border-t border-[#3A3731] py-2">
            <span className="flex min-w-0 flex-[1_1_180px] flex-col">
                <span className="text-[16px] font-semibold">{person.name}</span>
                <span className="text-[13px] text-[#A8A39A]">{joinedLine(person.joined)}</span>
            </span>

            <Stamps on={person.stamps} of={person.stamps_required} />

            <span className="whitespace-nowrap text-[13px] text-[#A8A39A]">
                {person.stamps} of {person.stamps_required}
            </span>

            <span className="whitespace-nowrap text-[13px] text-[#A8A39A]">
                {lastVisitLine(person.last_visit)}
            </span>

            {person.reward_ready ? (
                <Tag>Reward ready</Tag>
            ) : person.nearly_there ? (
                <Tag>Nearly there</Tag>
            ) : null}
        </li>
    );
}

export default function CustomersPage(props: PageProps) {
    return (
        <Suspense fallback={<LoadingState />}>
            <Customers {...props} />
        </Suspense>
    );
}

async function Customers({ params, searchParams }: PageProps) {
    await connection();

    const { businessId } = await params;
    const { show, find, page } = await searchParams;
    const filter: Filter = filterFrom(show);
    const search = (find ?? "").trim();
    const pageNumber = Math.max(Number(page) || 1, 1);

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) redirect(`/login?next=/business/${businessId}/customers`);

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
        .select("id, name")
        .eq("id", businessId)
        .single();

    if (!business) notFound();

    const [{ data: list, error }, { data: counts }, tier, { data: programs }] = await Promise.all([
        supabase.rpc("business_customers", {
            requested_business_id: businessId,
            filter,
            search: search || null,
            page_size: PAGE_SIZE,
            page_offset: (pageNumber - 1) * PAGE_SIZE,
        }),
        supabase.rpc("business_customer_counts", { requested_business_id: businessId }),
        businessTier(supabase, businessId).catch(() => "free" as const),
        supabase.from("stamp_card_programs").select("id").eq("business_id", businessId).limit(1),
    ]);

    if (error) console.error("Customers: failed to load", error);

    const people = (list?.people ?? []) as Person[];
    const total = (list?.total ?? 0) as number;
    const tiles = (counts ?? {}) as Record<string, number>;
    const hasCard = (programs ?? []).length > 0;

    const here = (next: Record<string, string | undefined>) => {
        const query = new URLSearchParams();
        const merged = { show: filter, find: search || undefined, ...next };
        for (const [key, value] of Object.entries(merged)) {
            if (value && value !== "everyone") query.set(key, value);
        }
        const text = query.toString();
        return `/business/${businessId}/customers${text ? `?${text}` : ""}`;
    };

    // The nudge card only offers a button if there is an automation to
    // send, which lib/automations.ts decides, not this page.
    const nudge = automationDetails.nearly_there;
    const nudgePlan = nudge?.plan === "growth" ? "growth" : "pro";
    const canNudge = nudge ? tier === "growth" || (nudgePlan === "pro" && tier !== "free") : false;

    const shownSoFar = (pageNumber - 1) * PAGE_SIZE + people.length;

    return (
        <div className="flex flex-col gap-6 text-brand-paper">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-col gap-2">
                    <h1 className="m-0 font-heading text-[48px] font-extrabold leading-[0.96] tracking-[-1.5px]">
                        Customers
                    </h1>
                    <p className={CAPTION}>
                        The people who keep coming back, and the ones who nearly are.
                    </p>
                </div>

                <Link
                    href={`/business/${businessId}/customers/download?show=${filter}${search ? `&find=${encodeURIComponent(search)}` : ""}`}
                    prefetch={false}
                    className="inline-flex min-h-[46px] items-center rounded-full border-2 border-brand-paper px-[18px] text-[15px] font-semibold text-brand-paper"
                >
                    Download as a spreadsheet
                </Link>
            </div>

            <ul className="m-0 flex list-none flex-wrap gap-3 p-0">
                {hasCard && <Tile paper value={tiles.on_card ?? 0} label="on your stamp card" />}
                <Tile value={tiles.followers ?? 0} label="follow your place" />
                {hasCard && <Tile value={tiles.nearly_there ?? 0} label="one stamp from a reward" />}
            </ul>

            <form action={`/business/${businessId}/customers`} className="flex flex-wrap items-center gap-3">
                <span className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#A8A39A]">
                    Show
                </span>

                {filters.map((one) => (
                    <Link
                        key={one.id}
                        href={here({ show: one.id, page: undefined })}
                        aria-current={one.id === filter ? "page" : undefined}
                        className={`inline-flex min-h-[46px] items-center rounded-full border-2 px-[18px] text-[15px] font-semibold ${
                            one.id === filter
                                ? "border-brand-paper bg-brand-paper text-brand-ink"
                                : "border-brand-paper text-brand-paper"
                        }`}
                    >
                        {one.label}
                    </Link>
                ))}

                <input type="hidden" name="show" value={filter} />
                <input
                    type="search"
                    name="find"
                    defaultValue={search}
                    placeholder="Find someone"
                    aria-label="Find someone"
                    className="min-h-[46px] min-w-0 flex-1 rounded-full border-2 border-[#4A463F] bg-transparent px-[18px] text-[15px] text-brand-paper placeholder:text-[#A8A39A]"
                />
            </form>

            <div className="flex flex-wrap items-start gap-6">
                <div className="min-w-0 flex-[3_1_460px]">
                    <section className={CARD}>
                        <h2 className={HEADING}>On your stamp card</h2>

                        {!hasCard ? (
                            <>
                                <p className={CAPTION}>
                                    You haven&apos;t made a stamp card yet. It is the thing that
                                    brings somebody back a second time, and a poster by the door
                                    is how they find it.
                                </p>

                                <div className="flex">
                                    <Link
                                        href={`/business/${businessId}/stamp-card`}
                                        className="inline-flex min-h-11 items-center self-start rounded-full bg-brand-paper px-[18px] text-[15px] font-semibold text-brand-ink"
                                    >
                                        Make a stamp card
                                    </Link>
                                </div>
                            </>
                        ) : people.length === 0 ? (
                            <p className={CAPTION}>
                                {search || filter !== "everyone"
                                    ? "Nobody here matches that. Try another filter, or clear the search."
                                    : "Nobody has joined your card yet. Put a poster by the door and your link in your Instagram bio, and this fills itself in."}
                            </p>
                        ) : (
                            <>
                                <ul className="m-0 list-none p-0">
                                    {people.map((one, i) => (
                                        <Row key={`${one.name}-${i}`} person={one} />
                                    ))}
                                </ul>

                                {shownSoFar < total && (
                                    <div className="flex">
                                        <Link
                                            href={here({ page: String(pageNumber + 1) })}
                                            className="inline-flex min-h-11 items-center self-start rounded-full border-2 border-[#4A463F] px-[18px] text-[15px] font-semibold text-brand-paper"
                                        >
                                            Show more
                                        </Link>
                                    </div>
                                )}
                            </>
                        )}
                    </section>
                </div>

                <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-6">
                    {hasCard && (tiles.nearly_there ?? 0) > 0 && (
                        <section className={CARD}>
                            <h2 className={HEADING}>
                                {tiles.nearly_there} {tiles.nearly_there === 1 ? "person is" : "people are"} one
                                stamp away.
                            </h2>
                            <p className={CAPTION}>
                                A nudge now is the cheapest way to fill a quiet afternoon.
                            </p>

                            {nudge && (
                                canNudge ? (
                                    <div className="flex">
                                        <Link
                                            href={`/business/${businessId}/automations?kind=nearly_there`}
                                            className="inline-flex min-h-11 items-center self-start rounded-full bg-brand-paper px-[18px] text-[15px] font-semibold text-brand-ink"
                                        >
                                            Send them a nudge
                                        </Link>
                                    </div>
                                ) : (
                                    <Alert kind="plan">
                                        <AlertTitle>Nudges are part of {plans.growth_monthly.name}</AlertTitle>
                                        <AlertDescription>
                                            A message when somebody is one stamp away goes out by
                                            itself, in your words.
                                        </AlertDescription>
                                        <AlertAction>
                                            <Link href={`/business/${businessId}/billing`}>
                                                See {plans.growth_monthly.name}
                                            </Link>
                                        </AlertAction>
                                    </Alert>
                                )
                            )}
                        </section>
                    )}

                    {hasCard && (tiles.gone_quiet ?? 0) > 0 && (
                        <section className={CARD}>
                            <h2 className={HEADING}>Gone quiet</h2>
                            <p className={CAPTION}>
                                {tiles.gone_quiet} {tiles.gone_quiet === 1 ? "person" : "people"} on your
                                card haven&apos;t been in for a month.
                            </p>

                            <div className="flex">
                                <Link
                                    href={here({ show: "quiet", page: undefined })}
                                    className="inline-flex min-h-11 items-center self-start rounded-full border-2 border-[#4A463F] px-[18px] text-[15px] font-semibold text-brand-paper"
                                >
                                    See who
                                </Link>
                            </div>
                        </section>
                    )}

                    <section className={CARD}>
                        <h2 className={HEADING}>What you can see</h2>
                        <p className={CAPTION}>
                            First names and visits only. You never see an email address, a
                            phone number or a birthday, and how many people follow you is a
                            number — never a list of who they are.
                        </p>
                    </section>
                </div>
            </div>
        </div>
    );
}
