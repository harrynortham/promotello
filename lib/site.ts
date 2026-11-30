import { DIRECTORY_ENABLED } from "@/lib/features";

export const siteName = "Promotello";

// Canonical origin for metadata, the sitemap and structured data.
export const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.promotello.com"
).replace(/\/$/, "");

// What the site says it is, in search results and link previews.
//
// Two answers, because there are two sites: while the directory is
// hidden there is nothing for a customer to browse, and promising
// them offers near them is promising a page that redirects home.
export const siteDescription = DIRECTORY_ENABLED
    ? "Discover discounts and offers from local shops, cafés and businesses near you."
    : "One page for your place, a QR poster for your window and a stamp card your regulars keep in their phone. Free to start.";

export const siteTagline = DIRECTORY_ENABLED
    ? "Local offers from businesses near you"
    : "Get the street through your door";

export function absoluteUrl(path: string) {
    return `${siteUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

// Plain-text summary for meta descriptions, cut on a word boundary.
export function truncate(text: string, maxLength = 155) {
    const clean = text.replace(/\s+/g, " ").trim();

    if (clean.length <= maxLength) {
        return clean;
    }

    const cut = clean.slice(0, maxLength - 1);
    return `${cut.slice(0, cut.lastIndexOf(" ")) || cut}…`;
}

// Serialise JSON-LD safely for a <script> tag.
export function jsonLd(data: unknown) {
    return JSON.stringify(data).replace(/</g, "\\u003c");
}

// Where Promotello is, elsewhere. Used by the footers and named in the
// Organization structured data, which is how a search engine ties the
// site and the accounts together as one thing.
export const socialProfiles = [
    { label: "Instagram", network: "instagram", url: "https://www.instagram.com/promotello/" },
    { label: "Facebook", network: "facebook", url: "https://www.facebook.com/promotello/" },
    { label: "X", network: "x", url: "https://x.com/promotello" },
    { label: "YouTube", network: "youtube", url: "https://www.youtube.com/@promotello" },
    { label: "LinkedIn", network: "linkedin", url: "https://www.linkedin.com/company/promotello/" },
    { label: "TikTok", network: "tiktok", url: "https://www.tiktok.com/@promotello" },
];
