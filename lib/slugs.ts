import { createPublicClient } from "@/utils/supabase/public";

// Business and offer addresses end with a short unique id:
//   /businesses/harbour-grind-clifton-bristol-k3x9q2
//   /offers/harbour-grind-20-off-flat-whites-a7d2kq
// The database sets slugs from the name (and, for businesses, the area and
// city). Old addresses, including /businesses/<uuid>, redirect permanently.

// A business has one page, at its handle.
export function handlePath(handle: string) {
    return `/@${handle}`;
}

// The path to a business.
//
// /@handle is the address now; /businesses/<slug> redirects to it
// permanently. Both forms are accepted here so this can move caller by
// caller rather than in one edit across every query that loads a
// business: pass the handle and you get the new address, pass only a
// slug and you get the old one, which still arrives in the right place
// by way of the redirect.
//
// The fallback is a bridge, not a design. A caller still using it
// costs its visitor a redirect.
export function businessPath(business: { slug: string; handle?: string | null }) {
    return business.handle ? handlePath(business.handle) : `/businesses/${business.slug}`;
}

export function offerPath(offer: { slug: string }) {
    return `/offers/${offer.slug}`;
}

// The current path for an outdated /businesses/<segment> or
// /offers/<segment> address, or null if it's current or unknown.
export async function canonicalPath(kind: "business" | "offer", segment: string): Promise<string | null> {
    const { data } = await createPublicClient().rpc("canonical_path", { kind, segment });
    return typeof data === "string" ? data : null;
}

// For the proxy: /businesses/<segment> and /offers/<segment> only.
export async function movedAddress(pathname: string): Promise<string | null> {
    const [, section, segment, extra] = pathname.split("/");

    if (!segment || extra !== undefined) return null;
    if (section === "businesses") return canonicalPath("business", segment);
    if (section === "offers") return canonicalPath("offer", segment);

    return null;
}

// Whether a /businesses/<segment> or /offers/<segment> address is a
// city listing rather than a single business or offer.
//
// A plain query, not getLiveCity(): that one is wrapped in "use cache"
// and cacheLife, which cannot run in the proxy. This is the same shape
// as canonicalPath() above, which has always been called from there.
export async function isLiveCitySegment(segment: string): Promise<boolean> {
    const { data } = await createPublicClient()
        .from("cities")
        .select("slug")
        .eq("slug", segment)
        .eq("is_live", true)
        .maybeSingle();

    return Boolean(data);
}
