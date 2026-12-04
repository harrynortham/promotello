import { absoluteUrl } from "@/lib/site";
import { socialsOf, type SocialKey } from "@/lib/social-links";

// What a business looks like to a search engine.
//
// Written once here rather than on the page, because the page it lives
// on is moving: /businesses/<slug> is retiring in favour of /@handle,
// and structured data that exists in two copies is structured data
// that stops agreeing with itself.

const DAY_NAMES = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
] as const;

// schema.org wants 24-hour "09:00", which is what the column holds
// with seconds on the end.
function asTime(value: string | null) {
    if (!value) return "";

    const [hours, minutes] = value.split(":");

    return `${hours}:${minutes}`;
}

export type SchemaBusiness = Partial<Record<`${SocialKey}_url`, string | null>> & {
    name: string;
    description?: string | null;
    logo_url?: string | null;
    contact_email?: string | null;
    website_url?: string | null;
};

export type SchemaLocation = {
    address_line_1?: string | null;
    city?: string | null;
    region?: string | null;
    postal_code?: string | null;
    country_code?: string | null;
    town_as_given?: string | null;
    street_private?: boolean | null;
} | null;

export type SchemaHours = {
    day_of_week: number;
    is_closed: boolean;
    opens_at: string | null;
    closes_at: string | null;
}[];

export type SchemaOffer = {
    title: string;
    description?: string | null;
    expires_at?: string | null;
    path: string;
};

export function businessJsonLd({
    business,
    location,
    hours,
    offers,
    pageUrl,
}: {
    business: SchemaBusiness;
    location: SchemaLocation;
    hours: SchemaHours;
    offers: SchemaOffer[];
    pageUrl: string;
}) {
    // "The same thing, over there", which is what a website and a set
    // of social profiles are. Google uses it to tie a listing to the
    // accounts it already knows about.
    const sameAs = [
        ...(business.website_url ? [business.website_url] : []),
        ...socialsOf(business).map((entry) => entry.url),
    ];

    return {
        "@context": "https://schema.org",
        "@type": "LocalBusiness",
        "@id": `${pageUrl}#business`,
        name: business.name,
        description: business.description ?? undefined,
        url: pageUrl,
        image: business.logo_url ?? undefined,
        logo: business.logo_url ?? undefined,
        email: business.contact_email ?? undefined,
        sameAs: sameAs.length ? sameAs : undefined,
        address: location
            ? {
                "@type": "PostalAddress",
                // A private street is private here too. Structured data
                // is the copy of a page that gets read most widely, so
                // leaving the street in it would publish exactly what
                // the business asked us not to (20270508090000).
                streetAddress: location.street_private ? undefined : (location.address_line_1 ?? undefined),
                // Their own word for their town, as the page says it.
                addressLocality: location.town_as_given?.trim() || location.city || undefined,
                addressRegion: location.region ?? undefined,
                postalCode: location.postal_code ?? undefined,
                addressCountry: location.country_code,
            }
            : undefined,
        openingHoursSpecification: hours
            .filter((day) => !day.is_closed && day.opens_at && day.closes_at)
            .map((day) => ({
                "@type": "OpeningHoursSpecification",
                dayOfWeek: `https://schema.org/${DAY_NAMES[day.day_of_week]}`,
                opens: asTime(day.opens_at),
                closes: asTime(day.closes_at),
            })),
        makesOffer: offers.map((offer) => ({
            "@type": "Offer",
            name: offer.title,
            description: offer.description,
            url: absoluteUrl(offer.path),
            validThrough: offer.expires_at,
        })),
    };
}

// Businesses › Bristol › Harbour Grind, as search results show it.
export function breadcrumbJsonLd({
    businessName,
    pageUrl,
    city,
}: {
    businessName: string;
    pageUrl: string;
    city: { name: string; slug: string } | null;
}) {
    return {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
            { name: "Businesses", item: absoluteUrl("/businesses") },
            ...(city ? [{ name: city.name, item: absoluteUrl(`/businesses/${city.slug}`) }] : []),
            { name: businessName, item: pageUrl },
        ].map((crumb, index) => ({ "@type": "ListItem", position: index + 1, ...crumb })),
    };
}
