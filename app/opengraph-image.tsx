import { shareImage } from "@/lib/story-image";
import { DIRECTORY_ENABLED } from "@/lib/features";
import { siteName } from "@/lib/site";

// The link preview for every page that doesn't make its own — the home
// page, the listings, the category and area pages. Businesses, offers and
// posts have their own, built from what's on them.
export const alt = DIRECTORY_ENABLED
    ? `${siteName}: local offers from businesses near you`
    : `${siteName}: one page for your place, in your bio and in your window`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
    // The link preview is the first thing anybody sees of a link
    // somebody pastes, and it was still offering a directory that
    // redirects home.
    return shareImage(
        DIRECTORY_ENABLED
            ? {
                  eyebrow: "Local offers",
                  headline: "Offers from the businesses near you",
                  detail: "Claim on your phone. Show the code when you pay.",
                  business: siteName,
                  url: "promotello.com",
              }
            : {
                  eyebrow: "For local businesses",
                  headline: "Get the street through your door",
                  detail: "One free page for your place, in your bio and in your window.",
                  business: siteName,
                  url: "promotello.com",
              },
        "og",
    );
}
