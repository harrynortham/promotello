"use client";

import { STAMP_COOLDOWN_MINUTES, stampCooldown } from "@/lib/stamp-cooldown";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FiCamera } from "react-icons/fi";

import { ScanQrButton } from "@/components/scan-qr-button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { readScannedCode } from "@/lib/card-code";
import { Button } from "@/components/ui/button";
import {
    addScannedStamp,
    giveScannedReward,
    lookUpScannedCode,
    markScannedVoucherUsed,
    type FoundCard,
    type FoundOffer,
    type LookUp,
} from "./scan-actions";

// "Scan their code." on Today (mockups 128 desktop, 129 phone, 130 for
// what happens next).
//
// One button for both kinds. The QR a customer shows carries the
// address it opens, so a scan nearly always knows what it found; a
// typed code cannot, because both codes are the same ten hex
// characters from the same generator, so it is looked up both ways and
// staff are asked only when both hit (lib/card-code.ts).
//
// Everything happens over Today. Nobody walks away from a queue to
// read a result on another page.

type Stage =
    | { at: "closed" }
    | { at: "camera" }
    | { at: "looking" }
    | { at: "found"; what: LookUp }
    | { at: "done"; message: string }
    | { at: "failed"; title: string; detail: string };

export function ScanAndLookUp({
    businessId,
    hasStampCard,
}: {
    businessId: string;
    // Growth and Pro have stamp cards; Free does not, and a line about
    // one is a line about something they cannot do.
    hasStampCard: boolean;
}) {
    const router = useRouter();
    const [stage, setStage] = useState<Stage>({ at: "closed" });
    const [typed, setTyped] = useState("");
    const [pending, startTransition] = useTransition();
    const typeBox = useRef<HTMLInputElement>(null);

    const open = stage.at !== "closed";

    function close() {
        setStage({ at: "closed" });
        setTyped("");
        // Today's numbers and "Just now" are server-rendered, so they
        // only move when the page is asked again.
        router.refresh();
    }

    function look(code: string, kind: "redeem" | "stamp" | "either") {
        setStage({ at: "looking" });

        startTransition(async () => {
            const what = await lookUpScannedCode(businessId, code, kind);
            setStage({ at: "found", what });
        });
    }

    function onType(event: React.FormEvent) {
        event.preventDefault();

        const result = readScannedCode(typed);

        if (!result) {
            setStage({
                at: "failed",
                title: "That isn't a code.",
                detail: "It is the letters and numbers under their QR code, with nothing else.",
            });
            return;
        }

        look(result.code, result.kind);
    }

    function markUsed(offer: FoundOffer) {
        startTransition(async () => {
            const outcome = await markScannedVoucherUsed(offer.redemptionId);

            setStage(
                outcome.ok
                    ? { at: "done", message: `${offer.title} is marked used.` }
                    : { at: "failed", title: "That didn't go through.", detail: outcome.reason },
            );
        });
    }

    function stamp(card: FoundCard, giving: boolean) {
        startTransition(async () => {
            const outcome = giving
                ? await giveScannedReward(card.code)
                : await addScannedStamp(card.code);

            setStage(
                outcome.ok
                    ? {
                          at: "done",
                          message: giving
                              ? `${card.reward} given.`
                              : `Stamp ${Math.min(card.stamps + 1, card.stampsRequired)} of ${card.stampsRequired} added.`,
                      }
                    : { at: "failed", title: "That didn't go through.", detail: whyCardFailed(outcome.reason) },
            );
        });
    }

    return (
        <section className="flex flex-wrap items-stretch gap-x-8 gap-y-6 rounded-[26px] bg-brand-accent px-[30px] py-7 text-brand-ink">
            <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3">
                <span
                    className="-rotate-[3deg] self-start rounded-[6px] bg-brand-ink px-[9px] py-1 font-heading text-[12px] font-extrabold uppercase tracking-[1px] text-brand-accent"
                >
                    Customer in front of you?
                </span>

                <h2 className="font-heading text-[30px] font-extrabold leading-[0.95] tracking-[-1.2px] sm:text-[40px]">
                    Scan their code.
                </h2>

                <p className="text-[16px] leading-[1.45]">
                    {hasStampCard
                        ? "One button for both. It works out whether it's an offer or a stamp card."
                        : "One button. It finds the offer they grabbed."}
                </p>

                <Button variant="ink" size="lg" className="mt-auto self-stretch sm:self-start" type="button"
                    onClick={() => setStage({ at: "camera" })}>
                    <FiCamera aria-hidden="true" size={26} />
                    Scan a code
                </Button>
            </div>

            <form
                onSubmit={onType}
                className="flex min-w-0 flex-[1_1_300px] flex-col gap-2.5 rounded-[20px] border-2 border-brand-ink bg-brand-paper px-[22px] py-5"
            >
                <label
                    htmlFor="look-up-code"
                    className="font-heading text-[20px] font-extrabold tracking-[-0.3px]"
                >
                    No camera? Type it.
                </label>

                <span id="look-up-hint" className="text-[14px] text-[#4F4A42]">
                    The letters and numbers under their QR code.
                </span>

                <div className="flex flex-wrap gap-2">
                    <input
                        id="look-up-code"
                        ref={typeBox}
                        name="code"
                        value={typed}
                        onChange={(event) => setTyped(event.target.value)}
                        aria-describedby="look-up-hint"
                        placeholder="7F3A9C2E10"
                        autoComplete="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        className="box-border min-h-[56px] min-w-0 flex-[1_1_150px] rounded-[14px] border-2 border-brand-ink bg-white px-4 font-mono text-[20px] font-semibold uppercase tracking-[2px] text-brand-ink"
                    />

                    <Button variant="outline" className="flex-none" type="submit">
                        Find it
                    </Button>
                </div>
            </form>

            {/* The camera itself is the one on Redemptions and the
                stamp card page. Here it hands the scan back rather
                than navigating, so the result opens over Today. */}
            <ScanQrButton
                trigger={false}
                open={stage.at === "camera"}
                onOpenChange={(next) => {
                    if (!next && stage.at === "camera") setStage({ at: "closed" });
                }}
                title="Point at the code on their phone."
                description="One scanner reads both kinds of code."
                onScan={(result) => look(result.code, result.kind)}
            />

            <Dialog
                open={open && stage.at !== "camera"}
                onOpenChange={(next) => !next && close()}
            >
                <DialogContent className="gap-3.5 rounded-[28px] border-0 bg-brand-ink p-[18px] text-brand-paper sm:max-w-md">
                    <Result
                        stage={stage}
                        pending={pending}
                        businessId={businessId}
                        onScanAnother={() => setStage({ at: "camera" })}
                        onTypeInstead={() => {
                            setStage({ at: "closed" });
                            typeBox.current?.focus();
                        }}
                        onMarkUsed={markUsed}
                        onStamp={stamp}
                        onPick={(what) => setStage({ at: "found", what })}
                    />
                </DialogContent>
            </Dialog>
        </section>
    );
}

