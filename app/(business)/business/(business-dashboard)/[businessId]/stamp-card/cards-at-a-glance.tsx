import { rewardWording } from "@/lib/stamp-card-design";
import Link from "next/link";

import { StampCard } from "@/components/stamp-card";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

// The stamp card page, as mockup 94 draws it: the card on offer
// with its numbers, then the ones still being finished, then the
// ones nobody is on any more.

export type CardAtAGlance = {
    id: string;
    name: string;
    reward: string;
    stamps_required: number;
    card_colour: string | null;
    card_header: string | null;
    card_accent: string | null;
    is_active: boolean;
    closed_at: string | null;
    holding: number;
    stamps_this_week: number;
    rewards_given: number;
};

const CARD = "flex flex-col gap-[18px] rounded-[24px] bg-[#24221F] p-[26px]";
const HEADING = "m-0 font-heading text-[22px] font-extrabold";
const QUIET = "m-0 text-[15px] leading-[1.5] text-[#D9D4C8]";

function Pill({ href, lead, children }: { href: string; lead?: boolean; children: React.ReactNode }) {
    return (
        <Link
            href={href}
            className={`inline-flex min-h-11 items-center rounded-full px-4 text-[14px] font-semibold ${
                lead
                    ? "bg-brand-accent text-brand-ink"
                    : "border-2 border-[#4A463F] text-brand-paper"
            }`}
        >
            {children}
        </Link>
    );
}

function Number({ value, label }: { value: number; label: string }) {
    return (
        <span className="flex flex-col">
            <span className="font-heading text-[32px] font-extrabold leading-none tracking-[-1px] tabular-nums">
                {value}
            </span>
            <span className="text-[14px] text-[#D9D4C8]">{label}</span>
        </span>
    );
}

function stoppedWhen(at: string | null): string {
    if (!at) return "Stopped";

    const when = new Date(at);
    const months = Math.round((Date.now() - when.getTime()) / 2_592_000_000);

    // Recently stopped is a date; long ago is just the month, which
    // is all anybody remembers of it.
    return months < 2
        ? `Stopped ${when.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: DEFAULT_TIME_ZONE })}`
        : `Stopped in ${when.toLocaleDateString("en-GB", { month: "long", timeZone: DEFAULT_TIME_ZONE })}`;
}

