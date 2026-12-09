// What a bio page is made of, and the order it comes in.
//
// One list, used by three things: the page that renders it, the screen
// that arranges it, and the tests. A business with no bio_sections rows
// gets DEFAULT_ORDER, so a page nobody has touched looks exactly as it
// did before any of this existed.
//
// Adding a kind here is not enough on its own -- the check constraint
// on bio_sections.kind has to learn it too, or the row cannot be saved.

import { CARD_COLOUR_NAMES, CARD_PALETTE } from "@/lib/card-design";

export const BIO_KINDS = [
    "notice",
    "offers",
    "stamp_card",
    // The link rows together, as mockup 142 draws them: one list,
    // then the hours and the address under it. They used to be split
    // around those two, so a page opened with three links, a table,
    // an address, and then four more links.
    "booking",
    "menu",
    "call",
    "whatsapp",
    "website",
    "review",
    "links",
    "hours",
    "find_us",
    "photos",
    "socials",
] as const;

export type BioKind = (typeof BIO_KINDS)[number];

// The order a page takes when nobody has arranged it. Offers first
// because it is the only thing somebody can take away today, the card
// under it, and the ways to reach them below both.
export const DEFAULT_ORDER: readonly BioKind[] = BIO_KINDS;

export type BioSection = { kind: BioKind; position: number; enabled: boolean };

export type BioSectionRow = { kind: string; position: number | null; enabled: boolean | null };

function isKind(value: string): value is BioKind {
    return (BIO_KINDS as readonly string[]).includes(value);
}

// The saved arrangement, with anything missing filled in from the
// default. A kind added to the product after a business last saved
// must still appear for them, at the bottom and switched on, or it
// would be invisible to everybody who arranged their page before it
// existed.
export function arrangement(rows: BioSectionRow[] | null | undefined): BioSection[] {
    const saved = new Map<BioKind, BioSection>();

    for (const row of rows ?? []) {
        if (!isKind(row.kind)) continue;

        saved.set(row.kind, {
            kind: row.kind,
            position: row.position ?? 0,
            enabled: row.enabled ?? true,
        });
    }

    if (saved.size === 0) {
        return DEFAULT_ORDER.map((kind, index) => ({ kind, position: index, enabled: true }));
    }

    const highest = Math.max(...[...saved.values()].map((section) => section.position), -1);
    let next = highest + 1;

    const all = DEFAULT_ORDER.map(
        (kind) => saved.get(kind) ?? { kind, position: next++, enabled: true },
    );

    return all.sort((a, b) => a.position - b.position || DEFAULT_ORDER.indexOf(a.kind) - DEFAULT_ORDER.indexOf(b.kind));
}

// A live offer goes at the top and stays there. It is the thing a
// person came to the page for, and the editor says so on its row
// ("always shown first when you have one"), so the words and the
// behaviour have to agree.
//
// Only when there is one. With nothing on, "offers" is an ordinary
// row that can sit wherever the place wants it, because there is
// nothing for it to be first with.
export function offersPinned(sections: BioSection[], hasLiveOffer: boolean): BioSection[] {
    if (!hasLiveOffer) return renumbered(sections);

    const offers = sections.find((section) => section.kind === "offers");

    if (!offers) return renumbered(sections);

    return renumbered([offers, ...sections.filter((section) => section.kind !== "offers")]);
}

// Whether a row can be dragged at all. The pinned offer cannot, and
// nothing else can be dragged above it.
export function canMove(
    sections: BioSection[],
    kind: BioKind,
    direction: -1 | 1,
    hasLiveOffer: boolean,
): boolean {
    const from = sections.findIndex((section) => section.kind === kind);
    const to = from + direction;

    if (from === -1 || to < 0 || to >= sections.length) return false;
    if (!hasLiveOffer) return true;

    // The offer itself is held at the top, and the row below it
    // cannot climb over it.
    if (kind === "offers") return false;

    return sections[to].kind !== "offers";
}

// Moving one row. Returns the whole list renumbered from zero, because
// a saved position with gaps in it is a position that drifts.
export function moved(
    sections: BioSection[],
    kind: BioKind,
    direction: -1 | 1,
    hasLiveOffer = false,
): BioSection[] {
    const order = [...sections];

    if (!canMove(order, kind, direction, hasLiveOffer)) return renumbered(order);

    const from = order.findIndex((section) => section.kind === kind);
    const to = from + direction;

    [order[from], order[to]] = [order[to], order[from]];

    return renumbered(order);
}

