// How a stamp card looks. The names are stored on stamp_card_programs, so
// the palette lives here rather than in the database and a card can be
// restyled without a migration.

// The same eight the shop page offers, so a business picks one colour
// and it is the colour everywhere (docs/restyle/DESIGN.md).
//
// The stamp is ink on every one of them. It used to be a second,
// contrasting colour because the headers were dark; these are all
// light enough to take ink, and mockup 133 draws a collected stamp in
// the card's own colour with the icon in ink -- all eight of them,
// checked one by one. They were ink circles, which drew the same black
// card whichever colour a business picked.
import { BRAND_INK } from "@/lib/brand";

export const CARD_COLOURS = {
    lime: { label: "Lime", header: "#C8F53C", stamp: "#C8F53C" },
    coral: { label: "Coral", header: "#FF6B4A", stamp: "#FF6B4A" },
    sunshine: { label: "Sunshine", header: "#FFD23F", stamp: "#FFD23F" },
    mint: { label: "Mint", header: "#7CE0D3", stamp: "#7CE0D3" },
    bubblegum: { label: "Bubblegum", header: "#FF8FC7", stamp: "#FF8FC7" },
    sky: { label: "Sky", header: "#6CB8FF", stamp: "#6CB8FF" },
    lilac: { label: "Lilac", header: "#B79CFF", stamp: "#B79CFF" },
    tangerine: { label: "Tangerine", header: "#FF9A3D", stamp: "#FF9A3D" },
} as const;

export type CardColour = keyof typeof CARD_COLOURS;

// A stamp that looks like what the shop sells beats a tick, so the
// list leans towards the trades on a high street rather than shapes.
export const STAMP_ICONS = ["check", "star", "heart", "coffee", "gift", "scissors", "bag"] as const;

export type StampIcon = (typeof STAMP_ICONS)[number];

export const STAMP_ICON_LABELS: Record<StampIcon, string> = {
    check: "Tick",
    star: "Star",
    heart: "Heart",
    coffee: "Coffee",
    gift: "Gift",
    scissors: "Scissors",
    bag: "Bag",
};

// The code on a card nobody holds yet: the previews a business sees
// while setting one up, and the card on its dashboard. One constant, so
// the two are the same card rather than two cards that nearly match.
export const SAMPLE_CARD_CODE = "4F8A2C91D0";

export const DEFAULT_CARD_COLOUR: CardColour = "lime";
export const DEFAULT_STAMP_ICON: StampIcon = "check";

// A business's own two colours, instead of one of the six.
export const CUSTOM_COLOUR = "custom";

// What the picker produces: #rrggbb, either case.
export function isHexColour(value: string | null | undefined): value is string {
    return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
}

// Perceived lightness, 0 (black) to 1 (white), sRGB-weighted. Used to
// decide what can be read on top of a colour rather than to describe it.
export function lightnessOf(hex: string) {
    const [r, g, b] = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255);
    const channel = (value: number) =>
        value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;

    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

// White on a brand colour is a safe bet until somebody's brand is
// yellow. The threshold is where white and our navy swap over for
// contrast against the same background.
// How far apart two colours are to read, the WCAG way: 4.5 is the line
// for ordinary text.
export function contrastRatio(a: string, b: string) {
    const [lighter, darker] = [lightnessOf(a), lightnessOf(b)].sort((x, y) => y - x);

    return (lighter + 0.05) / (darker + 0.05);
}

// A colour laid over white at some fraction of itself, as a hex of its
// own: what a 10% tint actually looks like, rather than a guess.
export function tint(hex: string, strength: number) {
    return toHex(channelsOf(hex).map((value) => value * strength + 255 * (1 - strength)));
}

// The business's accent, dark enough to be read as words.
//
// Several of the palettes — the gold, the teal — are chosen to look
// good as a filled stamp, where they carry white. As text on the
// card's near-white body the same colour is barely there, and a
// business picking its own can be far worse. So it is taken down in
// steps until it can be read on the background it sits on, which
// leaves a dark gold looking like the gold rather than like ink.
export function readableAccent(hex: string, background = "#FFFFFF") {
    let colour = hex;

    for (let step = 0; step < 16 && contrastRatio(colour, background) < 4.5; step += 1) {
        colour = toHex(channelsOf(colour).map((value) => value * 0.86));
    }

    return colour;
}

