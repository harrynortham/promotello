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

// The band on a card that has been spent: used, ended, or a stamp
// card that has closed (214 draws it three times). The place's colour
// is for something somebody can still do; once it is done the card is
// a record, and keeping the colour on it makes a list of spent ones
// shout as loudly as the live one.
export const CARD_SPENT_BAND = "#E8E2D3";

// How wide a card is ever drawn (214). Everything else here is in
// cqw, measured against the card's own width, so this one number is
// what keeps a card in a wide column from growing its corners, its
// band and its headline along with it.
//
// 500 since 9 December 2026, raised from 420 so that the cards fill
// their column on the desktop place page, where 213 now draws two
// equal piles of 492.
export const CARD_MAX_WIDTH = 500;

// The sizes are in container query units, so a card is the same
// drawing at any width -- up to a point. Past CARD_HELD_AT a share of
// the width stops growing: at 492 the band came out 84px tall with a
// 37px headline and 35px corners, which is the same drawing wearing a
// 17% magnifying glass. A card can fill a wide column; its band and
// its type should not grow with the room.
//
// Under that width nothing changes: a 350px card is what 214 draws,
// to the pixel.
const CARD_HELD_AT = 420;

// A share of the card's width, held at what that share comes to on a
// CARD_HELD_AT card. Exported because the two card components have a
// few gaps of their own, and a gap that keeps growing when nothing
// around it does is the same fault in miniature.
export function held(share: number) {
    return `min(${share}cqw, ${Number((share * CARD_HELD_AT) / 100).toFixed(2)}px)`;
}

// The same, for a value that pulls outwards (a bite sitting half
// outside the card): the bigger of two negatives is the smaller pull.
function pulled(share: number) {
    return `max(-${share}cqw, -${Number((share * CARD_HELD_AT) / 100).toFixed(2)}px)`;
}

export const CARD_RADIUS = held(7.14);

// The band. Its own type is the small capitals on the right; the
// place's name inside it sets its own.
export const CARD_BAND = {
    padding: `${held(3.93)} ${held(5.71)}`,
    // 9.29cqw is how tall the band's contents are at least -- a logo's
    // worth -- and 214 measures it against the content box, where the
    // sheet has no border-box rule. Everything here is border-box, so
    // the padding has to be in the number or the band comes out 18px
    // short at 350 and the whole card with it.
    minHeight: `calc(${held(9.29)} + 2 * ${held(3.93)})`,
    gap: held(3.21),
    // The count and "Reward ready": 3.04cqw in 214, and in 76, 77 and
    // 221 alike. It was 3.39 here, which widened the pill enough to
    // wrap a place's name onto a second line.
    fontSize: held(3.04),
    fontWeight: 600,
    letterSpacing: "0.1em",
} as const;

export const CARD_LOGO = { size: held(9.29), fontSize: `calc(${held(9.29)} * 0.4)` } as const;

export const CARD_PLACE_NAME = {
    // 5.00cqw: the same in all four mockups that draw a band.
    fontSize: held(5.00),
    letterSpacing: "-0.02em",
    lineHeight: 1.05,
} as const;

// A status on an ink label, with the place's colour as its words.
export const CARD_STATUS = { padding: `${held(1.61)} ${held(2.86)}`, borderRadius: held(1.79) } as const;

// The body. The headline is never in the band.
export const CARD_HEADLINE = {
    fontSize: held(7.50),
    lineHeight: 1,
    letterSpacing: "-0.025em",
} as const;

export const CARD_LINE = { fontSize: held(4.46), fontWeight: 500 } as const;

// Where the offer tears: a bite from each side, half outside the card
// so its own overflow clips them, and a dashed ink line between.
export const CARD_TEAR = {
    height: held(6.43),
    bite: held(6.43),
    biteOffset: pulled(3.21),
    inset: held(5.71),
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
    freeFontSize: held(3.39),
} as const;

// What the full card adds: the QR on its own white tile, then the
// code under it.
export const CARD_QR = {
    tileRadius: held(4.29),
    tilePadding: held(3.57),
    size: held(42.86),
    gap: held(2.86),
    codeFontSize: held(6.07),
    codeLetterSpacing: "0.12em",
} as const;

// The QR at a page's scale, where a voucher is the hero of its own
// page rather than a card in a column (200 and 202): a 216px tile
// with the code under it.
export const CARD_QR_PAGE = {
    tile: "216px",
    tileRadius: "18px",
    tilePadding: "16px",
    // A stamp card's own page draws the code the same size (224).
    gap: "14px",
    codeFontSize: "30px",
    codeLetterSpacing: "4px",
} as const;

