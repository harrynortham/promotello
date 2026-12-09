import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import {
    byDay,
    dayHeading,
    londonDay,
    rangeFor,
    timeOfDay,
    TAG,
    whatFrom,
    whats,
    whenFrom,
    whens,
    type ScanRow,
    type What,
    type When,
} from "@/lib/scan-log";
import { createClient } from "@/utils/supabase/server";
import { TakeItBack } from "./take-it-back";

// Used and stamped (docs/restyle/mockups/67-dashboard-used-and-stamped.html).
//
// A record of what has already happened. Scanning is on Today: a
// person with a customer in front of them should not be on a page
// that is mostly history.

type PageProps = {
    params: Promise<{ businessId: string }>;
    searchParams: Promise<{ when?: string; what?: string; page?: string; from?: string; to?: string }>;
};

const PAGE_SIZE = 50;

const CARD = "flex flex-col gap-[18px] rounded-[24px] bg-[#24221F] p-[26px]";
const HEADING = "m-0 font-heading text-[22px] font-extrabold";
const CAPTION = "m-0 text-[15px] leading-[1.5] text-[#D9D4C8]";
const QUIET = "text-[13px] text-[#A8A39A]";

function LoadingState() {
    return (
        <div className="flex flex-col gap-6 text-brand-paper">
            <Skeleton className="h-12 w-80 rounded-2xl bg-brand-paper/10" />
            <Skeleton className="h-5 w-[420px] max-w-full rounded-lg bg-brand-paper/10" />

            <div className="flex flex-wrap gap-3">
                {[1, 2, 3].map((one) => (
                    <Skeleton key={one} className="h-[112px] flex-[1_1_150px] rounded-[22px] bg-brand-paper/10" />
                ))}
            </div>

            <Skeleton className="h-11 w-full max-w-[560px] rounded-full bg-brand-paper/10" />

            <div className="flex flex-wrap items-start gap-6">
                <Skeleton className="h-[520px] flex-[3_1_460px] rounded-[24px] bg-brand-paper/15" />
                <Skeleton className="h-[220px] flex-[1_1_260px] rounded-[24px] bg-brand-paper/10" />
            </div>
        </div>
    );
}

