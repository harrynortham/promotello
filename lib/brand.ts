// The three brand colours, for the places a class name cannot reach:
// emails, generated images, QR codes and SVG drawn in code.
//
// Pages do not use these. They use the Tailwind names from app/globals.css
// (bg-brand-ink, text-brand-accent-text, border-brand-paper), which read the
// --promotello-* variables there. tests/unit/brand-colours.test.ts fails
// if the two ever disagree.
//
// Named for what each is for rather than what it looks like, so the
// palette can change without every name becoming a lie.

export const BRAND_INK = "#151412";
export const BRAND_ACCENT = "#C8F53C";
export const BRAND_PAPER = "#F4F0E6";

// The greys between ink and paper, for the same places. They are warm
// -- mixed towards the paper rather than towards blue -- because the
// old set was tinted to the navy the brand no longer uses, and a cool
// grey next to #F4F0E6 reads as a mistake rather than as a shade.
//
// Named by what they are for. BRAND_MUTED is body text that is not
// the main line; BRAND_FAINT is small print; BRAND_LINE is a border.
export const BRAND_MUTED = "#4A463E";
export const BRAND_FAINT = "#7D776C";
export const BRAND_LINE = "#3A3731";

// On ink, where the same roles need to be lighter rather than darker.
export const BRAND_MUTED_ON_INK = "#D9D4C8";
export const BRAND_FAINT_ON_INK = "#A8A39A";

// Cards on ink, and the two lines that only the emails need: the
// border round a tile on paper, and the small print under the card.
// docs/restyle/DESIGN.md lists #5C574E among the muted-on-light pair;
// BRAND_FAINT is lighter than the email mockups want for 12px text.
export const BRAND_PANEL = "#24221F";
export const BRAND_TILE_LINE = "#D8D2C4";
export const BRAND_SMALL_PRINT = "#5C574E";

// The wordmark, as a file rather than as type. Every header, footer
// and signed-out page draws one of these two: paper letters with the
// lime dot on ink, and all ink on cream.
//
// The dot is lime only on ink. Lime on cream is 1.26:1 -- the same
// reading that keeps the accent a fill rather than text on a light
// background -- and it came out as a faint ring beside solid black
// letters. The mockups draw it this way too: 103 wordmarks on ink
// with a lime dot, and the two on a light surface entirely in ink.
//
// Named here so there is one answer to "which file is the logo". The
// headers drew it as type with a span for the dot, which is the only
// place on the site where the logo was not the logo -- it tracked the
// font rather than the mark, so a change to either left the two
// saying different things.
export const WORDMARK_ON_INK = "/brand/restyle/svg/promotello-wordmark-dark.svg";
export const WORDMARK_ON_CREAM = "/brand/restyle/svg/promotello-wordmark-ink.svg";

// The drawing is 1112.6 by 217.8, so a width gives the height.
export const WORDMARK_RATIO = 1112.6 / 217.8;
