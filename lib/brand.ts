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
