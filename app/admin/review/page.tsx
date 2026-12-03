import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/utils/supabase/server";

import { readEdits, readPage } from "./actions";

export const metadata: Metadata = { title: "To read" };

// To read: the pages nobody here has looked at yet, and the changes a
// business has made since.
//
// It is not a queue, and the page says so. A finished page publishes
// itself (20270503090000) and an offer goes up when the shop presses
// publish (20270401090000) -- neither waits on us. What is left is
// worth reading rather than gating: somebody should see a new place
// before a customer does, and see what changed on a live one.
//
// That is why the first button is "Mark as read" and not "Approve".
// Approving what is already live would be a button that does nothing,
// and taking something down is a different act with different words
// (docs/APPROVAL-AND-DECLINE.md), so it is done where that flow
// already lives rather than drawn a second time here.

type Tab = "all" | "pages" | "edits";

type Place = {
    id: string;
    slug: string | null;
    name: string;
    category: string | null;
    description: string | null;
    website_url: string | null;
    contact_email: string | null;
    approval_status: string;
    review_requested_at: string | null;
    created_at: string;
    business_locations?: { address_line_1: string | null; city: string | null; region: string | null; postal_code: string | null }[] | null;
    business_photos?: { id: string }[] | null;
};

type Edit = {
    business_id: string;
    field: string;
    was: string | null;
    became: string | null;
    edited_at: string;
    businesses?: { name: string; category: string | null; slug: string | null } | { name: string; category: string | null; slug: string | null }[] | null;
};

type Item =
    | { kind: "page"; id: string; at: string; name: string; place: Place }
    | { kind: "edits"; id: string; at: string; name: string; businessId: string; edits: Edit[] };

function since(at: string) {
    const days = Math.floor((Date.now() - new Date(at).getTime()) / 86_400_000);

    if (days <= 0) return "today";
    if (days === 1) return "yesterday";
    if (days < 14) return `${days} days`;

    return `${Math.floor(days / 7)} weeks`;
}

function one<T>(value: T | T[] | null | undefined): T | undefined {
    return Array.isArray(value) ? value[0] : (value ?? undefined);
}

function Check({ ok, label }: { ok: boolean; label: string }) {
    return (
        <li className="flex items-center gap-2.5 text-[15px]">
            <span
                aria-hidden="true"
                className={`flex size-6 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold ${
                    ok ? "bg-brand-ink text-white" : "bg-brand-accent text-brand-on-accent"
                }`}
            >
                {ok ? "✓" : "!"}
            </span>

            <span className={ok ? "" : "font-semibold"}>{label}</span>

            <span className="sr-only">{ok ? "done" : "missing"}</span>
        </li>
    );
}

