import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import { readableInk } from "@/lib/stamp-card-design";

import {
    CARD_BAND,
    CARD_BEHIND,
    CARD_BODY,
    CARD_BODY_FACE,
    CARD_DISPLAY,
    CARD_HEADLINE,
    CARD_INK,
    CARD_LINE,
    CARD_LINKS,
    CARD_LOGO,
    CARD_MONO,
    CARD_NOTE,
    CARD_PLACE_NAME,
    CARD_QR,
    CARD_QR_PAGE,
    CARD_QUIET,
    CARD_RADIUS,
    CARD_FACTS_BLOCK,
    CARD_RULE,
    CARD_STATUS,
    CARD_TEAR,
    CARD_TEAR_PAGE,
    CARD_MAX_WIDTH,
} from "@/lib/card-design";

// The pieces both cards are made of (mockup 214). They are here rather
// than in either card so that the band is one band: it was two, and
// the offer's and the stamp card's drifted apart.

export type CardUse = "picture" | "place" | "list";
// "small" is the row a place's page draws (230 to 232): the same
// card, said shorter, in fixed px rather than cqw.
export type CardSize = "light" | "full" | "small";

export type CardPlace = {
    name: string;
    // Up to two letters, drawn in the band's circle.
    initials: string;
    // Where the place is. A card is how most people find a place
    // again, so its name opens it -- above the card's own overlay
    // link, where there is one.
    href?: string;
};

// The shell. container-type is what makes every cqw inside it measure
// against this card rather than the window, so one drawing fits any
// column it is given.
export function CardShell({
    children,
    label,
    picture,
    style,
}: {
    children: ReactNode;
    label?: string;
    // A picture is announced as one image and holds nothing to press.
    picture?: boolean;
    style?: CSSProperties;
}) {
    // A card is an article: a thing in its own right, in a list of
    // them. It was one before the redraw, and the pages that count
    // cards count those. A picture is not -- it is announced as one
    // image, with nothing inside it to find.
    const Tag = picture ? "div" : "article";

    return (
        <Tag
            {...(picture ? { role: "img" as const, "aria-label": label } : { "aria-label": label })}
            // CARD_MAX_WIDTH is the cap the sheet draws and DESIGN.md
            // states: a card is never wider than it. Everything inside
            // is in cqw, so a card given a 548px column did not just
            // look big -- its corners, its band and its headline all
            // grew with it. The cap is here rather than on each page
            // so there is one of it.
            style={{
                width: "100%",
                maxWidth: CARD_MAX_WIDTH,
                boxSizing: "border-box",
                containerType: "inline-size",
                ...style,
            }}
        >
            <div
                style={{
                    borderRadius: CARD_RADIUS,
                    overflow: "hidden",
                    display: "flex",
                    flexDirection: "column",
                    color: CARD_INK,
                    fontFamily: CARD_BODY_FACE,
                    lineHeight: "normal",
                }}
            >
                {children}
            </div>
        </Tag>
    );
}