function Tile({ value, label, paper }: { value: number; label: string; paper?: boolean }) {
    return (
        <li
            className={`flex min-w-0 flex-[1_1_150px] flex-col gap-1.5 rounded-[22px] px-[22px] py-5 ${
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

function Chip({ href, on, children }: { href: string; on: boolean; children: React.ReactNode }) {
    return (
        <Link
            href={href}
            aria-current={on ? "page" : undefined}
            className={`inline-flex min-h-[46px] items-center rounded-full border-2 px-[18px] text-[15px] font-semibold ${
                on ? "border-brand-paper bg-brand-paper text-brand-ink" : "border-brand-paper text-brand-paper"
            }`}
        >
            {children}
        </Link>
    );
}

export default function UsedAndStampedPage(props: PageProps) {
    return (
        <Suspense fallback={<LoadingState />}>
            <UsedAndStamped {...props} />
        </Suspense>
    );
}

async function UsedAndStamped({ params, searchParams }: PageProps) {
    await connection();

    const { businessId } = await params;
    const { when: whenParam, what: whatParam, page, from, to } = await searchParams;
    const when: When = whenFrom(whenParam);
    const what: What = whatFrom(whatParam);
    const pageNumber = Math.max(Number(page) || 1, 1);

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) redirect(`/login?next=/business/${businessId}/used-and-stamped`);

    const { data: membership } = await supabase
        .from("business_members")
        .select("role")
        .eq("business_id", businessId)
        .eq("user_id", user.id)
        .maybeSingle();

    if (!membership) redirect("/business/dashboard");

    const canManage = membership.role === "owner" || membership.role === "admin";

    const { data: business } = await supabase
        .from("businesses")
        .select("id, name")
        .eq("id", businessId)
        .single();

    if (!business) notFound();

    const today = londonDay(new Date());
    const range = rangeFor(when, today, { from, to });

    const [{ data: log, error }, { data: programs }, scanners] = await Promise.all([
        supabase.rpc("business_scan_log", {
            requested_business_id: businessId,
            from_day: range.from,
            to_day: range.to,
            what,
            page_size: PAGE_SIZE,
            page_offset: (pageNumber - 1) * PAGE_SIZE,
        }),
        supabase.from("stamp_card_programs").select("id").eq("business_id", businessId).limit(1),
        canManage
            ? supabase.rpc("business_scanners_this_week", { requested_business_id: businessId })
            : Promise.resolve({ data: [] as { name: string; scans: number }[] }),
    ]);

    if (error) console.error("Used and stamped: failed to load", error);

    const rows = (log?.rows ?? []) as ScanRow[];
    const total = (log?.total ?? 0) as number;
    const counts = (log?.counts ?? {}) as Record<string, number>;
    const hasCard = (programs ?? []).length > 0;
    const team = ((scanners?.data ?? scanners ?? []) as { name: string; scans: number }[]) ?? [];

    const here = (next: Record<string, string | undefined>) => {
        const query = new URLSearchParams();
        const merged: Record<string, string | undefined> =
            when === "dates"
                ? { when, what, from: range.from, to: range.to, ...next }
                : { when, what, ...next };
        for (const [key, value] of Object.entries(merged)) {
            if (value && value !== "today" && value !== "everything") query.set(key, value);
        }
        const text = query.toString();
        return `/business/${businessId}/used-and-stamped${text ? `?${text}` : ""}`;
    };

    const days = byDay(rows);
    const shownSoFar = (pageNumber - 1) * PAGE_SIZE + rows.length;

    return (
        <div className="flex flex-col gap-6 text-brand-paper">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-col gap-2">
                <h1 className="m-0 font-heading text-[48px] font-extrabold leading-[0.96] tracking-[-1.5px]">
                    Used and stamped
                </h1>
                <p className={CAPTION}>Every offer used, stamp given and reward handed over.</p>

                <p className={QUIET}>
                    Need to scan a code?{" "}
                    <Link href={`/business/${businessId}?scan=1`} className="underline underline-offset-4">
                        Go to Home
                    </Link>
                    .
                </p>
                </div>

                {/* The file is the owner's; the log is the team's. */}
                {canManage && (
                    <Link
                        href={`/business/${businessId}/used-and-stamped/download?when=${when}&what=${what}`}
                        prefetch={false}
                        className="inline-flex min-h-[46px] items-center rounded-full border-2 border-brand-paper px-[18px] text-[15px] font-semibold text-brand-paper"
                    >
                        Download as a spreadsheet
                    </Link>
                )}
            </div>

            <ul className="m-0 flex list-none flex-wrap gap-3 p-0">
                <Tile paper value={counts.offers ?? 0} label="offers used" />
                {hasCard && <Tile value={counts.stamps ?? 0} label="stamps given" />}
                {hasCard && <Tile value={counts.rewards ?? 0} label="rewards handed over" />}
            </ul>

            <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#A8A39A]">
                        When
                    </span>
                    {whens.map((one) => (
                        <Chip key={one.id} href={here({ when: one.id, page: undefined })} on={one.id === when}>
                            {one.label}
                        </Chip>
                    ))}
                </div>

                {when === "dates" && (
                    <form
                        action={`/business/${businessId}/used-and-stamped`}
                        className="flex flex-wrap items-end gap-3"
                    >
                        <input type="hidden" name="when" value="dates" />
                        <input type="hidden" name="what" value={what} />

                        <label className="flex flex-col gap-1 text-[13px] font-semibold text-[#A8A39A]">
                            From
                            <input
                                type="date"
                                name="from"
                                defaultValue={range.from}
                                max={today}
                                className="min-h-[46px] rounded-full border-2 border-[#4A463F] bg-transparent px-[18px] text-[15px] text-brand-paper"
                            />
                        </label>

                        <label className="flex flex-col gap-1 text-[13px] font-semibold text-[#A8A39A]">
                            To
                            <input
                                type="date"
                                name="to"
                                defaultValue={range.to}
                                max={today}
                                className="min-h-[46px] rounded-full border-2 border-[#4A463F] bg-transparent px-[18px] text-[15px] text-brand-paper"
                            />
                        </label>

                        <button
                            type="submit"
                            className="min-h-[46px] rounded-full bg-brand-paper px-[18px] text-[15px] font-semibold text-brand-ink"
                        >
                            Show these days
                        </button>
                    </form>
                )}

                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#A8A39A]">
                        What
                    </span>
                    {whats.map((one) => (
                        <Chip key={one.id} href={here({ what: one.id, page: undefined })} on={one.id === what}>
                            {one.label}
                        </Chip>
                    ))}
                </div>
            </div>

            <div className="flex flex-wrap items-start gap-6">
                <div className="flex min-w-0 flex-[3_1_460px] flex-col gap-6">
                    {days.length === 0 ? (
                        <section className={CARD}>
                            <h2 className={HEADING}>Nothing yet</h2>
                            <p className={CAPTION}>
                                {when === "today"
                                    ? "Nothing scanned today. Everything your staff mark used or stamp lands here."
                                    : "Nothing in that stretch. Try a longer one, or a different kind."}
                            </p>
                        </section>
                    ) : (
                        days.map((group) => (
                            <section key={group.day} className={CARD}>
                                <h2 className={HEADING}>{dayHeading(group.day, today)}</h2>

                                <ul className="m-0 list-none p-0">
                                    {group.rows.map((row) => (
                                        <li
                                            key={`${row.kind}-${row.id}`}
                                            className="flex min-h-[56px] flex-wrap items-center gap-x-3.5 gap-y-2 border-t border-[#3A3731] py-2"
                                        >
                                            <span className="flex-[0_0_86px] min-w-0 text-[15px] text-[#A8A39A] [overflow-wrap:anywhere]">
                                                {timeOfDay(row.at)}
                                            </span>

                                            <span className="flex min-w-0 flex-[1_1_180px] flex-col">
                                                <span
                                                    className={`text-[16px] font-semibold ${
                                                        row.taken_back_at ? "line-through" : ""
                                                    }`}
                                                >
                                                    {row.who}
                                                </span>
                                                <span className={`text-[13px] text-[#A8A39A] ${row.taken_back_at ? "line-through" : ""}`}>
                                                    {row.what}
                                                </span>
                                                {row.taken_back_at && (
                                                    <span className="text-[13px] text-[#A8A39A]">
                                                        Taken back by {row.taken_back_by ?? "somebody"}
                                                    </span>
                                                )}

                                                {canManage && !row.taken_back_at && (
                                                    <TakeItBack
                                                        businessId={businessId}
                                                        kind={row.kind}
                                                        id={row.id}
                                                        who={row.who}
                                                        what={row.what}
                                                    />
                                                )}
                                            </span>

                                            <span className="flex-none rounded-full border-2 border-brand-paper px-2.5 py-0.5 text-[12px] font-semibold uppercase tracking-[1px]">
                                                {TAG[row.kind]}
                                            </span>

                                            <span className="flex-[0_0_120px] min-w-0 text-[15px] text-[#A8A39A] [overflow-wrap:anywhere]">
                                                {row.scanned_by ?? ""}
                                            </span>


                                        </li>
                                    ))}
                                </ul>
                            </section>
                        ))
                    )}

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
                </div>

                <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-6">
                    {canManage && (
                        <section className={CARD}>
                            <h2 className={HEADING}>Something look wrong?</h2>
                            <p className={CAPTION}>
                                If a scan was a mistake, take it back within seven days. A voucher
                                goes back to unused and a stamp comes off the card. A reward
                                already handed over stays — it is in the customer&apos;s hand.
                            </p>
                        </section>
                    )}

                    {canManage && team.length > 1 && (
                        <section className={CARD}>
                            <h2 className={HEADING}>Who&apos;s scanning</h2>

                            <ul className="m-0 flex list-none flex-col gap-3 p-0">
                                {team.map((one) => (
                                    <li key={one.name} className="flex flex-col">
                                        <span className="text-[16px] font-semibold">{one.name}</span>
                                        <span className={QUIET}>Scanned {one.scans} this week</span>
                                    </li>
                                ))}
                            </ul>

                            <div className="flex">
                                <Link
                                    href={`/business/${businessId}/team`}
                                    className="inline-flex min-h-11 items-center self-start rounded-full border-2 border-[#4A463F] px-[18px] text-[15px] font-semibold text-brand-paper"
                                >
                                    Manage your team
                                </Link>
                            </div>
                        </section>
                    )}
                </div>
            </div>
        </div>
    );
}