function ReviewLoading() {
    return (
        <div role="status" aria-label="Loading" className="flex flex-col gap-6">
            <div>
                <Skeleton className="h-11 w-56" />
                <Skeleton className="mt-2 h-5 w-96 max-w-full" />
            </div>

            <div className="flex gap-2">
                {[1, 2, 3].map((n) => (
                    <Skeleton key={n} className="h-11 w-28 rounded-xl" />
                ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                <div className="flex flex-col gap-3">
                    {[1, 2, 3].map((n) => (
                        <Skeleton key={n} className="h-[88px] rounded-[20px]" />
                    ))}
                </div>

                <Skeleton className="h-[460px] rounded-[20px]" />
            </div>
        </div>
    );
}

async function ReviewContent({ tab, openId }: { tab: Tab; openId?: string }) {
    await connection();
    const supabase = await createClient();

    const [{ data: placeRows, error: placeError }, { data: editRows, error: editError }] =
        await Promise.all([
        supabase
            .from("businesses")
            .select(
                `id, slug, name, category, description, website_url, contact_email,
                 approval_status, review_requested_at, created_at,
                 business_locations ( address_line_1, city, region, postal_code ),
                 business_photos ( id )`,
            )
            .in("approval_status", ["approved", "pending"])
            .is("checked_at", null)
            .not("review_requested_at", "is", null)
            .is("closed_at", null)
            .order("review_requested_at", { ascending: true })
            .limit(50),
        supabase
            .from("business_edits")
            .select("business_id, field, was, became, edited_at, businesses ( name, category, slug )")
            .is("reviewed_at", null)
            .order("edited_at", { ascending: true })
            .limit(200),
    ]);

    if (placeError || editError) {
        return (
            <Alert kind="error">
                <AlertTitle>The list didn&apos;t load</AlertTitle>

                <AlertDescription>
                    {placeError?.message ?? editError?.message}
                </AlertDescription>
            </Alert>
        );
    }

    const places = (placeRows ?? []) as unknown as Place[];

    // One row per business, not per field: six changes to one place is
    // one thing to read, not six.
    const byBusiness = new Map<string, Edit[]>();

    for (const row of (editRows ?? []) as unknown as Edit[]) {
        const list = byBusiness.get(row.business_id) ?? [];
        list.push(row);
        byBusiness.set(row.business_id, list);
    }

    const items: Item[] = [
        ...places.map(
            (place): Item => ({
                kind: "page",
                id: `page-${place.id}`,
                at: place.review_requested_at ?? place.created_at,
                name: place.name,
                place,
            }),
        ),
        ...[...byBusiness.entries()].map(([businessId, edits]): Item => {
            const business = one(edits[0]?.businesses);

            return {
                kind: "edits",
                id: `edits-${businessId}`,
                at: edits[0]?.edited_at ?? new Date().toISOString(),
                name: business?.name ?? "A business",
                businessId,
                edits,
            };
        }),
    ]
        .filter((item) => (tab === "all" ? true : tab === "pages" ? item.kind === "page" : item.kind === "edits"))
        .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

    const counts = {
        all: places.length + byBusiness.size,
        pages: places.length,
        edits: byBusiness.size,
    };

    const open = items.find((item) => item.id === openId) ?? items[0];

    const tabs: { key: Tab; label: string }[] = [
        { key: "all", label: "All" },
        { key: "pages", label: "Pages" },
        { key: "edits", label: "Edits" },
    ];

    return (
        <div className="flex flex-col gap-6">
            <header>
                <h1 className="font-heading text-[44px] font-extrabold leading-none tracking-[-1.2px]">
                    To read
                </h1>

                <p className="mt-2 text-[16px] text-[#4A463E]">
                    New pages nobody here has looked at, and what has changed on the live ones.
                    Nothing is waiting on you &mdash; a finished page goes up by itself.
                </p>
            </header>

            <nav aria-label="What to read" className="flex flex-wrap gap-2">
                {tabs.map((item) => {
                    const on = item.key === tab;

                    return (
                        <Link
                            key={item.key}
                            href={item.key === "all" ? "/admin/review" : `/admin/review?tab=${item.key}`}
                            aria-current={on ? "page" : undefined}
                            className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-[15px] font-semibold ${
                                on
                                    ? "bg-brand-ink text-white"
                                    : "border-[1.5px] border-brand-ink bg-white"
                            }`}
                        >
                            {item.label}
                            <span className={on ? "text-white/70" : "text-[#5C574E]"}>
                                {counts[item.key]}
                            </span>
                        </Link>
                    );
                })}
            </nav>

            {items.length === 0 ? (
                <Alert kind="info">
                    <AlertTitle>Nothing to read</AlertTitle>

                    <AlertDescription>
                        Every page has been looked at and nothing has changed since.
                    </AlertDescription>
                </Alert>
            ) : (
                <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
                    <ul className="m-0 flex list-none flex-col gap-3 p-0">
                        {items.map((item) => {
                            const on = open?.id === item.id;

                            return (
                                <li key={item.id}>
                                    <Link
                                        href={`/admin/review?${new URLSearchParams({
                                            ...(tab === "all" ? {} : { tab }),
                                            open: item.id,
                                        })}`}
                                        aria-current={on ? "true" : undefined}
                                        className={`block rounded-[20px] bg-white p-4 ${
                                            on
                                                ? "border-2 border-brand-ink"
                                                : "border border-[#E5DFD2]"
                                        }`}
                                    >
                                        <span className="flex items-center justify-between gap-3 text-[13px] text-[#5C574E]">
                                            <span className="font-semibold uppercase tracking-[1px]">
                                                {item.kind === "page" ? "New page" : "Changed"}
                                            </span>

                                            <span>{since(item.at)}</span>
                                        </span>

                                        <span className="mt-1.5 block font-heading text-[19px] font-extrabold tracking-[-0.3px]">
                                            {item.name}
                                        </span>

                                        <span className="mt-0.5 block text-[14px] text-[#4A463E]">
                                            {item.kind === "page"
                                                ? [item.place.category, one(item.place.business_locations)?.city]
                                                      .filter(Boolean)
                                                      .join(" · ") || "No category yet"
                                                : `${item.edits.length} ${item.edits.length === 1 ? "change" : "changes"}`}
                                        </span>
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>

                    {open && (
                        <section className="rounded-[20px] border border-[#E5DFD2] bg-white p-5 sm:p-6">
                            {open.kind === "page" ? (
                                <PageDetails place={open.place} />
                            ) : (
                                <EditDetails name={open.name} businessId={open.businessId} edits={open.edits} />
                            )}
                        </section>
                    )}
                </div>
            )}
        </div>
    );
}

function PageDetails({ place }: { place: Place }) {
    const location = one(place.business_locations);
    const address = [location?.address_line_1, location?.city, location?.postal_code]
        .filter(Boolean)
        .join(", ");

    return (
        <>
            <h2 className="font-heading text-[26px] font-extrabold tracking-[-0.5px]">
                {place.name}
            </h2>

            <p className="mt-1 text-[15px] text-[#4A463E]">
                {[place.category, address].filter(Boolean).join(" · ") || "Nothing filled in yet"}
            </p>

            {place.slug && (
                <Link
                    href={`/@${place.slug}`}
                    className="mt-3 inline-flex min-h-11 items-center text-[15px] font-semibold underline"
                >
                    See their page as customers will
                </Link>
            )}

            {place.description && (
                <p className="mt-4 text-[16px] leading-[1.55]">{place.description}</p>
            )}

            <h3 className="mt-6 font-heading text-[18px] font-extrabold">What they have filled in</h3>

            <ul className="m-0 mt-3 grid list-none grid-cols-1 gap-2.5 p-0 sm:grid-cols-2">
                <Check ok={Boolean(address)} label="An address" />
                <Check ok={Boolean(place.category)} label="A category" />
                <Check ok={Boolean(place.description)} label="Says what they do" />
                <Check ok={(place.business_photos?.length ?? 0) > 0} label="A photo" />
                <Check ok={Boolean(place.website_url)} label="A website" />
                <Check ok={Boolean(place.contact_email)} label="A contact address" />
            </ul>

            <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-[#EEE9DD] pt-5">
                <form action={readPage}>
                    <input type="hidden" name="businessId" value={place.id} />

                    <button
                        type="submit"
                        className="inline-flex min-h-11 items-center rounded-xl bg-brand-ink px-4 text-[15px] font-semibold text-white"
                    >
                        Mark as read
                    </button>
                </form>

                {/* Asking for a change and taking a page down both send
                    words that docs/APPROVAL-AND-DECLINE.md governs, and
                    that flow already exists with its reason picker.
                    Drawing it again here would be a second place for
                    the same words to drift. */}
                <Link
                    href={`/admin/businesses/${place.id}`}
                    className="inline-flex min-h-11 items-center rounded-xl border-[1.5px] border-brand-ink bg-white px-4 text-[15px] font-semibold"
                >
                    Ask for a change
                </Link>

                <Link
                    href={`/admin/businesses/${place.id}`}
                    className="inline-flex min-h-11 items-center px-2 text-[15px] font-semibold text-[#9B2C14] underline"
                >
                    Take it down
                </Link>
            </div>
        </>
    );
}

function EditDetails({
    name,
    businessId,
    edits,
}: {
    name: string;
    businessId: string;
    edits: Edit[];
}) {
    return (
        <>
            <h2 className="font-heading text-[26px] font-extrabold tracking-[-0.5px]">{name}</h2>

            <p className="mt-1 text-[15px] text-[#4A463E]">
                {edits.length} {edits.length === 1 ? "change" : "changes"} since it went live.
            </p>

            <Link
                href={`/admin/businesses/${businessId}`}
                className="mt-3 inline-flex min-h-11 items-center text-[15px] font-semibold underline"
            >
                Open the full profile
            </Link>

            <ul className="m-0 mt-5 flex list-none flex-col p-0">
                {edits.map((edit, index) => (
                    <li
                        key={`${edit.field}-${edit.edited_at}-${index}`}
                        className="border-b border-[#EEE9DD] py-3 last:border-0"
                    >
                        <p className="text-[13px] font-semibold uppercase tracking-[1px] text-[#5C574E]">
                            {edit.field.replace(/_/g, " ")}
                        </p>

                        <p className="mt-1 text-[15px] leading-[1.55] text-[#4A463E] line-through">
                            {edit.was || "Nothing"}
                        </p>

                        <p className="mt-0.5 text-[16px] leading-[1.55]">{edit.became || "Nothing"}</p>
                    </li>
                ))}
            </ul>

            <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-[#EEE9DD] pt-5">
                <form action={readEdits}>
                    <input type="hidden" name="businessId" value={businessId} />

                    <button
                        type="submit"
                        className="inline-flex min-h-11 items-center rounded-xl bg-brand-ink px-4 text-[15px] font-semibold text-white"
                    >
                        Mark as read
                    </button>
                </form>

                <Link
                    href={`/admin/businesses/${businessId}`}
                    className="inline-flex min-h-11 items-center px-2 text-[15px] font-semibold text-[#9B2C14] underline"
                >
                    Take it down
                </Link>
            </div>
        </>
    );
}

export default async function AdminReviewPage({
    searchParams,
}: {
    searchParams: Promise<{ tab?: string; open?: string }>;
}) {
    const params = await searchParams;
    const tab: Tab = params.tab === "pages" || params.tab === "edits" ? params.tab : "all";

    return (
        <Suspense fallback={<ReviewLoading />}>
            <ReviewContent tab={tab} openId={params.open} />
        </Suspense>
    );
}
