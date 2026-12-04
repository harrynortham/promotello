import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { monthlyRecurringRevenue } from "@/lib/admin-revenue";
import { dueColumns, toDueLeads, WAITING_STAGES } from "@/lib/sales-due";
import { dueToday, STAGE_LABELS } from "@/lib/sales-pipeline";
import { createClient } from "@/utils/supabase/server";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";
import { ageInDays, countToSort } from "@/lib/to-sort.server";

export const metadata: Metadata = { title: "Today" };

// Today: what is waiting, and the one press that starts it.
//
// The admin opened on a wall of figures, which answered "how is it
// going" when the question on arriving is "what do I do". The figures
// are at /admin/numbers now, with a tile here that links to them.

const pounds = new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
});

// The five stages the board is read by, out of the twelve it has.
const PIPELINE: { key: string; label: string }[] = [
    { key: "new", label: "New" },
    { key: "emailable", label: STAGE_LABELS.emailable ?? "Company checked" },
    { key: "emailed", label: STAGE_LABELS.emailed ?? "Emailed" },
    { key: "followed_up", label: STAGE_LABELS.followed_up ?? "Followed up" },
    { key: "claimed", label: STAGE_LABELS.claimed ?? "Claimed" },
];

function Card({
    title,
    action,
    children,
}: {
    title?: string;
    action?: React.ReactNode;
    children: React.ReactNode;
}) {
    return (
        <section className="rounded-[20px] border border-[#E5DFD2] bg-white p-5 sm:p-6">
            {title && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-heading text-[22px] font-extrabold tracking-[-0.3px]">
                        {title}
                    </h2>

                    {action}
                </div>
            )}

            {children}
        </section>
    );
}

// The count beside a job. Lime where there is something to do and
// paper where there is not, so a glance down the column is the
// answer rather than five numbers to read.
function CountTile({ value }: { value: number }) {
    return (
        <span
            aria-hidden="true"
            className={`flex size-11 shrink-0 items-center justify-center rounded-xl font-heading text-[18px] font-extrabold ${
                value > 0 ? "bg-brand-accent text-brand-on-accent" : "bg-brand-paper text-[#5C574E]"
            }`}
        >
            {value}
        </span>
    );
}

function Job({
    count,
    title,
    why,
    action,
}: {
    count: number;
    title: string;
    why: string;
    action?: { label: string; href: string };
}) {
    const waiting = count > 0;

    return (
        <li className="flex items-center gap-4 border-b border-[#EEE9DD] py-4 last:border-0">
            <CountTile value={count} />

            <span className="min-w-0 flex-1">
                <span
                    className={`block text-[16px] font-semibold ${waiting ? "" : "text-[#5C574E]"}`}
                >
                    {title}
                </span>

                <span className="mt-0.5 block text-[15px] text-[#4A463E]">{why}</span>
            </span>

            {/* Nothing to press on a job with nothing in it: a row of
                buttons that all lead to empty lists is noise. */}
            {waiting && action && (
                <Link
                    href={action.href}
                    className="inline-flex min-h-11 shrink-0 items-center rounded-xl border-[1.5px] border-brand-ink px-4 text-[15px] font-semibold"
                >
                    {action.label}
                </Link>
            )}
        </li>
    );
}

function Tile({ label, value, note }: { label: string; value: string; note: string }) {
    return (
        <div className="rounded-2xl bg-brand-paper p-4">
            <p className="text-[13px] text-[#5C574E]">{label}</p>

            <p className="mt-1 font-heading text-[26px] font-extrabold leading-none tracking-[-0.5px]">
                {value}
            </p>

            <p className="mt-1.5 text-[13px] text-[#5C574E]">{note}</p>
        </div>
    );
}

