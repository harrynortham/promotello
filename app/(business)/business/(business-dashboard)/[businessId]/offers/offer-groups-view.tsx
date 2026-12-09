"use client";

import { useState } from "react";

import Link from "next/link";

import { TearLine } from "@/components/brand-shapes";
import { Button } from "@/components/ui/button";
import { WhyNotApproved } from "@/components/why-not-approved";

import { Ticket } from "@/components/brand-shapes";
import { whyNotLive, type GroupableOffer } from "./offer-groups";
import { PauseButton, RunAgainButton } from "./offer-buttons";

// docs/restyle/mockups/66-dashboard-offers-list.html: the live offer
// as a cream ticket, then Coming up, Ended and Drafts as lists.

type Offer = GroupableOffer & {
    id: string;
    slug: string;
    title: string;
    availability: string | null;
    terms: string | null;
    expires_at: string;
    approval_status: string;
    review_reason: string | null;
    review_note: string | null;
    grabbed: number;
    used: number;
};


const day = (value: string) =>
    new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
    });

function Status({ label }: { label: string }) {
    return (
        <span className="rounded-full bg-brand-ink px-3 py-1.5 text-xs font-semibold uppercase tracking-[1px] text-brand-accent">
            {label}
        </span>
    );
}

function Count({ value, label }: { value: number; label: string }) {
    return (
        <div>
            <p className="font-heading text-4xl font-extrabold leading-none tracking-tight">
                {value}
            </p>
            <p className="mt-1 text-sm text-brand-ink/60">{label}</p>
        </div>
    );
}

// The one at the top: the offer that is out there now.
function LiveTicket({ base, offer }: { base: string; offer: Offer }) {
    const stopped = whyNotLive(offer);

    return (
        <Ticket notch={11} className="bg-brand-paper text-brand-ink">
        <article className="px-6 py-6 sm:px-[34px] sm:py-[26px]">
            <div className="flex flex-wrap items-center gap-3">
                <Status label={stopped ?? "Live now"} />
                {offer.expires_at && (
                    <span className="text-sm font-semibold text-brand-ink">Ends {day(offer.expires_at)}</span>
                )}
            </div>

            <h3 className="mt-4 font-heading text-3xl font-extrabold leading-tight tracking-tight">
                {offer.title}
            </h3>

            {offer.availability && (
                <p className="mt-2 text-brand-ink">{offer.availability}</p>
            )}

            {/* The reason, where the mockup has nothing: a business
                looking for why its offer is not out there looks
                here first. */}
            {(offer.approval_status === "rejected" || offer.approval_status === "suspended") && (
                <div className="mt-4">
                    <WhyNotApproved
                        of="offer"
                        action={offer.approval_status === "suspended" ? "suspended" : "rejected"}
                        reason={offer.review_reason}
                        note={offer.review_note}
                    />
                </div>
            )}

            <TearLine className="my-6" />

            <div className="flex flex-wrap gap-x-10 gap-y-4">
                <Count value={offer.grabbed} label="grabbed it" />
                <Count value={offer.used} label="used it" />
            </div>

            <div className="mt-6 flex flex-wrap gap-2">
                <Button size="sm" variant="primary"
                    render={<Link href={`${base}/offers/${offer.id}/edit`} />}
                    nativeButton={false}
                >
                    Edit
                </Button>

                {/* Both of these send somebody to the offer, and a
                    plan-paused offer is not public: RLS keeps it out
                    of anon reads, so the page says it cannot be
                    found. Opening that is a dead link, and a poster
                    is a dead link somebody printed and stuck in the
                    window. Edit stays: it sends nobody anywhere, and
                    it is the one useful thing left while the offer
                    is down. */}

                {/* "View", because that is what it does: it opens the
                    offer's public page in the dashboard. It said
                    "Share it" and shared nothing -- no sheet, no
                    links, no copy. Real sharing exists, on that page,
                    through components/share-offer-button.tsx; this was
                    a link wearing the wrong label. */}
                <Button
                    render={offer.plan_paused_at ? undefined : <Link href={`/offers/${offer.slug}`} />}
                    nativeButton={!offer.plan_paused_at ? false : true}
                    disabled={Boolean(offer.plan_paused_at)}
                    variant="outline"
                    size="sm"
                >
                    View
                </Button>

                <Button
                    render={offer.plan_paused_at ? undefined : <Link href={`${base}/posters?for=${offer.id}`} />}
                    nativeButton={!offer.plan_paused_at ? false : true}
                    disabled={Boolean(offer.plan_paused_at)}
                    variant="outline"
                    size="sm"
                >
                    Make a poster
                </Button>

                {/* Pausing an offer the plan has already stopped
                    does nothing a business can see, and sets
                    paused_at as well -- so it would still be down
                    after they upgraded, for a reason they had
                    forgotten. The way out is the plan. */}
                {offer.plan_paused_at ? (
                    <Button
                        render={<Link href={`${base}/billing`} />}
                        nativeButton={false}
                        variant="outline"
                        size="sm"
                    >
                        Go Pro to run it
                    </Button>
                ) : (
                    <PauseButton offerId={offer.id} paused={Boolean(offer.paused_at)} />
                )}
            </div>
        </article>
        </Ticket>
    );
}