function Result({
    stage,
    pending,
    businessId,
    onScanAnother,
    onTypeInstead,
    onMarkUsed,
    onStamp,
    onPick,
}: {
    stage: Stage;
    pending: boolean;
    businessId: string;
    onScanAnother: () => void;
    onTypeInstead: () => void;
    onMarkUsed: (offer: FoundOffer) => void;
    onStamp: (card: FoundCard, giving: boolean) => void;
    onPick: (what: LookUp) => void;
}) {
    if (stage.at === "looking") {
        return (
            <>
                <DialogHeader>
                    <DialogTitle>Looking it up…</DialogTitle>
                    <DialogDescription>One moment.</DialogDescription>
                </DialogHeader>
            </>
        );
    }

    if (stage.at === "done") {
        return (
            <>
                <DialogHeader>
                    <DialogTitle>Done.</DialogTitle>
                    <DialogDescription>{stage.message}</DialogDescription>
                </DialogHeader>

                <p aria-live="polite" className="sr-only">
                    {stage.message}
                </p>

                <Actions>
                    <Secondary onClick={onScanAnother}>Scan another</Secondary>
                </Actions>
            </>
        );
    }

    if (stage.at === "failed") {
        return (
            <>
                <DialogHeader>
                    <DialogTitle>{stage.title}</DialogTitle>
                    <DialogDescription>{stage.detail}</DialogDescription>
                </DialogHeader>

                <p aria-live="polite" className="sr-only">
                    {stage.title} {stage.detail}
                </p>

                {/* "Scan another", because that is what the button
                    does -- onScanAnother. "Try again" read as "press
                    this and the same card will work", which after a
                    cooldown is the one thing it will not do (M3). */}
                <Actions>
                    <Secondary onClick={onScanAnother}>Scan another</Secondary>
                    <Secondary onClick={onTypeInstead}>Type the code instead</Secondary>
                </Actions>
            </>
        );
    }

    if (stage.at !== "found") return null;

    const what = stage.what;

    if (what.kind === "not-found" || what.kind === "wrong-place") {
        const title =
            what.kind === "not-found"
                ? `Can't find ${what.code}.`
                : `${what.code} isn't yours.`;
        const detail =
            what.kind === "not-found"
                ? "Check the letters with them. It may be a code from another place."
                : "That code belongs to another business, so there is nothing here to mark.";

        return (
            <>
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{detail}</DialogDescription>
                </DialogHeader>

                <p aria-live="polite" className="sr-only">
                    {title} {detail}
                </p>

                <Actions>
                    <Secondary onClick={onScanAnother}>Try again</Secondary>
                </Actions>
            </>
        );
    }

    // The same ten characters matched both. Nothing in the code says
    // which, so the person holding the phone is asked.
    if (what.kind === "both") {
        return (
            <>
                <DialogHeader>
                    <DialogTitle>Which one do they mean?</DialogTitle>
                    <DialogDescription>
                        That code matches an offer and a stamp card. Ask them which they are
                        showing you.
                    </DialogDescription>
                </DialogHeader>

                <Actions>
                    <Primary onClick={() => onPick(what.offer)}>
                        The offer: {what.offer.title}
                    </Primary>

                    <Secondary onClick={() => onPick(what.card)}>
                        The stamp card: {what.card.stamps} of {what.card.stampsRequired}
                    </Secondary>
                </Actions>
            </>
        );
    }

    if (what.kind === "offer") return <OfferResult offer={what} pending={pending} onMarkUsed={onMarkUsed} onScanAnother={onScanAnother} businessId={businessId} />;

    return <CardResult card={what} pending={pending} onStamp={onStamp} onScanAnother={onScanAnother} />;
}