// Dropping one row onto another, which is what the grip on each row
// has always implied -- the copy says "use the arrows or drag" and
// canMove above says "whether a row can be dragged at all", but only
// the arrows were ever wired up.
//
// Dragging down lands below the row you dropped on, dragging up lands
// above it, which is what a list does everywhere else. The pinned
// offer is the one rule: it does not move, and nothing is placed above
// it.
export function droppedOn(
    sections: BioSection[],
    kind: BioKind,
    onto: BioKind,
    hasLiveOffer = false,
): BioSection[] {
    const order = [...sections];
    const from = order.findIndex((section) => section.kind === kind);
    const target = order.findIndex((section) => section.kind === onto);

    if (from === -1 || target === -1 || from === target) return renumbered(order);

    // The offer is held at the top: it is not dragged, and nothing is
    // dropped onto it, because either would put a row above it.
    if (hasLiveOffer && (kind === "offers" || onto === "offers")) return renumbered(order);

    const [row] = order.splice(from, 1);
    const landing = order.findIndex((section) => section.kind === onto);

    order.splice(from < target ? landing + 1 : landing, 0, row);

    return renumbered(order);
}

export function renumbered(sections: BioSection[]): BioSection[] {
    return sections.map((section, index) => ({ ...section, position: index }));
}

// A url somebody typed. http(s) only: a bio page that can carry a
// javascript: or data: url is a bio page that can carry anything.
export function tidyUrl(value: string): string | null {
    const trimmed = value.trim();
    if (!trimmed) return null;

    const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

    try {
        const url = new URL(withScheme);
        if (url.protocol !== "http:" && url.protocol !== "https:") return null;
        if (!url.hostname.includes(".")) return null;

        return url.toString();
    } catch {
        return null;
    }
}

// A notice stops being true on its date rather than being deleted: the
// business writes "Closed Sunday 24th" once and does not have to
// remember to take it down.
export function noticeShowing(
    notice: string | null | undefined,
    until: string | null | undefined,
    today = new Date(),
): string | null {
    const words = notice?.trim();
    if (!words) return null;

    if (until) {
        // Compared as dates, not instants: a notice for the 24th is up
        // all through the 24th wherever the reader is.
        const ends = new Date(`${until}T23:59:59Z`);
        if (Number.isNaN(ends.getTime()) || ends.getTime() < today.getTime()) return null;
    }

    return words;
}

export function waUrl(number: string): string | null {
    const digits = number.replace(/[^0-9]/g, "");
    if (digits.length < 8) return null;

    // 07… is how a UK number is written and not how it is dialled from
    // abroad, which is what a wa.me link is.
    const international = digits.startsWith("0") ? `44${digits.slice(1)}` : digits;

    return `https://wa.me/${international}`;
}

// Their colour on their page.
//
// The same six the stamp card offers, so a business that has chosen
// a colour once is not asked to choose a different one for the page it
// sits on. Promotello coral is the default and the seventh option
// rather than an absence -- a business that picks it has decided, and
// one that never opens this gets it anyway.
//
// Stored as a hex on businesses.bio_accent, null meaning coral, so
// nothing has to be migrated when the palette changes.
// Lime, and still called BIO_DEFAULT_ACCENT nowhere: the name went with the
// colour. Null in the database means this, so a business that never
// chose gets the house accent.
export const BIO_DEFAULT_ACCENT = CARD_PALETTE.lime;

export function bioAccent(value: string | null | undefined): string {
    const hex = value?.trim();
    return hex && /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : BIO_DEFAULT_ACCENT;
}

// Readable text on top of an accent.
//
// Proper sRGB luminance and a real contrast ratio, not an average of
// the channels. The quick version got coral wrong: #FF6B4A is bright
// in the green channel but dark to the eye, so a simple average put it
// over the line and chose white, which lands at 2.5:1 and fails. Ink
// on that same coral is 6.6:1.
//
// DESIGN.md says ink on all eight accents, and this is the arithmetic
// that agrees rather than a rule typed in beside it.
const INK = "#151412";
const PAPER = "#FFFFFF";

function luminance(hex: string): number {
    const value = hex.replace("#", "");
    const channels = [0, 2, 4].map((at) => {
        const srgb = parseInt(value.slice(at, at + 2), 16) / 255;
        return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
    });

    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a: string, b: string): number {
    const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (light + 0.05) / (dark + 0.05);
}

export function inkOn(hex: string): string {
    return contrast(INK, hex) >= contrast(PAPER, hex) ? INK : PAPER;
}

// The eight bright ones (docs/restyle/DESIGN.md). Ink text reads on
// every one of them, which is why they are all this light: the six
// before these were dark enough to need white, and white on lime is
// the thing the new look cannot do.
// The same eight the card offers, in the same order: a place picks
// one colour and it is the colour on its page, on its offers and on
// its stamp card (lib/card-design.ts).
export const BIO_ACCENTS: { label: string; hex: string }[] = CARD_COLOUR_NAMES.map((name) => ({
    label: name.charAt(0).toUpperCase() + name.slice(1),
    hex: CARD_PALETTE[name],
}));