function channelsOf(hex: string) {
    return [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
}

function toHex(channels: number[]) {
    return `#${channels
        .map((value) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, "0"))
        .join("")}`;
}

// Whichever of the two reads on it.
//
// This used to start from white and fall back to dark only when white
// stopped being a mark at all, because every colour in the palette was
// a dark band. The eight are all light, so starting from white gets
// every one of them wrong; asking which has more contrast gets both
// the old dark customs and the new bright palette right.
export function readableInk(hex: string) {
    return contrastRatio(BRAND_INK, hex) >= contrastRatio("#FFFFFF", hex) ? BRAND_INK : "#FFFFFF";
}

// What the picker can have chosen, and the pair behind "custom".
export type CardChoice = CardColour | typeof CUSTOM_COLOUR;
export type CustomColours = { header: string; accent: string };

// A starting pair for somebody who has never opened the picker: the
// palette they were already looking at.
export function startingCustomColours(colour: string | null | undefined): CustomColours {
    const named = cardColour(colour);

    // The picker wants two colours that differ: a band and something
    // to stamp on it. It used to borrow named.stamp, which was ink for
    // all eight; now a named card stamps in its own colour (mockup
    // 133), so borrowing it would open the picker on one colour twice.
    return { header: named.header, accent: BRAND_INK };
}

export type CardTheme = {
    // The band across the top of the card.
    header: string;
    // The stamps, and the ring around the ones still to earn.
    stamp: string;
    // What can be read on the band.
    ink: string;
};

// The palette a card is drawn in: one of the six, or the business's
// own. A custom colour missing half its pair falls back to the name,
// which is what the database allows anyway.
export function cardTheme({
    colour,
    header,
    accent,
}: {
    colour?: string | null;
    header?: string | null;
    accent?: string | null;
}): CardTheme {
    if (colour === CUSTOM_COLOUR && isHexColour(header) && isHexColour(accent)) {
        return { header, stamp: accent, ink: readableInk(header) };
    }

    const named = cardColour(colour);

    // Asked, not assumed: the palette used to be six dark bands and is
    // now eight light ones.
    return { header: named.header, stamp: named.stamp, ink: readableInk(named.header) };
}

// Anything stored before a colour or icon was chosen, or a value that has
// since been retired, falls back to the original look.
export function cardColour(value: string | null | undefined) {
    return CARD_COLOURS[(value ?? "") as CardColour] ?? CARD_COLOURS[DEFAULT_CARD_COLOUR];
}

// Rewards are written as a business would title them ("A free coffee"), so
// they need lowercasing to sit mid-sentence.
// The same words as a heading, which is where mockups 132 and 133 put
// them. Rewards were written to sit after "8 stamps for", so a good
// many are saved lowercase ("a free coffee") and read wrong at 30px.
export function rewardHeading(reward: string) {
    const trimmed = reward.trim();

    return trimmed ? trimmed.charAt(0).toUpperCase() + trimmed.slice(1) : "Your reward";
}

export function rewardWording(reward: string) {
    const trimmed = reward.trim();
    return trimmed ? trimmed.charAt(0).toLowerCase() + trimmed.slice(1) : "your reward";
}

export function stampIcon(value: string | null | undefined): StampIcon {
    return STAMP_ICONS.includes((value ?? "") as StampIcon)
        ? (value as StampIcon)
        : DEFAULT_STAMP_ICON;
}

// What the picker should show as chosen: one of the six, or the
// business's own. cardColourName() can't answer this — it has to return
// one of the six — so a card saved as "custom" would come back navy.
export function cardColourChoice(
    value: string | null | undefined,
    placeColour?: string | null,
): CardColour | typeof CUSTOM_COLOUR {
    if (value === CUSTOM_COLOUR) return CUSTOM_COLOUR;

    // A card that has not picked a colour starts as the place's,
    // which is what mockup 97 says on the screen. The place keeps a
    // hex and the card keeps a name, so a hex that is one of the
    // eight is that one, and anything else is the card's own colour.
    if (!value && placeColour) {
        const named = startsAsPlaceColour(placeColour);
        if (named) return named;
    }

    return cardColourName(value);
}

/** The palette name for a place's hex, where there is one. */
export function startsAsPlaceColour(hex: string | null | undefined): CardColour | null {
    if (!hex) return null;

    const wanted = hex.trim().toLowerCase();
    const found = (Object.keys(CARD_COLOURS) as CardColour[]).find(
        (name) => CARD_COLOURS[name].header.toLowerCase() === wanted,
    );

    return found ?? null;
}

// The stored name, or the default when it is missing or retired.
export function cardColourName(value: string | null | undefined): CardColour {
    return (value ?? "") in CARD_COLOURS
        ? (value as CardColour)
        : DEFAULT_CARD_COLOUR;
}
