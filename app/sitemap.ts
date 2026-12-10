import { businessPath } from "@/lib/slugs";
import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";
import { connection } from "next/server";

import { blogCategories } from "@/keystatic.config";
import { getPosts } from "@/lib/blog";
import { areaPath, getLiveCities } from "@/lib/cities";
import { filterBusinesses, filterOffers, getCategories, getLiveOffers, getPublicBusinesses } from "@/lib/listings";
import { DIRECTORY_ENABLED, EVENTS_ENABLED } from "@/lib/features";

import { absoluteUrl } from "@/lib/site";
import { createPublicClient } from "@/utils/supabase/public";
import { worthIndexing } from "@/lib/indexing";

const staticPaths = [
    "/",
    // The directory's own addresses go in only when it is shown
    // (lib/features.ts). While it is hidden they redirect home, and a
    // sitemap that lists redirects is a sitemap asking to be ignored.
    ...(DIRECTORY_ENABLED
        ? [
              "/offers",
              "/businesses",
              "/explore",
              "/categories",
              // The six the directory lists. They were outside the
              // check, so while it is hidden the sitemap offered
              // Google six more redirects -- the thing the comment
              // above says a sitemap must not do.
              "/categories/food-drink",
              "/categories/things-to-do",
              "/categories/shopping",
              "/categories/health-beauty",
              "/categories/services",
              "/categories/travel-stays",
          ]
        : []),
    ...(EVENTS_ENABLED ? ["/events"] : []),
    // The marketing pages, at the top level since they moved out from
    // under /business (lib/marketing-moves.ts). /business itself is a
    // redirect now, and a sitemap that lists redirects is a sitemap
    // asking to be ignored -- which is also why about, help and
    // contact appear once here rather than twice.
    // The customer's own page, which the logo in the customer header
    // goes to. Signed in it says the same things with a different
    // button, and a crawler is never signed in.
    "/me",
    "/me/how-it-works",
    "/how-it-works",
    "/features",
    "/pricing",
    "/demo",
    "/faq",
    "/getting-started",
    "/about",
    "/contact",
    "/help",
    "/me/help",
    "/me/contact",
    "/legal/terms",
    "/legal/privacy",
    "/legal/cookies",
    "/legal/refunds",
    "/legal/restricted-businesses",
];

// Each live city also has its own version of the listing pages.
const categorySlugs = ["food-drink", "things-to-do", "shopping", "health-beauty", "services", "travel-stays"];

function cityPaths(slug: string) {
    if (!DIRECTORY_ENABLED) return [];

    return [
        `/offers/${slug}`,
        `/businesses/${slug}`,
        `/explore/${slug}`,
        ...categorySlugs.map((category) => `/categories/${category}/${slug}`),
    ];
}

// Cached for an hour once generated, but only ever generated at request
// time, so building the app never needs a database connection.
async function getPublicListings() {
    "use cache";
    cacheLife("hours");

    const supabase = createPublicClient();

    // RLS limits both queries to what an anonymous visitor can see:
    // approved businesses, the pages we published before they were
    // claimed (20270307090000), and approved, unexpired, unpaused
    // offers. An unclaimed page is left out: it is reachable by anyone
    // we send the link to and it is not ours to advertise until its
    // business takes it over (lib/indexing.ts).
    // Sample (demo) listings are left out so search engines never index them.
    const [{ data: businesses }, { data: offers }] = await Promise.all([
        // A closed business keeps its row so customers' records still name
        // it, so the sitemap has to leave it out itself.
        supabase
            .from("businesses")
            // The handle, because the sitemap lists the address a
            // search engine should hold, and /businesses/<slug> now
            // redirects to it.
            .select("slug, updated_at, approval_status, business_handles!inner ( handle, is_current )")
            .eq("business_handles.is_current", true)
            .eq("is_sample", false)
            .is("closed_at", null),
        supabase
            .from("offers")
            .select("slug, updated_at, businesses!inner ( is_sample, closed_at )")
            .eq("businesses.is_sample", false)
            .is("businesses.closed_at", null),
    ]);

    return {
        businesses: (businesses ?? [])
            .filter((business) =>
                worthIndexing({ unclaimed: business.approval_status !== "approved" }),
            )
            .map((business) => ({
                ...business,
                handle: business.business_handles?.[0]?.handle ?? null,
            })),
        offers,
    };
}

// Area pages and subcategory pages, only where there's something to show:
// empty ones are noindex.
async function landingPaths() {
    // Area and subcategory pages are the directory too.
    if (!DIRECTORY_ENABLED) return [];

    const [cities, groups, offers, businesses] = await Promise.all([
        getLiveCities(),
        getCategories(),
        getLiveOffers(),
        getPublicBusinesses(),
    ]);

    const hasContent = (slug: string, cityId?: string) =>
        filterOffers(offers.filter((offer) => !cityId || offer.business.cityId === cityId), groups, { category: slug }).length > 0 ||
        filterBusinesses(businesses.filter((business) => !cityId || business.cityId === cityId), groups, { category: slug }).length > 0;

    const subcategories = groups.flatMap((group) => group.subcategories.map((sub) => sub.slug));

    return [
        ...subcategories.filter((slug) => hasContent(slug)).map((slug) => `/categories/${slug}`),
        ...cities.flatMap((city) => [
            ...subcategories.filter((slug) => hasContent(slug, city.id)).map((slug) => `/categories/${slug}/${city.slug}`),
            ...city.areas
                .filter((area) => businesses.some((business) => business.cityId === city.id && business.area === area))
                .map((area) => areaPath(city, area))
                .filter((path): path is string => path !== null),
        ]),
    ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    await connection();

    const [{ businesses, offers }, cities, landings, posts, listed] = await Promise.all([
        getPublicListings(),
        getLiveCities(),
        landingPaths(),
        getPosts(),
        getPublicBusinesses(),
    ]);

    const citiesWithContent = new Set(listed.map((business) => business.cityId));

    return [
        { url: absoluteUrl("/blog"), changeFrequency: "weekly" as const, priority: 0.7 },
        ...blogCategories.map((category) => ({
            url: absoluteUrl(`/blog/category/${category.value}`),
            changeFrequency: "weekly" as const,
            priority: 0.5,
        })),
        ...posts.map((post) => ({
            url: absoluteUrl(`/blog/${post.slug}`),
            lastModified: post.updatedAt ?? post.publishedAt,
            changeFrequency: "monthly" as const,
            priority: 0.8,
        })),
        ...landings.map((path) => ({
            url: absoluteUrl(path),
            changeFrequency: "weekly" as const,
            priority: 0.6,
        })),
        // Only cities with something to show. A city switched on before its
        // first business would otherwise put nine empty pages in front of
        // search engines on its first day.
        ...cities.flatMap((city) =>
            (citiesWithContent.has(city.id) ? cityPaths(city.slug) : []).map((path) => ({
                url: absoluteUrl(path),
                changeFrequency: "weekly" as const,
                priority: 0.6,
            })),
        ),
        ...staticPaths.map((path) => ({
            url: absoluteUrl(path),
            changeFrequency: "weekly" as const,
            priority: path === "/" ? 1 : 0.5,
        })),
        ...(businesses ?? []).map((business) => ({
            url: absoluteUrl(businessPath(business)),
            lastModified: business.updated_at,
            changeFrequency: "weekly" as const,
            priority: 0.8,
        })),
        ...(offers ?? []).map((offer) => ({
            url: absoluteUrl(`/offers/${offer.slug}`),
            lastModified: offer.updated_at,
            changeFrequency: "daily" as const,
            priority: 0.7,
        })),
    ];
}