export function CardsAtAGlance({
    businessId,
    businessName,
    canManage,
    takingJoiners,
    cards,
}: {
    businessId: string;
    businessName: string;
    // Owner or admin. Somebody on the team may look and print, not
    // change -- docs/ACCOUNT-MENU.md.
    canManage: boolean;
    // The card is on, but the plan has stopped anyone joining it.
    // Saying "On offer" then is a lie the business acts on.
    takingJoiners: boolean;
    cards: CardAtAGlance[];
}) {
    const onOffer = cards.find((card) => card.is_active && !card.closed_at) ?? null;
    const rest = cards.filter((card) => card !== onOffer);
    // Saved for later and never handed out. It is switched off, which
    // is also true of a card that was stopped -- so these sat under
    // "Finished with", dated "Stopped", described as "Nobody left on
    // it", none of which had happened to them (H5).
    const drafts = rest.filter((card) => !card.is_active && !card.closed_at && card.holding === 0);
    const stopped = rest.filter((card) => !drafts.includes(card));
    const finishing = stopped.filter((card) => card.holding > 0);
    const finished = stopped.filter((card) => card.holding === 0);

    const base = `/business/${businessId}/stamp-card`;

    return (
        <div className="flex flex-col gap-6">
            {/* With nothing on offer the page would otherwise open on
                a list of closed cards and no word about why. The old
                page said so, and a business that has stopped its card
                has not necessarily meant to. */}
            {/* Mockup 153. Dashed, because it is a gap rather than a
                thing: nothing is being handed out, and the way out of
                it is in the panel. */}
            {!onOffer && cards.length > 0 && (
                <section className="flex flex-col gap-3.5 rounded-[24px] border-2 border-dashed border-[#4A463F] p-[26px]">
                    <div>
                        <span className="inline-block whitespace-nowrap rounded-full border-2 border-[#4A463F] px-[9px] py-[3px] text-[12px] font-semibold uppercase tracking-[1px] text-[#A8A39A]">
                            Nothing on offer
                        </span>
                    </div>

                    <h2 className="m-0 font-heading text-[30px] font-extrabold leading-none tracking-[-0.8px]">
                        New customers can&apos;t add a card right now
                    </h2>

                    <p className="m-0 text-[15px] leading-[1.5] text-[#D9D4C8]">
                        Hand one of your older cards out again, or start a new one. People
                        already holding a card carry on as normal.
                    </p>

                    {canManage && (
                        <div>
                            <Link
                                href={`${base}/new`}
                                className="inline-flex min-h-[52px] items-center rounded-full bg-[#C8F53C] px-[26px] font-heading text-[17px] font-extrabold text-[#151412]"
                            >
                                Start a new card
                            </Link>
                        </div>
                    )}
                </section>
            )}

            {onOffer && (
                <section className="flex flex-wrap items-start gap-6 rounded-[24px] bg-[#24221F] p-[26px]">
                    {/* 360 is the width mockup 132 draws the card at, and the
                        band is measured for it: at 300 the business's name
                        had 116px and truncated to "Harbour G...". */}
                    <div className="min-w-[240px] flex-[0_1_360px]">
                        {/* The same card the customer holds, which
                            is the point of showing it here: a preview
                            drawn by a second component goes out of
                            date the week after it is written. */}
                        <StampCard
                            businessName={businessName}
                            stampsRequired={onOffer.stamps_required}
                            reward={onOffer.reward}
                            stamps={3}
                            colour={onOffer.card_colour}
                            header={onOffer.card_header}
                            accent={onOffer.card_accent}
                            qr={false}
                        />
                    </div>

                    <div className="flex min-w-[260px] flex-1 flex-col gap-[18px]">
                        <div className="flex flex-col gap-2.5">
                            {/* Mockup 152 draws this as a pill, not a
                                line of coloured type: lime when the
                                card is being handed out, and the
                                outlined "nothing on offer" treatment
                                when it is not. */}
                            <div className="flex flex-wrap items-center gap-2.5">
                                <span
                                    className={
                                        takingJoiners
                                            ? "shrink-0 whitespace-nowrap rounded-full border-2 border-[#C8F53C] bg-[#C8F53C] px-[9px] py-[3px] text-[12px] font-semibold uppercase tracking-[1px] text-[#151412]"
                                            : "shrink-0 whitespace-nowrap rounded-full border-2 border-[#4A463F] px-[9px] py-[3px] text-[12px] font-semibold uppercase tracking-[1px] text-[#A8A39A]"
                                    }
                                >
                                    {takingJoiners ? "On offer" : "Not taking new members"}
                                </span>
                            </div>
                            <h2 className="m-0 font-heading text-[30px] font-extrabold leading-none tracking-[-0.8px]">
                                {onOffer.name}
                            </h2>
                            <span className="text-[13px] text-[#A8A39A]">New customers get this one</span>
                        </div>

                        <div className="flex flex-wrap gap-x-8 gap-y-3.5">
                            <Number value={onOffer.holding} label="people holding it" />
                            <Number value={onOffer.stamps_this_week} label="stamps this week" />
                            <Number value={onOffer.rewards_given} label="rewards handed over" />
                        </div>

                        <div className="flex flex-wrap gap-2">
                            {canManage && (
                                <>
                                    <Pill lead href={`${base}/${onOffer.id}/edit`}>Edit</Pill>
                                    <Pill href={`${base}/${onOffer.id}/edit#look`}>Change the look</Pill>
                                </>
                            )}
                            <Pill href={`/business/${businessId}/posters/new?for=stamp_card`}>Get the poster</Pill>
                            {canManage && (
                                <Pill href={`${base}/${onOffer.id}/edit#stop`}>Stop handing it out</Pill>
                            )}
                        </div>
                    </div>
                </section>
            )}

            {finishing.length > 0 && (
                <section className={CARD}>
                    <h2 className={HEADING}>Still being finished</h2>
                    <p className={QUIET}>
                        You&apos;ve stopped handing these out. Nobody new can join, but people
                        holding one keep collecting until their card is full.
                    </p>

                    <ul className="m-0 list-none p-0">
                        {finishing.map((card) => (
                            <Older key={card.id} card={card} base={base} businessName={businessName} onOffer={onOffer} canManage={canManage} />
                        ))}
                    </ul>
                </section>
            )}

            {/* Built and kept, never handed out. Its own section,
                because the only thing it needs is the thing none of
                the others does: putting it on offer. */}
            {drafts.length > 0 && (
                <section className={CARD}>
                    <h2 className={HEADING}>Saved for later</h2>

                    <p className={QUIET}>
                        Built, not handed out. Nobody can see {drafts.length === 1 ? "it" : "them"}{" "}
                        yet.
                    </p>

                    <ul className="m-0 list-none p-0">
                        {drafts.map((card) => (
                            <Draft
                                key={card.id}
                                card={card}
                                base={base}
                                businessName={businessName}
                                canManage={canManage}
                            />
                        ))}
                    </ul>
                </section>
            )}

            {finished.length > 0 && (
                <section className={CARD}>
                    <h2 className={HEADING}>Finished with</h2>

                    <ul className="m-0 list-none p-0">
                        {finished.map((card) => (
                            <Older key={card.id} card={card} base={base} businessName={businessName} onOffer={onOffer} canManage={canManage} />
                        ))}
                    </ul>

                    <p className={QUIET}>
                        A card keeps its name for good, so a new card needs a new name.
                    </p>
                </section>
            )}
        </div>
    );
}

