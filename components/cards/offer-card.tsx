import type { ReactNode } from "react";

import { SmallRow, SmallSaid, SmallStub, SmallTear, SmallWords } from "./small-row";
import {
    held,
    CARD_BODY_PADDING,
    CARD_CODE,
    CARD_SPENT_BAND,
    CARD_FACTS,
    CARD_MONO,
    CARD_NOTE,
    CARD_QUIET,
    cardColourOf,
} from "@/lib/card-design";

import {
    Band,
    Body,
    CardLinks,
    CardShell,
    Headline,
    Line,
    QrBlock,
    Quiet,
    Tear,
    type CardPlace,
    type CardSize,
    type CardUse,
} from "./parts";

// An offer, in the one design (mockup 214).
//
// The same drawing wherever an offer appears: a picture on /me and the
// marketing pages, a box on a place's own page, a row in the
// customer's lists, and the full card they open to use. Only the
// band's words and the last row change.
//
// Nothing here is styled from outside. What a page decides is what the
// card says and what its buttons do -- the buttons come in as slots,
// so the card owns the look and the page owns the action.

export type OfferState = "on" | "grabbed" | "used" | "ended";

export type OfferCardProps = {
    size?: CardSize;
    use?: CardUse;
    state?: OfferState;
    // One of the eight by name, or a place's own hex.
    colour?: string | null;
    // The colour of the page behind it, which the bites are cut out of.
    behind?: string;
    place: CardPlace;
    headline: string;
    // The line under the headline: when it can be used, or what
    // happened to it.
    line?: string | null;
    // The words on the ink label at the right of the band. A place's
    // page and a list say one; a picture does not.
    status?: string;
    code?: string;
    // The full card only.
    qr?: ReactNode;
    facts?: { label: string; value: string }[];
    terms?: ReactNode;
    viewPage?: ReactNode;
    // The one thing the page asks for, where there is one.
    action?: ReactNode;
    // The offer's photo, above the band, the way the offer's own page
    // draws it (203/205). 214 draws no photo, so no page passes one
    // unless its own does: today that is the editor's preview, which
    // has to be the thing the customer will open or it is not worth
    // having. 16:9 and cropped to fill, which is what the page does.
    photo?: string | null;
};

export function OfferCard({
    size = "light",
    use = "picture",
    state = "on",
    colour,
    behind,
    place,
    headline,
    line,
    status,
    code,
    qr,
    facts,
    terms,
    viewPage,
    action,
    photo,
}: OfferCardProps) {
    // Spent cards take the grey band (214): used and ended are a
    // record of something, not something to do.
    const spent = state === "used" || state === "ended";
    const band = spent ? CARD_SPENT_BAND : cardColourOf(colour);
    // A picture says whose it is; the other two sit where the page has
    // already said, or in a list that mixes places.
    const named = use !== "place";
    const full = size === "full";

    // A place's own page (230, 232): words, a tear stood on its end,
    // and a stub holding the one button. The state picks the stub's
    // colour and whether there is anything to press at all.
    if (size === "small") {
        return (
            <SmallRow label={`Offer: ${headline}, from ${place.name}`} spent={spent}>
                <SmallWords label={status} headline={headline} line={line} />
                <SmallTear />
                {/* A spent offer has nothing to press at all (232):
                    the stub says what happened to it instead, in the
                    same shape as "None left". */}
                <SmallStub colour={spent ? null : band}>
                    {spent ? (
                        <SmallSaid>{state === "used" ? "Done" : "None left"}</SmallSaid>
                    ) : (
                        action
                    )}
                </SmallStub>
            </SmallRow>
        );
    }

    return (
        <CardShell
            picture={use === "picture"}
            label={`Offer: ${headline}, from ${place.name}`}
        >
            {/* alt="" because the card already says what it is: the
                shell carries the label, and a photograph of a bag of
                beans adds nothing a screen reader needs twice. */}
            {photo && (
                <img
                    src={photo}
                    alt=""
                    style={{
                        display: "block",
                        width: "100%",
                        aspectRatio: "16 / 9",
                        objectFit: "cover",
                    }}
                />
            )}

            <Band colour={band} place={named ? place : undefined} kind="Offer" status={status} />

            <Body padding={CARD_BODY_PADDING.toTear} gap={held(2.14)}>
                <Headline heading={use !== "picture"}>{headline}</Headline>
                {line && <Line>{line}</Line>}
            </Body>

            <Tear behind={behind} />

            {full && qr && code ? (
                <>
                    <Body padding={CARD_BODY_PADDING.qrStub}>
                        <QrBlock qr={qr} code={code} />
                    </Body>

                    <Tear behind={behind} />

                    <Body padding={CARD_BODY_PADDING.facts} gap={held(4.29)}>
                        {facts && facts.length > 0 && (
                            <div
                                style={{
                                    display: "flex",
                                    gap: held(5.71),
                                    fontSize: CARD_FACTS.valueFontSize,
                                }}
                            >
                                {facts.map((fact) => (
                                    <span
                                        key={fact.label}
                                        style={{ flex: 1, display: "flex", flexDirection: "column", gap: "2px" }}
                                    >
                                        <span
                                            style={{
                                                fontSize: CARD_FACTS.labelFontSize,
                                                fontWeight: 600,
                                                letterSpacing: "0.1em",
                                                textTransform: "uppercase",
                                                color: CARD_QUIET,
                                            }}
                                        >
                                            {fact.label}
                                        </span>
                                        <span style={{ fontWeight: 600 }}>{fact.value}</span>
                                    </span>
                                ))}
                            </div>
                        )}

                        <CardLinks terms={terms} viewPage={viewPage} />
                    </Body>
                </>
            ) : (
                <Body padding={CARD_BODY_PADDING.stub}>
                    {action ?? (
                        <span
                            style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: held(3.57),
                            }}
                        >
                            <span style={{ fontSize: CARD_CODE.fontSize, fontWeight: 600 }}>
                                {state === "used"
                                    ? "Hope it was a good one."
                                    : state === "ended"
                                      ? "It can't be used any more."
                                      : "Show it when you pay"}
                            </span>

                            {code && state !== "ended" && (
                                <span
                                    data-slot="card-code"
                                    style={{
                                        fontFamily: CARD_MONO,
                                        fontSize: CARD_CODE.fontSize,
                                        fontWeight: 700,
                                        letterSpacing: CARD_CODE.letterSpacing,
                                        color: CARD_NOTE,
                                    }}
                                >
                                    {code}
                                </span>
                            )}
                        </span>
                    )}
                </Body>
            )}
        </CardShell>
    );
}

export { Quiet as OfferCardLabel };
