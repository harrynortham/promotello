"use client";

import { nativeSelectClassName } from "@/components/category-select";
import { SELECT, WithChevron } from "@/components/dark-field";
import Link from "next/link";
import { useState } from "react";

import { StampCardDesignPicker } from "@/components/stamp-card-design-picker";
import {
    followReasons,
    isReviewLayout,
    isFollowLayout,
    isStampCardLayout,
    POSTER_LAYOUTS,
    QrPoster,
    type FollowPromises,
    type PosterLayout,
} from "@/components/qr-poster";
import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
    DEFAULT_STAMP_ICON,
    cardColourName,
    type CardColour,
} from "@/lib/stamp-card-design";
import { CUSTOM_COLOUR } from "@/lib/poster-colour";
import { posterAtWidth } from "@/lib/poster-sizes";
import { createQrCode } from "./actions";

// A4 is 794px wide at 96dpi, and the preview is a quarter of that. The
// paper size is chosen on the print page itself, where the sheet is in
// front of you — asking twice only invited the two to disagree.
const PREVIEW_WIDTH = 256;

// The create form and the poster it will print, side by side, so the
// colour and the words can be seen before the code exists.
export function PosterDesigner({
    businessId,
    businessName,
    place,
    logoUrl,
    offers,
    stampCard,
    promises,
    reviewUrl,
    previewSvg,
    previewLink,
    waitingForApproval = false,
    startOn,
    hasWifi = false,
}: {
    businessId: string;
    businessName: string;
    // The page has not been checked yet, so a scan does not open it yet.
    // The poster is still worth making and printing — it simply starts
    // working when the page does.
    waitingForApproval?: boolean;
    // Which target to open on, when somebody arrived here meaning one:
    // "stamp_card" for the card, or an offer's id.
    startOn?: string | null;
    place?: string | null;
    logoUrl?: string | null;
    offers: {
        id: string;
        title: string;
        discount: string;
        description: string;
        approval_status?: string;
    }[];
    // The card being handed out, if there is one. A poster by the
    // door is the strongest thing a business has for it.
    stampCard: {
        id: string;
        name: string;
        stamps_required: number;
        reward: string;
        terms: string | null;
        card_colour: string | null;
        card_header: string | null;
        card_accent: string | null;
        stamp_icon: string | null;
    } | null;
    promises: FollowPromises;
    // Their Google reviews link, if they have added one. Without it
    // there is nothing for a review poster to open.
    reviewUrl?: string | null;
    hasWifi?: boolean;
    previewSvg: string;
    previewLink: string;
}) {
    // "Make a poster for this card" on the stamp card page means this card,
    // and the link from a new offer means that offer, so the form opens
    // on it rather than making them choose again what they just said. An
    // id that is not theirs, or an offer that has since gone, falls back
    // to the business page rather than opening on nothing.
    const openingOn =
        startOn === "stamp_card" && stampCard
            ? "stamp_card"
            : offers.some((offer) => offer.id === startOn)
                ? String(startOn)
                : "business";

    const [colour, setColour] = useState<CardColour | typeof CUSTOM_COLOUR>(cardColourName(null));
    // Their own two, once they have opened the picker.
    const [custom, setCustom] = useState<{ header: string; accent: string } | null>(null);
    const [layout, setLayout] = useState<PosterLayout>(
        // The same rule the target dropdown applies below: a poster
        // pointed at the card leads with the card. Arriving with the card
        // already chosen skipped it, so the one link that exists to make
        // a card poster opened on a layout that does not draw one.
        openingOn === "stamp_card" ? "stamp_card" : "classic",
    );
    const [eyebrow, setEyebrow] = useState("");
    const [headline, setHeadline] = useState("");
    const [target, setTarget] = useState(openingOn);
    // The line under the headline, which only an offer poster has. Null
    // means it hasn't been touched, so it follows the offer that is
    // chosen rather than keeping the first one's words.
    const [detail, setDetail] = useState<string | null>(null);

    // The poster says whatever the code opens. Pointed at the business
    // page it invites people in; pointed at an offer it sells that offer.
    // The preview and the placeholders follow the choice above them, so
    // what is on screen is what comes out of the printer.
    const chosenOffer = offers.find((option) => option.id === target) ?? null;
    const chosenStampCard = target === "stamp_card" ? stampCard : null;
    const follows = target === "follow";
    const reviews = target === "review";
    const promised = followReasons(promises);

    // Named rather than listed as features: a business reading this is
    // deciding whether the sheet is worth printing, not shopping.
    const missing: string[] = [];

    if (!promises.emailsOffers) {
        missing.push("On Pro, every offer you publish is emailed to them.");
    }

    if (!promises.welcome || !promises.birthday) {
        missing.push(
            promises.emailsOffers
                ? "On Growth, they also get a reward for following and a treat on their birthday."
                : "On Growth they also get a reward for following and a treat on their birthday.",
        );
    }

    // What the poster says when the business hasn't written its own
    // words: the offer's, the card's, or the business page's.
    const suggestedEyebrow = reviews
        ? "Enjoyed it?"
        : follows
            ? "Follow us"
            : chosenStampCard
            ? `Collect ${chosenStampCard.stamps_required} stamps`
            : chosenOffer
                ? "Exclusive offer"
                : "Scan for offers";

    const suggestedHeadline = reviews
        ? "Leave us a review"
        : follows
            ? "Be first to know"
            : chosenStampCard
            ? `Get ${chosenStampCard.reward.charAt(0).toLowerCase() + chosenStampCard.reward.slice(1)}`
            : chosenOffer
                ? chosenOffer.discount
                : `See what's on at ${businessName}`;

    const description = detail ?? chosenOffer?.description ?? chosenStampCard?.terms ?? "";

    // Four arrangements for anything, two more that draw the card, one
    // that asks to be followed and three that ask for a review. The last
    // two kinds are the only ones offered on their own codes, because
    // every other layout promises offers somewhere on it.
    const layoutsOnOffer = reviews
        ? POSTER_LAYOUTS.filter((option) => "forReview" in option && option.forReview)
        : follows
            ? POSTER_LAYOUTS.filter((option) => "forFollow" in option && option.forFollow)
            : POSTER_LAYOUTS.filter(
                (option) =>
                    !("forFollow" in option && option.forFollow) &&
                    !("forReview" in option && option.forReview) &&
                    (!("forStampCard" in option && option.forStampCard) || Boolean(chosenStampCard)) &&
                    // Same rule as the card: a layout that cannot draw
                    // what it promises is not offered. Picking "Wi-Fi
                    // and offers" with no network saved would print an
                    // ordinary poster and look like a bug.
                    (!("forWifi" in option && option.forWifi) || hasWifi),
            );

    const width = PREVIEW_WIDTH;

    // The same poster for the big preview and for each layout thumbnail,
    // so the small ones are the real thing rather than a drawing of it.
    const poster = {
        businessName,
        place,
        logoUrl,
        offer:
            chosenOffer ??
            (chosenStampCard ? { discount: suggestedHeadline, description: chosenStampCard.terms } : null),
        eyebrowFallback: suggestedEyebrow,
        caption: chosenStampCard
            ? "Join free on Promotello and collect a stamp every time you visit."
            : null,
        // What the stamp layouts draw: the card in its own colours.
        card: chosenStampCard
            ? {
                stampsRequired: chosenStampCard.stamps_required,
                reward: chosenStampCard.reward,
                terms: chosenStampCard.terms,
                colour: chosenStampCard.card_colour,
                header: chosenStampCard.card_header,
                accent: chosenStampCard.card_accent,
                stampIcon: chosenStampCard.stamp_icon,
            }
            : null,
        qrMarkup: previewSvg,
        promises,
        link: previewLink,
        colour,
        headerColour: custom?.header,
        accentColour: custom?.accent,
        eyebrow,
        headline,
        detail: description,
    };

    return (
        <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
            <form action={createQrCode} className="flex-1 space-y-5">
                <input type="hidden" name="businessId" value={businessId} />
                {chosenStampCard && (
                    <input type="hidden" name="stampCardProgramId" value={chosenStampCard.id} />
                )}

                <div className="space-y-2">
                    <Label htmlFor="qr-label">Where will it go?</Label>
                    <Input
                        id="qr-label"
                        name="label"
                        required
                        minLength={2}
                        maxLength={60}
                        placeholder="Front window"
                    />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="qr-target">What should it open?</Label>
                    <WithChevron>
                    <select
                        id="qr-target"
                        name="target"
                        value={target}
                        onChange={(event) => {
                            const next = event.target.value;
                            setTarget(next);
                            setDetail(null);

                            // The stamp layouts only exist where there
                            // is a card: pointing a poster at one leads
                            // with the card, and pointing it away from
                            // one can't leave a layout behind that has
                            // nothing left to draw.
                            if (next === "stamp_card") {
                                setLayout("stamp_card");
                            } else if (next === "follow") {
                                // The other layouts all say "scan for
                                // offers", which this sheet is not for.
                                setLayout("follow");
                            } else if (next === "review") {
                                setLayout("review_quiet");
                            } else if (
                                isStampCardLayout(layout)
                                || isFollowLayout(layout)
                                || isReviewLayout(layout)
                            ) {
                                setLayout("classic");
                            }
                        }}
                        className={SELECT}
                    >
                        <option value="business">Your business profile page</option>
                        <option value="follow">Follow us: a scan puts them on your list</option>
                        {/* Only where there is somewhere to send them.
                            A review poster with no Google link behind it
                            lands on the business's own page, which is
                            not what the sheet promised. */}
                        {reviewUrl && (
                            <option value="review">Review us: a scan opens your Google reviews</option>
                        )}
                        {stampCard && (
                            <option value="stamp_card">Stamp card: {stampCard.name}</option>
                        )}
                        {offers.map((option) => {
                            // An offer still being checked can't be pointed at
                            // yet, but leaving it out of the list looks like
                            // we lost it. It is here, and it says why.
                            const waiting = option.approval_status === "pending";

                            return (
                                <option key={option.id} value={option.id} disabled={waiting}>
                                    Offer: {option.title}
                                    {waiting ? " — waiting for approval" : ""}
                                </option>
                            );
                        })}
                    </select>
                    </WithChevron>

                    {/* What a follower actually gets from this business
                        today, and what they would get on a bigger plan.
                        The sheet only prints what is true, so this is
                        where the business finds out why a line it
                        expected is not on it. */}
                    {follows && (
                        <div className="rounded-xl border border-brand-ink/10 bg-brand-paper p-4 text-sm leading-6">
                            <p className="font-medium text-brand-ink">
                                Following you means they hear from you without having to look.
                            </p>

                            {promised.length > 0 ? (
                                <>
                                    <p className="mt-2 text-brand-ink/75">
                                        Your poster promises{promised.length === 1 ? "" : ":"}
                                    </p>
                                    <ul className="mt-1 list-disc space-y-0.5 pl-5 text-brand-ink/75">
                                        {promised.map((line) => (
                                            <li key={line}>{line}</li>
                                        ))}
                                    </ul>
                                </>
                            ) : (
                                <p className="mt-2 text-brand-ink/75">
                                    Right now the poster promises nothing, because nothing is sent
                                    to your followers on Free. It still works: a scan puts them on
                                    your list, and they hear from you the moment you move up.
                                </p>
                            )}

                            {missing.length > 0 && (
                                <p className="mt-3 text-brand-ink/75">
                                    {missing.join(" ")}{" "}
                                    <Link
                                        href={`/business/${businessId}/billing`}
                                        className="font-medium text-brand-accent-text underline-offset-4 hover:underline"
                                    >
                                        See the plans
                                    </Link>
                                </p>
                            )}
                        </div>
                    )}

                    {offers.some((option) => option.approval_status === "pending") && (
                        <p className="text-xs leading-5 text-muted-foreground">
                            An offer can be pointed at once it is approved,
                            usually the same day. We will email you.
                        </p>
                    )}
                </div>

                <StampCardDesignPicker
                    colour={colour}
                    icon={DEFAULT_STAMP_ICON}
                    onColour={setColour}
                    onIcon={() => undefined}
                    showStamps={false}
                    colourLabel="Poster colour"
                    custom={custom}
                    onCustom={(value) => {
                        setCustom(value);
                        setColour(CUSTOM_COLOUR);
                    }}
                />

                {/* Real posters at thumbnail size: the shape is the
                    whole point, and a drawing of it would be a second
                    thing to keep in step with the first. */}
                <div className="space-y-2">
                    <Label>Layout</Label>

                    <div className="grid grid-cols-4 gap-3">
                        {layoutsOnOffer.map((option) => (
                            <button
                                key={option.value}
                                type="button"
                                aria-pressed={layout === option.value}
                                onClick={() => setLayout(option.value)}
                                className={`cursor-pointer rounded-lg border p-1.5 text-center transition ${
                                    layout === option.value
                                        ? "border-brand-accent-text ring-2 ring-brand-accent-text/20"
                                        : "border-brand-ink/15 hover:border-brand-ink/40"
                                }`}
                            >
                                {/* A picture of a poster, not a poster:
                                    the name under it is what this button
                                    is, and nobody wants four whole
                                    posters read out to them. */}
                                <span
                                    aria-hidden="true"
                                    className="mx-auto block w-fit overflow-hidden rounded border border-brand-ink/10"
                                >
                                    <QrPoster {...poster} {...posterAtWidth(72)} layout={option.value} />
                                </span>

                                <span className="mt-1.5 block text-[11px] font-medium leading-4">
                                    {option.label}
                                </span>
                            </button>
                        ))}
                    </div>

                    <p className="text-xs leading-5 text-brand-ink/65">
                        {layoutsOnOffer.find((option) => option.value === layout)?.hint}
                    </p>
                </div>

                <div className="space-y-2">
                    <Label htmlFor="poster-eyebrow">Small line</Label>
                    <Input
                        id="poster-eyebrow"
                        name="posterEyebrow"
                        maxLength={40}
                        value={eyebrow}
                        onChange={(event) => setEyebrow(event.target.value)}
                        placeholder={suggestedEyebrow}
                    />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="poster-headline">Headline</Label>
                    <Input
                        id="poster-headline"
                        name="posterHeadline"
                        maxLength={90}
                        value={headline}
                        onChange={(event) => setHeadline(event.target.value)}
                        placeholder={suggestedHeadline}
                    />
                    <p className="text-xs leading-5 text-brand-ink/65">
                        Leave both empty and the poster uses the words above.
                    </p>
                </div>

                {(chosenOffer || chosenStampCard) && (
                    <div className="space-y-2">
                        <Label htmlFor="poster-description">Description</Label>
                        <Textarea
                            id="poster-description"
                            name="posterDescription"
                            rows={3}
                            maxLength={140}
                            value={description}
                            onChange={(event) => setDetail(event.target.value)}
                        />
                        <p className="text-xs leading-5 text-brand-ink/65">
                            The line under the headline. It starts as the{" "}
                            {chosenStampCard ? "card's own terms" : "offer's own description"} —
                            shorten it for a poster read from across the room.
                        </p>
                    </div>
                )}

                <input type="hidden" name="posterColour" value={colour} />
                <input type="hidden" name="posterLayout" value={layout} />
                {colour === CUSTOM_COLOUR && custom && (
                    <>
                        <input type="hidden" name="posterHeader" value={custom.header} />
                        <input type="hidden" name="posterAccent" value={custom.accent} />
                    </>
                )}

                <SubmitButton variant="primary"
                    size="lg"
                    pendingLabel="Creating…"
                    className="w-full sm:w-auto"
                >
                    Make this poster
                </SubmitButton>

                {/* The code can be made now; what it opens is still being
                    read (20270125090000). A scan before then lands on a
                    page that says the business is coming, so this is a
                    note about timing rather than a thing withheld. */}
                {waitingForApproval && (
                    <p className="text-sm leading-6 text-brand-ink/65">
                        Make it now and keep it ready: a scan opens your page, so it starts
                        working the moment your page is live — usually the same day. Until
                        then, anyone scanning it is told you are on your way.
                    </p>
                )}
            </form>

            {/* top-24 clears the site header, which is sticky and 80px
                tall, so the poster isn't half under it. */}
            <div className="w-full shrink-0 lg:sticky lg:top-24 lg:w-64">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-ink/65">
                    What gets printed
                </p>

                <div
                    data-slot="poster-preview"
                    className="mt-3 overflow-hidden rounded-xl border border-brand-ink/10 shadow-sm"
                    style={{ width }}
                >
                    <QrPoster {...poster} {...posterAtWidth(width)} layout={layout} />
                </div>

                <p className="mt-3 text-xs leading-5 text-brand-ink/65">
                    Ready to print, with your logo filled in.
                </p>

                {/* The poster is the obvious thing on this page, so the
                    bare code has to be shown rather than mentioned: the
                    download buttons sit beside each code further down,
                    where nobody about to print a poster is looking. */}
                <p className="mt-6 text-xs font-semibold uppercase tracking-[0.18em] text-brand-ink/65">
                    And the code on its own
                </p>

                <div
                    className="mt-3 flex items-center gap-3 rounded-xl border border-brand-ink/10 bg-white p-3"
                    style={{ width }}
                >
                    <span
                        className="size-16 shrink-0 [&>svg]:h-full [&>svg]:w-full"
                        dangerouslySetInnerHTML={{ __html: previewSvg }}
                    />

                    <p className="text-xs leading-5 text-brand-ink/65">
                        Yours to download as an image or a print-shop file, for a
                        menu, a sticker, a leaflet or a post.
                    </p>
                </div>
            </div>
        </div>
    );
}