function OfferResult({
    offer,
    pending,
    businessId,
    onMarkUsed,
    onScanAnother,
}: {
    offer: FoundOffer;
    pending: boolean;
    businessId: string;
    onMarkUsed: (offer: FoundOffer) => void;
    onScanAnother: () => void;
}) {
    const ended = offer.expiresAt !== null && new Date(offer.expiresAt) < new Date();

    if (offer.usedAt) {
        const when = whenWords(offer.usedAt);

        return (
            <>
                <DialogHeader>
                    <DialogTitle>Already used.</DialogTitle>
                    <DialogDescription>
                        This offer was used {when}. Each code works once.
                    </DialogDescription>
                </DialogHeader>

                <p aria-live="polite" className="sr-only">
                    Already used, {when}.
                </p>

                <Actions>
                    <Secondary onClick={onScanAnother}>Try again</Secondary>
                </Actions>
            </>
        );
    }

    if (ended) {
        return (
            <>
                <DialogHeader>
                    <DialogTitle>That offer has ended.</DialogTitle>
                    <DialogDescription>
                        It finished {whenWords(offer.expiresAt!)}. Nothing to mark.
                    </DialogDescription>
                </DialogHeader>

                <Actions>
                    <Secondary onClick={onScanAnother}>Try again</Secondary>
                    <Secondary>
                        <Link href={`/business/${businessId}/offers`}>See your offers</Link>
                    </Secondary>
                </Actions>
            </>
        );
    }

    return (
        <>
            <DialogHeader>
                <DialogTitle className="sr-only">An offer</DialogTitle>
                <DialogDescription className="sr-only">
                    {offer.title}, ready to mark used.
                </DialogDescription>
            </DialogHeader>

            <Badge>Offer</Badge>

            <div className="ticket flex flex-col gap-2 rounded-[18px] bg-brand-paper px-[22px] py-[18px] text-brand-ink">
                <span className="font-heading text-[24px] font-extrabold leading-none tracking-[-0.5px]">
                    {offer.title}
                </span>

                {offer.terms && <span className="text-[14px]">{offer.terms}</span>}

                <span className="font-mono text-[18px] font-semibold tracking-[2px]">
                    {offer.code}
                </span>
            </div>

            <p className="text-[15px] text-[#D9D4C8]">
                {offer.customerName ? `${offer.customerName} grabbed it` : "Grabbed"}{" "}
                {whenWords(offer.claimedAt)}. Good to use now.
            </p>

            <Actions>
                <Primary disabled={pending} onClick={() => onMarkUsed(offer)}>
                    {pending ? "Marking…" : "Mark it used"}
                </Primary>

                <Secondary onClick={onScanAnother}>Scan another</Secondary>
            </Actions>
        </>
    );
}

