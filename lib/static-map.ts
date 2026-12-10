import { createHmac } from "node:crypto";

// The little map on a place's page (mockup 213): a picture of where
// they are, from Google Static Maps.
//
// Built here and passed down as a prop, never read in the browser.
// The block that draws it is a client component, and a key in a
// client component is a key in the bundle.
//
// The key still travels in the image's address -- that is how Static
// Maps works, and no amount of arranging hides it. Two things keep it
// ours: the key is restricted to our own referrers in Google Cloud,
// and, when a signing secret is set, every address is signed, so one
// lifted out of the page source cannot be pointed at anything else.

const SIZE = { width: 640, height: 169 } as const;

// 492 by 130 is the tile at full width (213); this is that shape at
// the largest size the free size allows, and scale 2 draws it sharp.
export function staticMapUrl({
    latitude,
    longitude,
}: {
    latitude: number | null | undefined;
    longitude: number | null | undefined;
}) {
    const key = process.env.GOOGLE_MAPS_STATIC_KEY;

    if (!key || latitude == null || longitude == null) return null;

    const at = `${latitude},${longitude}`;
    const path = `/maps/api/staticmap?${new URLSearchParams({
        center: at,
        zoom: "15",
        size: `${SIZE.width}x${SIZE.height}`,
        scale: "2",
        maptype: "roadmap",
        // The place, in ink, the way the mockup marks it.
        markers: `color:0x151412|${at}`,
        // Streets and names stay: somebody reads this to work out
        // which corner it is. What goes is the clutter -- every other
        // shop's pin competing with the one pin that matters.
        style: "feature:poi|element:labels|visibility:off",
        key,
    })}`;

    const secret = process.env.GOOGLE_MAPS_SIGNING_SECRET;

    if (!secret) return `https://maps.googleapis.com${path}`;

    // Google's URL signing: HMAC-SHA1 of the path and query with the
    // secret, both in the url-safe alphabet.
    const signature = createHmac("sha1", Buffer.from(secret.replace(/-/g, "+").replace(/_/g, "/"), "base64"))
        .update(path)
        .digest("base64")
        .replace(/\+/g, "-")
        .replace(/\//g, "_");

    return `https://maps.googleapis.com${path}&signature=${signature}`;
}