// The band: the place on the left, or what the card is; the kind on
// the right, or a status on an ink label.
export function Band({
    colour,
    place,
    kind,
    status,
}: {
    colour: string;
    // Named, where the page does not already say whose card it is.
    place?: CardPlace;
    kind: string;
    status?: string;
}) {
    // 214 draws the band's words in ink, and its eight colours are all
    // light enough for that. A place may store its own hex, so the ink
    // is worked out rather than assumed: a dark one gets cream.
    const words = readableInk(colour);

    return (
        <div
            // Named, so anything that has to find the band -- a test
            // checking a place's colour, for one -- asks for the band
            // rather than counting divs.
            data-slot="card-band"
            style={{
                background: colour,
                color: words,
                padding: CARD_BAND.padding,
                minHeight: CARD_BAND.minHeight,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: CARD_BAND.gap,
                fontSize: CARD_BAND.fontSize,
                fontWeight: CARD_BAND.fontWeight,
                letterSpacing: CARD_BAND.letterSpacing,
                textTransform: "uppercase",
            }}
        >
            <span style={{ minWidth: 0 }}>
                {place ? (
                    <span
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: CARD_BAND.gap,
                            minWidth: 0,
                            textTransform: "none",
                            letterSpacing: 0,
                        }}
                    >
                        <span
                            aria-hidden="true"
                            style={{
                                flex: "none",
                                width: CARD_LOGO.size,
                                height: CARD_LOGO.size,
                                borderRadius: "50%",
                                background: words,
                                color: colour,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontFamily: CARD_DISPLAY,
                                fontWeight: 800,
                                fontSize: CARD_LOGO.fontSize,
                            }}
                        >
                            {place.initials}
                        </span>

                        {place.href ? (
                            <Link
                                href={place.href}
                                className="relative z-20"
                                style={{
                                    fontFamily: CARD_DISPLAY,
                                    fontWeight: 800,
                                    fontSize: CARD_PLACE_NAME.fontSize,
                                    letterSpacing: CARD_PLACE_NAME.letterSpacing,
                                    lineHeight: CARD_PLACE_NAME.lineHeight,
                                    color: "inherit",
                                    textDecoration: "none",
                                }}
                            >
                                {place.name}
                            </Link>
                        ) : (
                            <span
                                style={{
                                    fontFamily: CARD_DISPLAY,
                                    fontWeight: 800,
                                    fontSize: CARD_PLACE_NAME.fontSize,
                                    letterSpacing: CARD_PLACE_NAME.letterSpacing,
                                    lineHeight: CARD_PLACE_NAME.lineHeight,
                                }}
                            >
                                {place.name}
                            </span>
                        )}
                    </span>
                ) : (
                    kind
                )}
            </span>

            <span style={{ flex: "none" }}>
                {status ? (
                    <span
                        style={{
                            background: words,
                            color: colour,
                            padding: CARD_STATUS.padding,
                            borderRadius: CARD_STATUS.borderRadius,
                            whiteSpace: "nowrap",
                        }}
                    >
                        {status}
                    </span>
                ) : (
                    place && kind
                )}
            </span>
        </div>
    );
}

// A card in a list or on a page is a thing in its own right, and its
// reward or its offer is that thing's name: it was a heading before
// the redraw and it stays one, which is how somebody reading the page
// with a screen reader finds it. A picture is announced as one image,
// so inside that there is nothing to head.
export function Headline({ children, heading = true }: { children: ReactNode; heading?: boolean }) {
    const Tag = heading ? "h3" : "span";

    return (
        <Tag
            style={{
                fontFamily: CARD_DISPLAY,
                fontWeight: 800,
                fontSize: CARD_HEADLINE.fontSize,
                lineHeight: CARD_HEADLINE.lineHeight,
                letterSpacing: CARD_HEADLINE.letterSpacing,
                margin: 0,
            }}
        >
            {children}
        </Tag>
    );
}

export function Line({ children }: { children: ReactNode }) {
    return (
        <span style={{ fontSize: CARD_LINE.fontSize, fontWeight: CARD_LINE.fontWeight, color: CARD_NOTE }}>
            {children}
        </span>
    );
}

export function Body({ padding, gap, children }: { padding: string; gap?: string; children: ReactNode }) {
    return (
        <div
            style={{
                background: CARD_BODY,
                padding,
                display: "flex",
                flexDirection: "column",
                ...(gap ? { gap } : {}),
            }}
        >
            {children}
        </div>
    );
}

// Where it tears. The bites are half outside the card, and the card's
// own overflow clips them, which is what makes them bites rather than
// circles.
export function Tear({
    behind = CARD_BEHIND,
    size = CARD_TEAR,
}: {
    behind?: string;
    // The card's own, in cqw, or a page's, in px (lib/card-design.ts).
    size?: typeof CARD_TEAR | typeof CARD_TEAR_PAGE;
}) {
    return (
        <div
            aria-hidden="true"
            style={{ position: "relative", background: CARD_BODY, height: size.height }}
        >
            {(["left", "right"] as const).map((side) => (
                <span
                    key={side}
                    aria-hidden="true"
                    style={{
                        position: "absolute",
                        [side]: size.biteOffset,
                        top: "50%",
                        width: size.bite,
                        height: size.bite,
                        marginTop: size.biteOffset,
                        borderRadius: "50%",
                        background: behind,
                    }}
                />
            ))}

            <span
                style={{
                    position: "absolute",
                    left: size.inset,
                    right: size.inset,
                    top: "50%",
                    marginTop: "-1px",
                    borderTop: size.border,
                    opacity: size.opacity,
                }}
            />
        </div>
    );
}