function CardResult({
    card,
    pending,
    onStamp,
    onScanAnother,
}: {
    card: FoundCard;
    pending: boolean;
    onStamp: (card: FoundCard, giving: boolean) => void;
    onScanAnother: () => void;
}) {
    const left = Math.max(card.stampsRequired - card.stamps, 0);

    // The guard refuses another stamp within ten minutes of the last
    // one. The screen used to offer "Add a stamp" anyway, so the only
    // way to find out was to press it in front of a customer and read
    // a dialog that then under-stated the wait by nine minutes (M3).
    //
    // Worked out when the panel is drawn, which is when it is read. A
    // dialog left open past the window would need a timer, and the
    // honest fix for that is scanning again -- which is the button
    // underneath.
    const waiting = card.full ? null : stampCooldown(card.lastStampedAt);

    return (
        <>
            <DialogHeader>
                <DialogTitle className="sr-only">A stamp card</DialogTitle>
                <DialogDescription className="sr-only">
                    {card.stamps} of {card.stampsRequired} towards {card.reward}.
                </DialogDescription>
            </DialogHeader>

            <Badge>Stamp card</Badge>

            <div className="flex flex-col gap-2 rounded-[18px] bg-brand-paper px-[22px] py-[18px] text-brand-ink">
                <span className="font-heading text-[24px] font-extrabold leading-none tracking-[-0.5px]">
                    {card.reward}
                </span>

                <span className="self-start rounded-full bg-brand-accent px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[1px]">
                    Free
                </span>
            </div>

            <p className="text-[15px] text-[#D9D4C8]">
                {card.stamps} of {card.stampsRequired}.{" "}
                {card.full
                    ? "The reward is ready."
                    : `${left} more and the next one's free.`}
            </p>

            {waiting && (
                <p className="text-[15px] text-[#D9D4C8]">
                    Stamped at {waiting.stampedAt}. The next stamp can go on from{" "}
                    {waiting.nextAt}.
                </p>
            )}

            <Actions>
                {/* Not offered while the window is running: a button
                    that cannot work is worse than no button, because
                    pressing it is how you find out. */}
                {waiting ? null : (
                    <Primary disabled={pending} onClick={() => onStamp(card, card.full)}>
                        {pending ? "Saving…" : card.full ? "Give the reward" : "Add a stamp"}
                    </Primary>
                )}

                <Secondary onClick={onScanAnother}>Scan another</Secondary>
            </Actions>
        </>
    );
}

function Badge({ children }: { children: React.ReactNode }) {
    return (
        <span className="self-start rounded-[6px] border-2 border-brand-paper px-2 py-[3px] text-[11px] font-semibold uppercase tracking-[1px]">
            {children}
        </span>
    );
}

function Actions({ children }: { children: React.ReactNode }) {
    return <div className="mt-auto flex flex-col gap-2">{children}</div>;
}

function Primary({
    children,
    disabled,
    onClick,
}: {
    children: React.ReactNode;
    disabled?: boolean;
    onClick?: () => void;
}) {
    return (
        <Button variant="primary" type="button"
            disabled={disabled}
            onClick={onClick}>
            {children}
        </Button>
    );
}

function Secondary({
    children,
    onClick,
}: {
    children: React.ReactNode;
    onClick?: () => void;
}) {
    return (
        <Button variant="onInk" type="button"
            onClick={onClick}>
            {children}
        </Button>
    );
}

function whenWords(at: string | null) {
    if (!at) return "today";

    const when = new Date(at);
    const now = new Date();
    const sameDay = when.toDateString() === now.toDateString();
    const time = when
        .toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true })
        .replace(/\s/g, "")
        .toLowerCase();

    if (sameDay) return `today at ${time}`;

    return `on ${when.toLocaleDateString("en-GB", { weekday: "long" })} at ${time}`;
}

// The RPC's reasons, in words a person can act on.
function whyCardFailed(reason: string) {
    if (reason === "cooldown") {
        return `That card was stamped in the last ${STAMP_COOLDOWN_MINUTES} minutes. It can take another after that.`;
    }
    if (reason === "full") return "That card is already full. Give the reward instead.";
    if (reason === "finished") return "That card is finished.";
    if (reason === "own-card") return "That is your own card, which cannot be stamped here.";
    if (reason === "forbidden") return "You do not have permission to stamp this card.";
    if (reason === "not-found") return "We could not find that card.";

    return "Try it once more.";
}
