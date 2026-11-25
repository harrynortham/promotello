// Features that are built but switched off until there are enough
// customers to make them worthwhile. Flip to true to launch.

// Events: business events page, public /events listing and event pages,
// and "Coming up" on business pages.
export const EVENTS_ENABLED = false;

// The directory: /explore, /offers, /businesses, /categories and the
// city and area pages under them.
//
// Built, filled and switched off. It is the part of Promotello that
// needs other people's businesses to be any good, and until a street
// has enough of them it argues against itself -- a visitor who lands
// on four listings decides the site is empty, and a business being
// pitched one is being pitched the weakest thing we have.
//
// Nothing is deleted. The routes, the data, the cards, the filters and
// the city pages all stay; this decides whether anybody is shown the
// way in. While it is false those addresses send a visitor to the home
// page rather than failing, and they are out of the header, the
// footer, the home page and the sitemap.
//
// A single shop's page and a single offer stay reachable throughout:
// that is where a bio link, a poster and an outreach message all land,
// and hiding the listings must not take those with them.
export const DIRECTORY_ENABLED = false;
