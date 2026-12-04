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
    if (section !== "businesses" && section !== "offers") return null;

    // A renamed or merged city first: /offers/bath-and-north-east-somerset
    // is nobody's offer, and canonicalPath() would say so rather than
    // sending them to /offers/bath.
    const city = await cityMovedFrom(segment);

    if (city) return `/${section}/${city}`;

    return canonicalPath(section === "businesses" ? "business" : "offer", segment);
}

// A city's current slug, when the one in the address is an old one.
//
// Renaming is what the cities page is most used for -- the council's name
// is rarely what people say -- and a city's address is on posters, in
// shared links and in search results. So an old slug keeps working: it is
// kept in slug_history, and this is what turns it back into the city.
//
// Null when the slug is current, or is no city at all.
export async function cityMovedFrom(slug: string): Promise<string | null> {
    const { data } = await createPublicClient()
        .from("cities")
        .select("slug")
        .contains("slug_history", [slug])
        .maybeSingle();

    return data?.slug ?? null;
}

// The city routes, and where the city's slug sits in each. /offers and
// /businesses are handled by movedAddress() above, because the same
// address can be a single offer or shop.
const cityRoutes: { prefix: string; at: number }[] = [
    { prefix: "/explore/", at: 2 },
    { prefix: "/categories/", at: 3 },
];

// A city route whose city has been renamed or merged away, and the
// address it is now at. Keeps the rest of the path and the area in it.
export async function movedCityAddress(pathname: string): Promise<string | null> {
    const parts = pathname.split("/");

    for (const route of cityRoutes) {
        if (!pathname.startsWith(route.prefix)) continue;

        const slug = parts[route.at];

        if (!slug) continue;

        const now = await cityMovedFrom(slug);

        if (!now) return null;

        parts[route.at] = now;
        return parts.join("/");
    }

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
        .from("shown_cities")
        .select("slug")
        .eq("slug", segment)
        .maybeSingle();

    return Boolean(data);
}