// Small capitals inside the body.
export function Quiet({ children }: { children: ReactNode }) {
    return (
        <span
            style={{
                fontSize: CARD_BAND.fontSize,
                fontWeight: 600,
                letterSpacing: CARD_BAND.letterSpacing,
                textTransform: "uppercase",
                color: CARD_QUIET,
            }}
        >
            {children}
        </span>
    );
}

// The QR on its own white tile, with the code under it. The QR itself
// is passed in: what it encodes is the page's business, not the card's.
export function QrBlock({
    qr,
    code,
    note,
    scale = "card",
}: {
    qr: ReactNode;
    code: string;
    // "page": a card that is the whole screen rather than one in a
    // column, where the tile is 216px however wide the column is
    // (224, and the voucher's own page before it).
    scale?: "card" | "page";
    // What staff will do with it, under the code (224). It changes
    // when the reward is ready, so the card is told rather than
    // working it out.
    note?: ReactNode;
}) {
    const page = scale === "page";
    const tile = page ? CARD_QR_PAGE.tilePadding : CARD_QR.tilePadding;

    return (
        <div
            style={{
                alignSelf: "center",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: page ? CARD_QR_PAGE.gap : CARD_QR.gap,
            }}
        >
            <Quiet>Show it when you pay</Quiet>

            <span
                style={{
                    background: "#FFFFFF",
                    borderRadius: page ? CARD_QR_PAGE.tileRadius : CARD_QR.tileRadius,
                    padding: tile,
                    display: "flex",
                }}
            >
                <span
                    aria-hidden="true"
                    style={{
                        flex: "none",
                        // 216 less its 16px of padding each side.
                        width: page ? `calc(${CARD_QR_PAGE.tile} - 2 * ${tile})` : CARD_QR.size,
                        height: page ? `calc(${CARD_QR_PAGE.tile} - 2 * ${tile})` : CARD_QR.size,
                        display: "flex",
                    }}
                >
                    {qr}
                </span>
            </span>

            <span
                // Named, so anything that has to read the code off a
                // card asks for the code.
                data-slot="card-code"
                style={{
                    fontFamily: CARD_MONO,
                    fontSize: page ? CARD_QR_PAGE.codeFontSize : CARD_QR.codeFontSize,
                    fontWeight: 700,
                    letterSpacing: page ? CARD_QR_PAGE.codeLetterSpacing : CARD_QR.codeLetterSpacing,
                }}
            >
                {code}
            </span>

            {note && (
                <span
                    style={{
                        fontSize: CARD_FACTS_BLOCK.noteFontSize,
                        lineHeight: CARD_FACTS_BLOCK.lineHeight,
                        color: CARD_QUIET,
                        textAlign: "center",
                    }}
                >
                    {note}
                </span>
            )}
        </div>
    );
}

// What the card says about itself, under a rule: when it was started,
// when it was last stamped (224). A line with nothing behind it is
// left out rather than drawn empty.
export function CardFacts({ lines }: { lines: ReactNode[] }) {
    const said = lines.filter(Boolean);

    if (said.length === 0) return null;

    return (
        <div
            style={{
                borderTop: `1px solid ${CARD_RULE}`,
                paddingTop: CARD_FACTS_BLOCK.paddingTop,
                display: "flex",
                flexDirection: "column",
                gap: CARD_FACTS_BLOCK.gap,
                fontSize: CARD_FACTS_BLOCK.fontSize,
                lineHeight: CARD_FACTS_BLOCK.lineHeight,
                color: CARD_QUIET,
            }}
        >
            {said.map((line, at) => (
                <span key={at}>{line}</span>
            ))}
        </div>
    );
}

// Terms and View page, under a rule. Both are slots: the card draws
// them, the page decides where they go.
export function CardLinks({
    terms,
    middle,
    viewPage,
}: {
    terms?: ReactNode;
    // What sits between them on a card that has something to say
    // there: when the card closes, or where the place is (132, 133).
    middle?: ReactNode;
    viewPage?: ReactNode;
}) {
    if (!terms && !middle && !viewPage) return null;

    return (
        <div
            style={{
                borderTop: `1px solid ${CARD_RULE}`,
                paddingTop: CARD_QR.tilePadding,
                display: "flex",
                justifyContent: "space-between",
                fontSize: CARD_LINKS.fontSize,
                fontWeight: 600,
            }}
        >
            <span>{terms}</span>
            {middle && <span style={{ color: CARD_QUIET, fontWeight: 500 }}>{middle}</span>}
            <span>{viewPage}</span>
        </div>
    );
}
