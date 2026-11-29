import { BRAND_ACCENT, BRAND_INK, BRAND_PAPER } from "@/lib/brand";
import QRCode from "qrcode";

// The short link printed on a poster. Scans go through /q/<code> so they
// can be counted before redirecting.
export function qrLink(origin: string, code: string) {
    return `${origin.replace(/\/$/, "")}/q/${code}`;
}

// The "p." badge, drawn the same way as
// public/brand/restyle/svg/promotello-icon-dark.svg: an ink rounded
// square, the p in paper, and the lime dot after it. Written out rather
// than read from the file because this runs in places with no file
// system to read from -- an image route, a satori render -- and the
// colours come from lib/brand.ts so they cannot drift from the page
// styles (tests/unit/brand-colours.test.ts).
const ICON_BOX = 512;
const ICON_RADIUS = 133.12;
const P_PATH =
    "M102.8 384V230.26V133.04H150.32L151.04 187.05L157.52 187.77Q160.77 167.61 169.05 154.28Q177.33 140.96 190.47 134.48Q203.61 128 220.53 128Q245.74 128 263.92 140.24Q282.1 152.48 291.83 175.17Q301.55 197.85 301.55 229.54Q301.55 257.62 293.09 279.94Q284.62 302.27 267.52 315.23Q250.42 328.19 224.14 328.19Q206.49 328.19 194.25 321.89Q182.01 315.59 173.55 303.35Q165.09 291.11 159.32 272.74H152.48Q154.64 282.46 156.44 292.55Q158.24 302.63 159.5 311.99Q160.77 321.35 160.77 329.99V384ZM202.89 282.46Q214.77 282.46 223.23 275.98Q231.7 269.5 236.38 257.62Q241.06 245.74 241.06 229.9Q241.06 212.97 236.2 200.91Q231.34 188.85 222.33 182.19Q213.33 175.53 201.45 175.53Q190.29 175.53 182.55 180.39Q174.81 185.25 169.95 192.99Q165.09 200.73 162.93 209.37Q160.77 218.01 160.77 225.58V233.5Q160.77 240.34 162.57 247.18Q164.37 254.02 167.97 260.32Q171.57 266.62 176.61 271.66Q181.65 276.7 188.31 279.58Q194.97 282.46 202.89 282.46Z";
const DOT = { cx: 367.8, cy: 281.74, r: 41.41 };

// How much of the code the badge takes. The tile is unchanged from the
// symbol it replaces, because that share is what has been scanning on
// printed posters -- docs/restyle/mockups/105 draws it a shade smaller
// at 23.2%, and its own rules say never bigger, so this is the ceiling
// rather than a number to nudge up.
const TILE_SHARE = 0.26;

// The icon's share of the tile, from the mockup: a thin white ring, not
// the wide one the old symbol sat in.
const ICON_SHARE = 0.8;

// Puts the badge in the middle of a QR code, on a white tile so the
// covered modules do not confuse a scanner. Safe because every code is
// generated at error correction H, which recovers up to 30%; the tile is
// about 7% of the code's area.
//
// The code itself is drawn with crispEdges so the modules stay square.
// The badge is not: a rounded corner and a circle need
// geometricPrecision or they come out notched.
export function brandQrSvg(svg: string) {
    const viewBox = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);

    if (!viewBox) return svg;

    const size = Number(viewBox[1]);
    const tile = size * TILE_SHARE;
    const tileAt = (size - tile) / 2;
    const icon = tile * ICON_SHARE;
    const iconAt = (size - icon) / 2;

    const badge =
        `<g shape-rendering="geometricPrecision">` +
        `<rect x="${tileAt}" y="${tileAt}" width="${tile}" height="${tile}" rx="${tile * 0.22}" fill="#FFFFFF"/>` +
        `<svg x="${iconAt}" y="${iconAt}" width="${icon}" height="${icon}" viewBox="0 0 ${ICON_BOX} ${ICON_BOX}">` +
        `<rect width="${ICON_BOX}" height="${ICON_BOX}" rx="${ICON_RADIUS}" fill="${BRAND_INK}"/>` +
        `<path fill="${BRAND_PAPER}" d="${P_PATH}"/>` +
        `<circle cx="${DOT.cx}" cy="${DOT.cy}" r="${DOT.r}" fill="${BRAND_ACCENT}"/>` +
        `</svg></g>`;

    return svg.replace("</svg>", `${badge}</svg>`);
}

// QR code as an SVG string, with the brand badge in the middle. High error
// correction keeps it scannable if the poster gets scuffed or partly covered.
//
// The margin is in modules (the little squares). One is enough on our own
// poster, where the code sits on white with room around it. A code someone
// downloads is going somewhere we can't see — a menu, a sticker, a leaflet
// — so it carries the four the spec asks for.
export async function qrSvg(url: string, color = BRAND_INK, margin = 1) {
    const svg = await QRCode.toString(url, {
        type: "svg",
        errorCorrectionLevel: "H",
        margin,
        color: { dark: color, light: "#FFFFFF" },
    });

    return brandQrSvg(svg);
}

export function deviceFromUserAgent(userAgent: string | null) {
    const ua = (userAgent ?? "").toLowerCase();

    if (/ipad|tablet|kindle|silk|(android(?!.*mobile))/.test(ua)) return "tablet";
    if (/mobi|iphone|ipod|android/.test(ua)) return "mobile";
    if (/windows|macintosh|linux|cros/.test(ua)) return "desktop";

    return "other";
}