function TodayLoading() {
    // The page's own shape: header, then the two columns it lands in.
    return (
        <div role="status" aria-label="Loading" className="flex flex-col gap-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="mt-2 h-11 w-52" />
                    <Skeleton className="mt-2 h-5 w-72 max-w-full" />
                </div>

                <div className="flex gap-2.5">
                    <Skeleton className="h-11 w-[260px] max-w-full rounded-xl" />
                    <Skeleton className="h-11 w-28 rounded-xl" />
                </div>
            </div>

            <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
                <div className="flex min-w-0 flex-[3_1_520px] flex-col gap-6">
                    <Skeleton className="h-[360px] rounded-[20px]" />
                    <Skeleton className="h-[260px] rounded-[20px]" />
                </div>

                <div className="flex min-w-0 flex-[2_1_300px] flex-col gap-6">
                    <Skeleton className="h-[320px] rounded-[20px]" />
                    <Skeleton className="h-[150px] rounded-[20px]" />
                </div>
            </div>
        </div>
    );
}

async function TodayContent() {
    await connection();
    const supabase = await createClient();

    const [
        { data: metricsData },
        { data: editRows },
        { count: unread },
        { count: feedback },
        { data: waitingRows },
        { data: stageRows },
    ] = await Promise.all([
            supabase.rpc("platform_metrics"),
            supabase.from("business_edits").select("business_id").is("reviewed_at", null),
            supabase
                .from("businesses")
                .select("id", { count: "exact", head: true })
                .in("approval_status", ["approved", "pending"])
                .is("checked_at", null)
                .not("review_requested_at", "is", null)
                .is("closed_at", null),
            supabase
                .from("business_feedback")
                .select("id", { count: "exact", head: true })
                .is("read_at", null),
            supabase.from("leads").select(dueColumns).in("stage", WAITING_STAGES),
            supabase.from("leads").select("stage"),
        ]);

    if (!metricsData) {
        return (
            <Alert kind="error">
                <AlertTitle>The numbers didn&apos;t load</AlertTitle>

                <AlertDescription>
                    Reload the page. If it keeps happening, platform_metrics is the thing to
                    look at.
                </AlertDescription>
            </Alert>
        );
    }

    const metrics = metricsData as {
        businesses: { approved: number; pending: number };
        pending_offers: number;
        open_billing_alerts: number;
        subscriptions: { trialing: number; active: number; past_due: number; paying_price_ids: (string | null)[] };
        weekly_active: { paid_active: number; paid_total: number };
        activity: Partial<Record<"qr_scans" | "page_views", { current: number }>>;
        top_businesses: { id: string; name: string; visits: number; claims: number; views: number }[];
    };

    // One per business, as To read groups them.
    const changed = new Set(
        (editRows ?? []).map((row) => (row as { business_id: string }).business_id),
    ).size;

    const due = dueToday(toDueLeads(waitingRows ?? []), new Date());
    const review = (unread ?? 0) + changed;
    const billing = metrics.open_billing_alerts;
    const newFeedback = feedback ?? 0;

    // The same read as the nav badge and the To sort page, so the
    // three numbers are one number.
    const toSort = await countToSort(supabase);
    const oldestToSort = ageInDays(toSort.oldest);

    const waiting =
        due.followUp.length + due.letter.length + review + billing + newFeedback + toSort.count;

    // Named leads rather than a number: "two follow-ups" is a chore,
    // "Pizzarova and The Cosy Corner" is a person to write to.
    const names = (leads: { name: string }[]) => {
        const first = leads.slice(0, 2).map((lead) => lead.name);
        const rest = leads.length - first.length;

        return rest > 0 ? `${first.join(", ")} and ${rest} more` : first.join(" and ");
    };

    const stages = Object.fromEntries(
        PIPELINE.map((stage) => [
            stage.key,
            (stageRows ?? []).filter((row) => (row as { stage: string }).stage === stage.key)
                .length,
        ]),
    ) as Record<string, number>;

    const most = Math.max(1, ...Object.values(stages));

    const mrrPrices = metrics.subscriptions.paying_price_ids ?? [];
    const paying = metrics.subscriptions.active + metrics.subscriptions.past_due;

    // The same sum /admin/numbers prints, from the same function:
    // which plan each price belongs to decides what it is worth, and
    // guessing Pro here would have quietly overstated a Growth month
    // and understated a yearly one.
    const mrr = await monthlyRecurringRevenue(mrrPrices);

    const today = new Intl.DateTimeFormat("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
        timeZone: DEFAULT_TIME_ZONE,
    }).format(new Date());

    const top = metrics.top_businesses?.[0];

    return (
        <div className="flex flex-col gap-6">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                    <p className="text-[15px] text-[#5C574E]">{today}</p>

                    <h1 className="mt-1 font-heading text-[44px] font-extrabold leading-none tracking-[-1.2px]">
                        Today
                    </h1>

                    <p className="mt-2 text-[16px] text-[#4A463E]">
                        {waiting === 0
                            ? "Nothing is waiting."
                            : `${waiting} ${waiting === 1 ? "thing is" : "things are"} waiting.`}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    {/* A stub: it hands the words to the businesses
                        search, which is the only search there is. */}
                    <form action="/admin/businesses" className="flex">
                        <label htmlFor="admin-search" className="sr-only">
                            Find a business, lead or offer
                        </label>

                        <input
                            id="admin-search"
                            name="q"
                            type="search"
                            placeholder="Find a business, lead or offer"
                            className="h-11 w-[260px] max-w-full rounded-xl border border-[#E5DFD2] bg-white px-4 text-[15px] placeholder:text-[#5C574E]"
                        />
                    </form>

                    <Link
                        href="/admin/sales/new"
                        className="inline-flex min-h-11 items-center rounded-xl bg-brand-ink px-4 text-[15px] font-semibold text-white"
                    >
                        Add a lead
                    </Link>
                </div>
            </header>

            <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
                <div className="min-w-0 lg:col-start-1 lg:row-start-1">
                    <Card title="To do">
                        {waiting === 0 ? (
                            <Alert kind="info">
                                <AlertTitle>All caught up</AlertTitle>

                                <AlertDescription>
                                    No follow-ups, nothing to review, no letters, no billing
                                    alerts and no new feedback.
                                </AlertDescription>
                            </Alert>
                        ) : (
                            <ul className="m-0 flex list-none flex-col p-0">
                                <Job
                                    count={due.followUp.length}
                                    title="Follow up"
                                    why={
                                        due.followUp.length
                                            ? names(due.followUp)
                                            : "Nobody is due a follow-up."
                                    }
                                    action={
                                        due.followUp[0]
                                            ? {
                                                  label: `Start with ${due.followUp[0].name}`,
                                                  href: `/admin/sales/${due.followUp[0].id}`,
                                              }
                                            : undefined
                                    }
                                />

                                <Job
                                    count={review}
                                    title="Read the new pages"
                                    why={
                                        review
                                            ? `${unread ?? 0} ${unread === 1 ? "page" : "pages"} nobody has looked at, ${changed} changed`
                                            : "Every page has been looked at."
                                    }
                                    action={{ label: "Open", href: "/admin/review" }}
                                />

                                <Job
                                    count={due.letter.length}
                                    title="Post a letter"
                                    why={
                                        due.letter.length
                                            ? names(due.letter)
                                            : "No letters are due."
                                    }
                                    action={
                                        due.letter[0]
                                            ? {
                                                  label: "Print the letter",
                                                  href: `/admin/sales/${due.letter[0].id}`,
                                              }
                                            : undefined
                                    }
                                />

                                <Job
                                    count={billing}
                                    title="Billing alerts"
                                    why={
                                        billing
                                            ? "A payment needs looking at."
                                            : "No payments need looking at."
                                    }
                                    action={{ label: "Open billing", href: "/admin/billing" }}
                                />

                                <Job
                                    count={newFeedback}
                                    title="New feedback"
                                    why={
                                        newFeedback
                                            ? "Somebody has written in."
                                            : "Nothing new has come in."
                                    }
                                    action={{ label: "Read it", href: "/admin/feedback" }}
                                />

                                {/* Hidden at zero, unlike the lines
                                    above it: an empty To sort is the
                                    ordinary state once everything is
                                    placed, not a chore nobody has done
                                    (docs/UK-WIDE-SORTING.md). */}
                                {toSort.count > 0 && (
                                    <Job
                                        count={toSort.count}
                                        title={
                                            toSort.count === 1
                                                ? "1 name to sort"
                                                : `${toSort.count} names to sort`
                                        }
                                        why={
                                            oldestToSort === null
                                                ? "Towns businesses have typed that nobody has placed yet."
                                                : `Oldest ${oldestToSort} ${oldestToSort === 1 ? "day" : "days"}.`
                                        }
                                        action={{ label: "Sort them", href: "/admin/cities/to-sort" }}
                                    />
                                )}
                            </ul>
                        )}
                    </Card>
                </div>

                {/* Second on a phone, beside the list on a desktop. */}
                {/* Under To do on a desktop, last on a phone. */}
                <div className="order-3 min-w-0 lg:order-none lg:col-start-1 lg:row-start-2">
                    <Card
                        title="Pipeline"
                        action={
                            <Link
                                href="/admin/sales"
                                className="text-[15px] font-semibold underline"
                            >
                                Open the pipeline
                            </Link>
                        }
                    >
                        <ul className="m-0 flex list-none flex-col gap-3 p-0">
                            {PIPELINE.map((stage) => (
                                <li key={stage.key} className="flex items-center gap-4">
                                    <span className="w-[130px] shrink-0 text-[15px] text-[#4A463E]">
                                        {stage.label}
                                    </span>

                                    <span
                                        aria-hidden="true"
                                        className="h-2.5 min-w-0 flex-1 rounded-full bg-brand-paper"
                                    >
                                        <span
                                            className="block h-2.5 rounded-full bg-brand-ink"
                                            style={{
                                                width: `${Math.round((stages[stage.key] / most) * 100)}%`,
                                            }}
                                        />
                                    </span>

                                    <span className="w-10 shrink-0 text-right font-heading text-[17px] font-extrabold">
                                        {stages[stage.key]}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </Card>
                </div>

                <div className="order-2 flex min-w-0 flex-col gap-6 lg:order-none lg:col-start-2 lg:row-start-1 lg:row-end-3">
                    <Card
                        title="Numbers"
                        action={
                            <Link
                                href="/admin/numbers"
                                className="text-[15px] font-semibold underline"
                            >
                                All the numbers
                            </Link>
                        }
                    >
                        <div className="grid grid-cols-2 gap-3">
                            <Tile
                                label="Monthly revenue"
                                value={mrr === null ? "—" : pounds.format(mrr)}
                                note={mrr === null ? "Stripe didn't answer" : `${paying} paying`}
                            />

                            <Tile
                                label="On free trial"
                                value={String(metrics.subscriptions.trialing)}
                                note="Not counted until they pay"
                            />

                            <Tile
                                label="Live businesses"
                                value={String(metrics.businesses.approved)}
                                note={`${metrics.businesses.pending} waiting`}
                            />

                            <Tile
                                label="Weekly active"
                                value={`${metrics.weekly_active.paid_total ? Math.round((metrics.weekly_active.paid_active / metrics.weekly_active.paid_total) * 100) : 0}%`}
                                note="Target 70%"
                            />

                            <Tile
                                label="Page views"
                                value={String(metrics.activity.page_views?.current ?? 0)}
                                note="Last 30 days"
                            />

                            <Tile
                                label="QR scans"
                                value={String(metrics.activity.qr_scans?.current ?? 0)}
                                note="Last 30 days"
                            />
                        </div>
                    </Card>

                    {top && (
                        <Card title="Most active">
                            <p className="font-heading text-[20px] font-extrabold tracking-[-0.3px]">
                                {top.name}
                            </p>

                            <p className="mt-1.5 text-[15px] text-[#4A463E]">
                                {top.visits} visits · {top.claims} claims · {top.views} views
                            </p>
                        </Card>
                    )}
                </div>
            </div>
        </div>
    );
}

export default function AdminTodayPage() {
    return (
        <Suspense fallback={<TodayLoading />}>
            <TodayContent />
        </Suspense>
    );
}