// A card built and kept. The only thing it needs is the thing none of
// the other rows does, so it is its own row rather than an Older with
// the words swapped: no stopped date, nothing still collecting, and a
// way to put it on offer.
function Draft({
    card,
    base,
    businessName,
    canManage,
}: {
    card: CardAtAGlance;
    base: string;
    businessName: string;
    canManage: boolean;
}) {
    return (
        <li className="flex flex-wrap items-center gap-x-[18px] gap-y-3.5 border-t border-[#3A3731] py-4">
            <div className="flex-[0_0_150px] [zoom:0.5]">
                <StampCard
                    businessName={businessName}
                    stampsRequired={card.stamps_required}
                    reward={card.reward}
                    stamps={0}
                    colour={card.card_colour}
                    header={card.card_header}
                    accent={card.card_accent}
                    qr={false}
                    narrow
                />
            </div>

            <span className="flex min-w-0 flex-[1_1_180px] flex-col">
                {canManage ? (
                    <Link
                        href={`${base}/${card.id}/edit`}
                        className="text-[16px] font-semibold underline-offset-4 hover:underline"
                    >
                        {card.name}
                    </Link>
                ) : (
                    <span className="text-[16px] font-semibold">{card.name}</span>
                )}

                <span className="text-[13px] text-[#A8A39A]">
                    {card.stamps_required} stamps for {rewardWording(card.reward)}
                </span>
            </span>

            {canManage ? <Pill href={`${base}/${card.id}/edit#reopen`}>Hand it out</Pill> : null}
        </li>
    );
}

function Older({
    card,
    base,
    businessName,
    onOffer,
    canManage,
}: {
    card: CardAtAGlance;
    base: string;
    businessName: string;
    onOffer: CardAtAGlance | null;
    canManage: boolean;
}) {
    return (
        <li className="flex flex-wrap items-center gap-x-[18px] gap-y-3.5 border-t border-[#3A3731] py-4">
            {/* Half size, as the mockup draws it. */}
            <div className="flex-[0_0_150px] [zoom:0.5]">
                <StampCard
                    businessName={businessName}
                    stampsRequired={card.stamps_required}
                    reward={card.reward}
                    stamps={0}
                    colour={card.card_colour}
                    header={card.card_header}
                    accent={card.card_accent}
                    qr={false}
                    narrow
                />
            </div>

            <span className="flex min-w-0 flex-[1_1_180px] flex-col">
                {/* The way into the card. Without it a closed card is
                    unreachable whenever another one is on offer,
                    because the only other link -- Hand it out again --
                    is hidden in exactly that case. There is no page at
                    /<id>, only /<id>/edit. */}
                {canManage ? (
                    <Link
                        href={`${base}/${card.id}/edit`}
                        className="text-[16px] font-semibold underline-offset-4 hover:underline"
                    >
                        {card.name}
                    </Link>
                ) : (
                    <span className="text-[16px] font-semibold">{card.name}</span>
                )}
                <span className="text-[13px] text-[#A8A39A]">
                    {card.stamps_required} stamps for {rewardWording(card.reward)}
                </span>
            </span>

            <span className="flex min-w-0 flex-col text-[13px] text-[#A8A39A]">
                <span>{stoppedWhen(card.closed_at)}</span>
                <span>
                    {card.holding > 0 ? `${card.holding} still collecting` : "Nobody left on it"}
                </span>
            </span>

            {/* Only one card takes new joiners, so the offer has to
                stop before another can start. The rule is in the
                database; this is it said out loud. */}
            {onOffer ? (
                <span className="flex-[1_1_200px] text-[13px] text-[#A8A39A]">
                    Stop the {onOffer.name} first.
                    {" "}Only one card takes new joiners.
                </span>
            ) : canManage ? (
                <Pill href={`${base}/${card.id}/edit#reopen`}>Hand it out again</Pill>
            ) : null}
        </li>
    );
}
