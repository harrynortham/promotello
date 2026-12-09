// The one design for an offer and a stamp card
// (docs/restyle/mockups/214-offer-and-stamp-card-the-one-design.html).
//
// Both cards are the same shape: a slim band in the place's colour,
// then an off-white body with the headline. The offer adds a bite from
// each side and a dashed line; the stamp card adds a row of stamps.
// Everything here is what they share, and nothing outside
// components/cards may hard-code it.
//
// The sizes are in container query units, so a card is the same
// drawing at any width: 7.14cqw of radius is 20px on a 280px card and
// 20px again on a 560px one. The card's own element carries
// container-type: inline-size, which is what cqw measures.

// The eight a place can pick. The band, the filled stamps and the
// status label's words take this colour; nothing else on the card
// does.
//
// This is the list, and lib/stamp-card-design.ts reads it: a business
// stores the name ("mint"), and the poster, the picker and the card
// all resolve it through here.
export const CARD_PALETTE = {
    lime: "#C8F53C",
    coral: "#FF6B4A",
    sunshine: "#FFD23F",
    mint: "#7CE0D3",
    bubblegum: "#FF8FC7",
    sky: "#6CB8FF",
    lilac: "#B79CFF",
    tangerine: "#FF9A3D",
} as const;

export type CardColourName = keyof typeof CARD_PALETTE;

export const CARD_COLOUR_NAMES = Object.keys(CARD_PALETTE) as CardColourName[];

// A card takes either one of the eight by name or a place's own hex.
export function cardColourOf(colour: string | null | undefined) {
    if (!colour) return CARD_PALETTE.lime;

    return colour in CARD_PALETTE ? CARD_PALETTE[colour as CardColourName] : colour;
}

// The colours that are not the place's.
export const CARD_INK = "#151412";
// The body behind everything but the band.
export const CARD_BODY = "#FBF8F1";
// The line under the headline, and the code on the stub.
export const CARD_NOTE = "#3B3833";
// Small capitals inside the body: "Show it when you pay", "When",
// "Ends".
export const CARD_QUIET = "#4F4A42";
// An empty stamp's ring, and the word Free inside it.
export const CARD_RING = "#CFC8B8";
export const CARD_RING_TEXT = "#6B665E";
// The rule above Terms and View page.
export const CARD_RULE = "#D3CDBF";
// What the bites are filled with: the colour of the page behind the
// card, so they read as cut out of it rather than drawn on it.
export const CARD_BEHIND = "#F4F0E6";

export const CARD_RADIUS = "7.14cqw";

// The band. Its own type is the small capitals on the right; the
// place's name inside it sets its own.
export const CARD_BAND = {
    padding: "3.93cqw 5.71cqw",
    minHeight: "9.29cqw",
    gap: "3.21cqw",
    fontSize: "3.39cqw",
    fontWeight: 600,
    letterSpacing: "0.1em",
} as const;

export const CARD_LOGO = { size: "9.29cqw", fontSize: "calc(9.29cqw * 0.4)" } as const;

export const CARD_PLACE_NAME = {
    fontSize: "5.36cqw",
    letterSpacing: "-0.02em",
    lineHeight: 1.05,
} as const;

// A status on an ink label, with the place's colour as its words.
export const CARD_STATUS = { padding: "1.61cqw 2.86cqw", borderRadius: "1.79cqw" } as const;

// The body. The headline is never in the band.
export const CARD_HEADLINE = {
    fontSize: "7.50cqw",
    lineHeight: 1,
    letterSpacing: "-0.025em",
} as const;

export const CARD_LINE = { fontSize: "4.46cqw", fontWeight: 500 } as const;

// Where the offer tears: a bite from each side, half outside the card
// so its own overflow clips them, and a dashed ink line between.
export const CARD_TEAR = {
    height: "6.43cqw",
    bite: "6.43cqw",
    biteOffset: "-3.21cqw",
    inset: "5.71cqw",
    border: `2px dashed ${CARD_INK}`,
    opacity: 0.85,
} as const;

// The same tear at a page's scale. An offer's own page draws the
// ticket at a fixed width rather than as a card that scales into a
// column, so its values are px (203 and 205) -- but it is the same
// tear, and this is where it is said.
export const CARD_TEAR_PAGE = {
    height: "0px",
    bite: "28px",
    biteOffset: "-14px",
    inset: "24px",
    border: `3px dashed ${CARD_INK}`,
    opacity: 0.85,
} as const;

// Five stamps to a row. Filled in the place's colour with the place's
// icon, empty with a ring, and the last slot says Free.
export const CARD_STAMPS = {
    perRow: 5,
    gap: "4%",
    ring: `2px solid ${CARD_RING}`,
    icon: "46%",
    freeFontSize: "3.39cqw",
} as const;

// What the full card adds: the QR on its own white tile, then the
// code under it.
export const CARD_QR = {
    tileRadius: "4.29cqw",
    tilePadding: "3.57cqw",
    size: "42.86cqw",
    gap: "2.86cqw",
    codeFontSize: "6.07cqw",
    codeLetterSpacing: "0.12em",
} as const;

// The QR at a page's scale, where a voucher is the hero of its own
// page rather than a card in a column (200 and 202): a 216px tile
// with the code under it.
export const CARD_QR_PAGE = { tile: "216px", tileRadius: "18px", tilePadding: "16px" } as const;

// The code on a light card's stub, which is smaller than the full
// card's.
export const CARD_CODE = { fontSize: "4.46cqw", letterSpacing: "0.08em" } as const;

// When and Ends, then Terms and View page.
export const CARD_FACTS = { labelFontSize: "3.04cqw", valueFontSize: "4.11cqw" } as const;
export const CARD_LINKS = { fontSize: "4.11cqw", underlineOffset: "3px" } as const;

// The two faces, named so a card never spells them out.
export const CARD_DISPLAY = "'Bricolage Grotesque', sans-serif";
export const CARD_BODY_FACE = "Inter, system-ui, sans-serif";
export const CARD_MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";

// The body's padding, which differs by what sits under it.
export const CARD_BODY_PADDING = {
    // Down to a tear line.
    toTear: "5.00cqw 5.71cqw 2.86cqw",
    // Down to the foot of the card.
    toFoot: "5.00cqw 5.71cqw 5.71cqw",
    // A stub between a tear line and the foot.
    stub: "2.86cqw 5.71cqw 5.71cqw",
    // A stub holding the QR, which has the facts under it.
    qrStub: "3.57cqw 5.71cqw",
    // A full stamp card, which ends with the links rather than a line
    // of its own.
    toLinks: "5.00cqw 5.71cqw",
    // The last block of a full offer: the facts, then the links.
    facts: "3.57cqw 5.71cqw 5.00cqw",
} as const;