// What the card says about itself under a rule: when it was started,
// when it was last stamped (224). Quiet, and stacked.
//
// px, not cqw: these are only drawn on a card's own page, where the
// card is the screen rather than one in a column -- the same reason
// CARD_QR_PAGE is px. The note under the code is a shade larger than
// the facts, which is how 224 has them.
export const CARD_FACTS_BLOCK = {
    fontSize: "14px",
    noteFontSize: "15px",
    lineHeight: 1.45,
    gap: "6px",
    paddingTop: "14px",
} as const;

// The code on a light card's stub, which is smaller than the full
// card's.
export const CARD_CODE = { fontSize: held(4.46), letterSpacing: "0.08em" } as const;

// When and Ends, then Terms and View page.
export const CARD_FACTS = { labelFontSize: held(3.04), valueFontSize: held(4.11) } as const;
export const CARD_LINKS = { fontSize: held(4.11), underlineOffset: "3px" } as const;

// The two faces, named so a card never spells them out.
export const CARD_DISPLAY = "'Bricolage Grotesque', sans-serif";
export const CARD_BODY_FACE = "Inter, system-ui, sans-serif";
export const CARD_MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";

// The body's padding, which differs by what sits under it.
export const CARD_BODY_PADDING = {
    // Down to a tear line.
    toTear: `${held(5.00)} ${held(5.71)} ${held(2.86)}`,
    // Down to the foot of the card.
    toFoot: `${held(5.00)} ${held(5.71)} ${held(5.71)}`,
    // A stub between a tear line and the foot.
    stub: `${held(2.86)} ${held(5.71)} ${held(5.71)}`,
    // A stub holding the QR, which has the facts under it.
    qrStub: `${held(3.57)} ${held(5.71)}`,
    // A full stamp card, which ends with the links rather than a line
    // of its own.
    toLinks: `${held(5.00)} ${held(5.71)}`,
    // The last block of a full offer: the facts, then the links.
    facts: `${held(3.57)} ${held(5.71)} ${held(5.00)}`,
} as const;

// ---------------------------------------------------------------------------
// The small row: a third size, for a place's own page
// ---------------------------------------------------------------------------
//
// 230, 231 and 232. The light card from 214 is too big on /@handle:
// at 492px wide it is about 283px tall, so three offers and a stamp
// card ran to 1,377px beside a left column a third of that.
//
// The same card, said shorter -- words on the left, a stub on the
// right holding the one button. Not a new card: the same data, the
// same states, the same place's colour.
//
// These are px, not cqw. A row is as wide as its column and is never
// scaled, so a number measured off 232 is the number on the screen.
export const CARD_SMALL = {
    radius: "16px",
    bodyPadding: "13px 8px 14px 16px",
    bodyGap: "3px",
    label: {
        fontSize: "11px",
        letterSpacing: "0.9px",
        // The font's own leading, not the page's 1.5: 232 leaves this
        // at normal, and inheriting 1.5 made the label 16.5px where it
        // draws 14 -- which is the whole row 2.5px too tall.
        lineHeight: "normal",
    },
    headline: {
        fontSize: "19px",
        lineHeight: 1.08,
        letterSpacing: "-0.4px",
    },
    line: {
        fontSize: "14px",
        lineHeight: 1.35,
    },
    // The stub: the place's colour while there is something to press,
    // and the spent cream when there is not.
    stub: {
        padding: "12px 14px",
        gap: "10px",
    },
    button: {
        minHeight: "44px",
        padding: "0 18px",
        fontSize: "15px",
    },
    // What a stub says when there is nothing to press ("None left").
    said: {
        fontSize: "13px",
        padding: "0 6px",
    },
    // The tear, stood up: a strip of body with the dashed line down
    // its right edge and a bite half outside each end.
    tear: {
        width: "10px",
        inset: "18px",
        bite: "24px",
        border: `2px dashed ${CARD_INK}`,
        opacity: 0.85,
    },
    // Five to a row, the last one ringed and saying Free. These sit
    // on the place's colour rather than on the body, so a filled one
    // is ink: the stub is already the place's colour, and a stamp in
    // that colour on that colour is no stamp at all.
    stamp: {
        size: "24px",
        gap: "4px",
        freeFontSize: "8px",
        filled: CARD_INK,
        ring: "rgba(21, 20, 18, 0.35)",
        freeRing: CARD_INK,
    },
    // Used, or all gone: the whole row fades.
    spentOpacity: 0.6,
} as const;