function Row({
    base,
    offer,
    showCounts,
    action,
}: {
    base: string;
    offer: Offer;
    showCounts?: boolean;
    action: "edit" | "again" | "finish";
}) {
    const stopped = whyNotLive(offer);

    return (
        <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 border-t border-[#4A463F] py-4 first:border-t-0 first:pt-2">
            <div className="min-w-0 flex-[2_1_280px]">
                <h3 className="font-heading text-xl font-extrabold tracking-tight">
                    {offer.title}
                </h3>

                {/* Starts, ended, or neither. The two cases were the
                    only ones this served -- Coming up and Ended -- so
                    a paused offer with no dates on it read "Ended
                    undefined" the moment Paused became its own pile
                    (M13). Its availability is what there is to say. */}
                <p className="mt-1 text-sm text-[#A8A39A]">
                    {[
                        offer.starts_at
                            ? `Starts ${day(offer.starts_at)}`
                            : offer.expires_at
                                ? `Ended ${day(offer.expires_at)}`
                                : null,
                        offer.availability || null,
                    ]
                        .filter(Boolean)
                        .join(" · ")}
                </p>

                {showCounts && (
                    <p className="mt-2 text-sm font-semibold">
                        {offer.grabbed} grabbed · {offer.used} used
                    </p>
                )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
                {stopped && <Status label={stopped} />}

                {action === "again" ? (
                    <RunAgainButton offerId={offer.id} />
                ) : (
                    <Button
                        render={<Link href={`${base}/offers/${offer.id}/edit`} />}
                        nativeButton={false}
                        variant="onInk"
                        size="sm"
                    >
                        {action === "finish" ? "Finish it" : "Edit"}
                    </Button>
                )}
            </div>
        </li>
    );
}

const EMPTY: Record<string, string> = {
    paused: "Nothing paused. A paused offer waits here until you put it back up.",
    upcoming: "Nothing scheduled. An offer can wait for the day you want it.",
    ended: "Nothing has ended yet.",
    drafts: "No drafts. An offer you save unfinished waits here.",
};

function Group({
    id,
    title,
    empty,
    children,
}: {
    id: string;
    title: string;
    empty: boolean;
    children: React.ReactNode;
}) {
    return (
        <section className="rounded-3xl bg-[#24221F] p-[26px] text-brand-paper">
            <h2 className="font-heading text-2xl font-extrabold tracking-tight">{title}</h2>

            {empty ? (
                <p className="mt-4 text-[#A8A39A]">{EMPTY[id]}</p>
            ) : (
                children
            )}
        </section>
    );
}

const TABS = [
    ["live", "Live"],
    // Its own pile, because a paused offer is not live: nobody can
    // claim it. Counting it under Live said "Live (1)" about an offer
    // no customer could see, over a card that said "Paused by you"
    // (M13).
    ["paused", "Paused"],
    ["upcoming", "Coming up"],
    ["ended", "Ended"],
    ["drafts", "Drafts"],
] as const;

type TabId = (typeof TABS)[number][0];

export function OfferGroups({
    base,
    groups,
}: {
    base: string;
    groups: Record<TabId, Offer[]>;
}) {
    // Nothing picked to begin with, and everything on the page:
    // live first, then what is coming, what has ended and what was
    // never finished. A pill narrows it to one pile, and pressing the
    // same one again puts the rest back.
    //
    // It used to open on Live with Live filled in, which said the
    // other three were somewhere else -- and for a business with two
    // drafts and nothing live, the page looked empty.
    const [only, setOnly] = useState<TabId | null>(null);
    const showing = (id: TabId) => only === null || only === id;

    return (
        <>
            {/* Filters, not tabs: none pressed shows the lot. A
                tablist would have to have one selected, and the
                honest state here is "all of it". */}
            <div
                role="group"
                aria-label="Narrow the offers down"
                className="flex flex-wrap items-center gap-2"
            >
                <span className="text-sm font-semibold text-[#A8A39A]">Show</span>

                {TABS.map(([id, label]) => {
                    const current = only === id;

                    return (
                        <button
                            key={id}
                            type="button"
                            aria-pressed={current}
                            onClick={() => setOnly(current ? null : id)}
                            className={`flex min-h-[46px] items-center rounded-full border-2 border-brand-paper px-[18px] text-[15px] font-semibold transition-colors ${
                                current
                                    ? "bg-brand-paper text-brand-ink"
                                    : "text-brand-paper hover:bg-brand-paper/10"
                            }`}
                        >
                            {label} ({groups[id].length})
                        </button>
                    );
                })}
            </div>

            <div className="mt-6 flex flex-col gap-5">
            {showing("live") && (
            <section>
                {groups.live.length === 0 ? (
                    <p className="rounded-3xl border-2 border-dashed border-[#4A463F] p-8 text-center text-[#A8A39A]">
                        Nothing live. Your street&apos;s waiting.
                    </p>
                ) : (
                    <div className="flex flex-col gap-5">
                        {groups.live.map((offer) => (
                            <LiveTicket key={offer.id} base={base} offer={offer} />
                        ))}
                    </div>
                )}
            </section>
            )}

            {showing("paused") && (
                <Group id="paused" title="Paused" empty={groups.paused.length === 0}>
                    <ul className="mt-2">
                        {groups.paused.map((offer) => (
                            <Row key={offer.id} base={base} offer={offer} action="edit" />
                        ))}
                    </ul>
                </Group>
            )}

            {showing("upcoming") && (
                <Group id="upcoming" title="Coming up" empty={groups.upcoming.length === 0}>
                    <ul className="mt-2">
                        {groups.upcoming.map((offer) => (
                            <Row key={offer.id} base={base} offer={offer} action="edit" />
                        ))}
                    </ul>
                </Group>
            )}

            {showing("ended") && (
                <Group id="ended" title="Ended" empty={groups.ended.length === 0}>
                    <ul className="mt-2">
                        {groups.ended.map((offer) => (
                            <Row key={offer.id} base={base} offer={offer} showCounts action="again" />
                        ))}
                    </ul>
                </Group>
            )}

            {showing("drafts") && (
                <Group id="drafts" title="Drafts" empty={groups.drafts.length === 0}>
                    <ul className="mt-2">
                        {groups.drafts.map((offer) => (
                            <Row key={offer.id} base={base} offer={offer} action="finish" />
                        ))}
                    </ul>
                </Group>
            )}
            </div>
        </>
    );
}
