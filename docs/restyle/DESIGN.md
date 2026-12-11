# The restyle: design reference

Made 25 Nov 2026 for the work in `docs/RESTYLE-PLAN.md`. This folder holds the page designs as plain HTML files and the rules that go with them.

## How to use the mockups

- `mockups/*.html` open straight in a browser. They are static pages with inline styles, so every colour, size, radius and line of copy can be read from the markup. Compare the running site against them side by side.
- `mockups/source/*.dc.html` are the two interactive designs (the accent picker and the tap-through setup and dashboard flow). They do not run outside the design tool. Read them as markup: each screen sits inside an `<sc-if>` block, and the script at the bottom shows the state and the lists (tabs, swatches, chips).
- `mockups/photos/` are blurred stand-in images, not real photography.
- They were drawn before anyone had read this codebase. **Copy the look, not the structure.** Keep the repo's own components, data and routes.

## Which design goes with which phase

| Phase | Design | File |
|---|---|---|
| 1b | Colours, type and shapes in use | any of them; start with `212-place-page-cover-photo-phone.html` |
| 1b | Logo set | `07-logo-variations.html`, files in `public/brand/restyle/` |
| 3 | Shop page (`/@handle`), filled in | `212-place-page-cover-photo-phone.html`, `213-place-page-cover-photo-desktop.html`, `143-place-page-eight-colours.html`, `144-place-page-desktop.html` |
| 3 | Shop page with nothing uploaded | `215-place-page-other-states.html` (the "just joined" state) |
| 3 | Logo badge, wide logo, no logo | `06-place-logo-rules.html` |
| 3 | Accent picker | `source/accent-picker.dc.html` |
| 4 | Home page, business-led | `_superseded/04-home-page.html` |
| Pages | Home page, second version: page, poster and stamp card given equal weight, an example of the numbers, reworded steps and quick answers. Replaces `_superseded/04-home-page.html` | `_superseded/124-home-page-v2-desktop.html`, `_superseded/125-home-page-v2-phone.html` |
| Marketing | Home page v3: home page v2 with nine photographs added (hero, a four-photo strip of trades, one photo per step, a street band above the final call to action). Desktop and phone. The photo files, where each goes, and the rules for using them are in `home-photos/README.md` | `164-home-page-v3-photos-desktop.html`, `165-home-page-v3-photos-phone.html`, `home-photos/` |
| Marketing | The strip that sends a customer from the home page to `/me`: a 44px bar above the header, panel `#24221F` with a 1px `#3A3731` line under it, saying "Grabbed an offer or collecting stamps?" and the link "Find yours →" (exact words). Home page only, signed-out visitors only, never flashing for someone signed in. It scrolls away and the header stays sticky. No lime, no close button. **9 Dec 2026, built:** `components/site/customer-strip.tsx`, mounted by `PublicHeader` as a sibling above `MarketingHeader` so it scrolls away while the bar stays stuck. Drawn in the browser, off the session the bar is already reading, so nothing is reserved for it and nobody signed in sees it at all; for somebody signed out it arrives about 130ms after the page first draws, and the page moves down 44px then. The only way to lose that movement is to decide before the first paint, which means the server rendering it or a look at the session cookie before paint. `/offers` redirects to the home page while the directory is off, so the strip is on screen there too -- that is the home page, not a second place. | `210-home-page-customer-strip` |
| Marketing | How it works v3: v2 with a photograph beside the heading, which moves the heading block into a left column and the photo into a right one (4:5 on a desktop, 4:3 on a phone, same file as the home page's Cafes). The four product pictures are mockup 166's own markup, ported rather than rebuilt, the way the home page's are -- none could be reused from there, because every size, tilt and panel differs and the voucher is not on the home page at all | `166-how-it-works-v3-hero-photo-desktop.html`, `167-how-it-works-v3-hero-photo-phone.html` |
| Marketing | Features v2: one street photograph between the heading block and the first feature (21:9 on a desktop, 16:9 on a phone), and the four product pictures replaced with mockup 168's own markup, ported. These are the fluid build -- width 100% with container queries, capped at 310/380/270/360 -- so nothing could be reused from the home page's fixed 210/170/230 or How it works' 220/190/240. Each brings its own background, padding and radius, so the page's Card gave up its own and became what the mockup's wrapper is: a width and a tilt | `168-features-v2-street-photo-desktop.html`, `169-features-v2-street-photo-phone.html` |
| Onboarding | The walk from registering to a live page, one question per screen: create your login, the emailed code, then six steps (your place; link and colour; where you are; opening hours; about and logo; first offer) and a "you're live" screen with the two jobs that follow. Desktop has the page filling in beside the form; phone has it behind "See your page so far" and the button pinned at the bottom. Maps onto the existing flow at /business/register, /business/setup/new and /business/setup/[businessId] | `170` to `177` (desktop), `178` to `185` (phone); `192` and `193` are step 4, opening hours, split out of step 3 on 4 December 2026 (so `175`/`183` are now step 5 and `176`/`184` step 6); `186` and `187` are step 6 for a place that is not a cafe; the starter offers for every kind of place are in `onboarding-starter-offers.md` |
| Admin | Towns and cities, redrawn for sorting by name (docs/UK-WIDE-SORTING.md): the list with a postcode check that shows built-up area, travel-to-work area and the names sorted around there (188); one town or city with "Names that go here", areas and possible duplicates, photos, centre, hide and recent changes (189); postcode check results and the confirmations before anything moves (190); the To sort list, one card per unsorted name with its suggestion (194); one area of a town or city, reached from 189's area names, with what businesses typed to land there, its businesses, close names, merge and move (195). Replaces the council-based versions of 188 to 190 | `188-admin-cities-list.html`, `189-admin-city-page.html`, `190-admin-cities-checks-and-confirms.html`, `194-admin-cities-to-sort.html`, `195-admin-area-page.html` |
| Marketing | Features v2: the Features page (22) with the current marketing header, one wide street photograph between the heading and the first feature, and the product pictures as they should be built. Desktop and phone. The photo is `home-photos/10-features-street.jpg` | `168-features-v2-street-photo-desktop.html`, `169-features-v2-street-photo-phone.html` |
| Marketing | How it works v3: How it works v2 (126 and 127) with one photograph added beside the heading. The four parts keep their product pictures, with no photography. Desktop and phone. The photo is `home-photos/02-cafe.jpg`, the same file the home page uses | `166-how-it-works-v3-hero-photo-desktop.html`, `167-how-it-works-v3-hero-photo-phone.html` |
| Pages | How it works, second version: bio link, offers, QR posters and stamp card each get a section with what the owner does and what the customer does. Replaces `_superseded/21-how-it-works.html` | `_superseded/126-how-it-works-v2-desktop.html`, `_superseded/127-how-it-works-v2-phone.html` |
| Dashboard | Today with a scan and look-up section first: one scanner for offers and stamp cards, a box to type a code, and what shows after (offer, stamp card, not found, already used, ended). Adds to `91` to `93` | `128-dashboard-today-scan-desktop.html`, `129-dashboard-today-scan-phone.html`, `130-dashboard-today-scan-states.html` |
| Components | Messages (alerts): five kinds, info, success, warning, error and plan, each with its own colour, icon and label, plus the field error and one-line forms | `131-messages-five-kinds.html` |
| Components | Buttons: the nine variants (primary, onInk, quietOnInk, chipOnInk, paper, ink, outline, quiet, danger) on ink, cream and lime, the three sizes and two icon sizes, full width, with an icon, pairs, the six states, and the stock shadcn buttons each one replaces. Every value is in the inline styles | `191-buttons.html` |
| Components | **The offer and the stamp card: the one design (214).** The source for both cards, wherever they appear; build from this, never redraw. Two cards, one shape: a slim band in the place's colour (logo and name, or the kind of card, on the left; the kind, or a status on an ink label, on the right), then an off-white `#FBF8F1` body with the headline. The headline is never in the band. The offer adds a bite from each side and a 2px dashed ink tear line; the stamp card adds five stamps to a row, with the place's icon in filled stamps and "Free" in the last slot. Each comes light (no QR: pictures, a place's page, lists) and full (QR, code, Terms and View page: the one a customer opens to use). Sizes are in cqw. The sheet shows the three uses of the light card, each card's states and the eight colours. Decided 9 December 2026: the offer was redrawn to the stamp card's shape, so 200–205 no longer put the headline on the colour. Follows it: 132–134, 196–199, 200–205, 212–213. A card is never wider than 500px (raised from 420px on 9 December 2026 so the cards fill an equal column on the desktop place page). Also follows it: the customer area's lists, 75–77 and 81 (redrawn 9 December 2026: offers are no longer ink cards with lime buttons, and the "It's on the house" lime block on the customer's home is now that place's stamp card in its Reward ready state). 157–160 are empty states and draw no card. Every small stamp card across the mockups now has the icon in filled stamps and "Free" in the last slot (changed in place, 9 December 2026). The dashboard follows it too: the live offer on Offers (66) is the customer's card beside its numbers and buttons, and the scan result (130) shows the customer's offer card. The small pictures of a place's page in the marketing, onboarding, register, ad and letter mockups now draw the offer as the light card too (changed in place). Redrawn with the shared cards the same day: the social offer post (13), the voucher email (107), the public join, follow and from-a-friend pages (50, 53, 54), the phone offer and stamp card editors' previews (55, 56), and the eight colours sheet (143). The posters (99–104, 145–148) keep their own print layouts; they already share the band, the icon stamps and "Free".  **9 Dec 2026, built:** `lib/card-design.ts` holds the values -- the eight colours (which `lib/stamp-card-design.ts` and `lib/bio-sections.ts` now read rather than keeping their own copies), the off-white body, the band, the radius, the type sizes, the tear line, the stamp ring and the status label -- and `components/cards/` draws them: `offer-card.tsx`, `stamp-card.tsx`, the pieces in `parts.tsx` and the row in `stamps.tsx`. Props are size, use, state, colour and the content; buttons and links are slots, so the card owns the look and the page owns the action. `use="picture"` is a `role="img"` with nothing focusable. `/admin/cards` draws every size, use, state and colour, laid out like 214, for whoever is changing them. Replaced: a place's page, `/me`, the offer page's ticket, the customer's voucher, the editor's preview, the QR tile, the three marketing picture files and `components/stamp-card.tsx`, which fifteen screens draw. Deleted with it: `place-offer-box`, `place-stamp-card-box`, `stamp-card-stamps`, `StampCardBlock` and `StampCardTile`. Two scales, because 203 and 200 draw the hero and the voucher in px rather than cqw: `CARD_TEAR_PAGE` and `CARD_QR_PAGE` are those, and the pages take the colours and the tear from the same file. Not replaced: the browse card on the listings (`components/offer-card.tsx`), which has a photograph and no drawing in 214 -- 76-77 and 157-160 are still to bring in line; the poster's own Classic and Strip layouts, which draw stamps in the poster's idiom while its card layout renders the real card; and the progress dots on the issued-cards table, which are not a card. The share images, the Open Graph images and the emails draw no card, so there was nothing in them to bring in line. A share of the width stops growing past 420 (`held()` in `lib/card-design.ts`, a `min(Ncqw, Npx)`): at 492 the band came out 84px tall with a 37px headline and 35px corners, which is the same drawing wearing a 17% magnifying glass, and beside the offer page's fixed-px card it read as out of proportion. Under 420 nothing changes and a card is what 214 draws to the pixel; above it the card fills its column while its band and its type hold. This is a departure from 214, which sizes everything in cqw with no ceiling. `CARD_MAX_WIDTH` is the 500px cap, applied by `CardShell` so no page has to remember it -- it was missing altogether at first, which is how the gallery came to draw cards at 548px, and because every size inside a card is in cqw its corners, band and headline grew with the column. `tests/unit/the-cards-are-one-design.test.ts` pins that number and fails if anything outside `components/cards` writes a card colour, draws a tear line or draws a row of stamps; `the-old-cards-are-gone.test.ts` fails if a deleted one is named again. | `214-offer-and-stamp-card-the-one-design` |
| 4 | Business marketing page | `_superseded/02-business-marketing.html` |
| 4 | Site footer (also at the bottom of `_superseded/04-home-page.html`) | `18-site-footer.html` |
| 5 | Register page (`/business/register`), desktop and mobile | `19-register-desktop.html`, `20-register-mobile.html` |
| 5 | Setup steps, including handle and colour | `source/setup-and-dashboard-flow.dc.html` (screens `welcome`, `s1` to `s4`, `done`) |
| 6 | Dashboard, five tabs | `source/setup-and-dashboard-flow.dc.html` (screens `today`, `offers`, `newoffer`, `customers`, `page`, `more`) |
| 6 | Dashboard overview at desktop width | `_superseded/01-dashboard-today.html` |
| 7 | Letter | `08-letter-front.html`, `09-letter-back.html` |
| 7 | Email signature | `10-email-signature.html` |
| 7 | Instagram posts, 1080 × 1350 | `11` to `16` |
| Pages | How it works, Features, Pricing | `_superseded/21-how-it-works.html`, `_superseded/22-features.html`, `23-pricing.html` |
| Pages | Preview page, Demo, FAQ, Getting started | `24-preview-page.html`, `25-demo.html`, `26-faq.html`, `27-getting-started.html` |
| Pages | About, Contact, Help centre, Help article, Legal | `28-about.html` to `32-legal-page.html` |
| Pages | Sign in, Blog list, Blog post | `33-sign-in.html`, `34-blog.html`, `35-blog-post.html` |
| Print | One-page A4 overview | `36-one-page-overview.html` |
| Print | QR posters, A4 and A5 | `37` to `41` |
| Share | Images a place shares to its feed and story | `42` to `45` |
| Counter | Customer voucher, staff scan results, stamp card screens, follow, tell a friend | `46` to `54` |
| Dashboard | Offer editor and stamp card editor, phone | `55-dashboard-offer-editor.html`, `56-dashboard-stamp-card-editor.html` |
| Dashboard | Offer editor and stamp card editor, desktop | `57-dashboard-offer-editor-desktop.html`, `58-dashboard-stamp-card-desktop.html` |
| Dashboard | Your page (bio editor) and Business profile, desktop | `59-dashboard-your-page-editor.html`, `60-dashboard-business-profile.html` |
| Pages | 404 (`app/not-found.tsx`) and error (`app/error.tsx`, `app/global-error.tsx`) | `61-404-page.html`, `62-error-page.html` |
| Pages | Scanned a code that is not live (`app/q/unavailable/page.tsx`): generic on phone and desktop, and the version that names a shop that is nearly ready | `110-code-not-live-phone.html`, `111-code-not-live-place-named-phone.html`, `112-code-not-live-desktop.html` |
| Pages | Marketing header and slide menu on a phone, signed out | `116-mobile-menu-closed.html`, `117-mobile-menu-open.html` |
| Pages | Landing page for Instagram ads and the screen after "Claim my page" (phone) | `118-instagram-ad-landing-page.html`, `119-instagram-ad-landing-step-2.html` |
| Pages | Marketing header and slide menu when signed in (desktop, phone header, phone menu) | `120-marketing-header-signed-in-desktop.html`, `121-marketing-header-signed-in-phone.html`, `122-mobile-menu-signed-in.html` |
| Pages | ~~The avatar menu in five situations: customer, owner with one place, owner still setting up, owner with several shops, staff.~~ **Superseded by 211 on 9 Dec 2026**, which keeps the five situations and redraws them as one menu for the whole site; the file is in `mockups/_superseded/`. `docs/ACCOUNT-MENU.md` is the situations either way | `_superseded/123-avatar-menu-who-sees-what.html` |
| Customer | The stamp card on a customer's phone: coloured header, reward line, stamps, QR and code, Terms link. Four states (new, in progress, full, closed), the eight colours with the seven stamp icons, the terms sheet, a custom colour and the Apple Wallet layout. The QR in these is a sample pattern, not a real code | `132-customer-stamp-card-states.html`, `133-customer-stamp-card-colours.html`, `134-customer-stamp-card-terms-custom-wallet.html` |
| Account | The shared account area at /account, for customers and people running a place. Three pages in place of five: You (photo, details, how you sign in), Emails, Privacy and data (copy of data, policies, delete). Dark rail with "Go to" links back to the dashboard and the customer area; pills on a phone | `136-account-you-desktop.html`, `137-account-emails-desktop.html`, `138-account-privacy-desktop.html`, `139-account-you-phone.html` |
| Pages | A place's page, the chosen design (option D from 141) in full: cream throughout, colour only on offers and the stamp card, other sections split by thin lines. Every section, the no-offer and just-joined states, the eight colours and desktop. Replaces the earlier page mockups | `142-place-page-full-design-phone.html`, `143-place-page-eight-colours.html`, `144-place-page-desktop.html` |
| Print | The full poster set in the flat style shared with the stamp card and the place's page: all eleven layouts (offer: classic, code first, bold, minimal; your page: classic, code first, minimal, Wi-Fi; stamp card: card, strip; follow; review: quiet, bold, code first), the four sizes, the eight colours and a custom header and accent pair. Supersedes the look of `37` to `41`. QR codes are sample patterns | `145-posters-offer-and-page-layouts.html`, `146-posters-stamp-follow-review-layouts.html`, `147-posters-four-sizes.html`, `148-posters-colours.html` |
| Dashboard | Page editor and business profile, redrawn against the app's real fields, with phone versions. No Save button in the page header: the page editor saves as you go, with a pinned "See my page" button on a phone; the business profile has a save bar pinned to the bottom of the screen that only shows when something has changed. Replaces the earlier 59 and 60. **The page editor is built** (1 December 2026): four panels — Your link, What's on it, Your own links, A notice — on the shell with no paper card behind them, which is why `/page` is in the dark list in `components/dashboard-surface.tsx`. A row that cannot show yet is off and dimmed with what it needs where its description goes. The WhatsApp number and Your colour moved off this screen to Business profile: neither is a fact about the page, and the colour draws the stamp card and the posters too. | `59-dashboard-your-page-editor.html`, `60-dashboard-business-profile.html`, `149-dashboard-your-page-editor-phone.html`, `150-dashboard-business-profile-phone.html` |
| Email | Outreach email with the new signature, desktop and phone (wording is a draft: `outreachMessage()` is the source) | `63-outreach-email-desktop.html`, `64-outreach-email-phone.html` |
| Dashboard | QR poster creator, desktop | `_superseded/65-dashboard-qr-posters.html` |
| Dashboard | Offers list, used and stamped, customers, how it's going, desktop | `66` to `69` |
| Dashboard | Automations, photos, team, desktop | `70` to `72` |
| Dashboard | Billing and settings, desktop | `73-dashboard-billing.html`, `74-dashboard-settings.html` |
| Customer | The customer's own area on a phone: home, stamp cards, offers, places, what's new, you | `75` to `80` |
| Customer | Customer area home, desktop | `81-customer-area-home-desktop.html` |
| Customer | The customer's offers page with nothing on it: no offers at all (no filter buttons, no bell count), and nothing ready but some used. Phone | `157-customer-area-offers-none-yet.html`, `158-customer-area-offers-nothing-ready.html` |
| Customer | One offer on its own page (`/dashboard/offers/[id]`), drawn as a voucher: a header in the place's colour with the discount as the headline, a tear line with a bite out of each side, the QR and code on off-white, a second tear line, then a stub with when, ends, grabbed, what you get and the address. Directions, the offer link and the terms sit under it. Four states: ready, used, ended, and can't confirm (which adds a warning message above). The QR is a sample pattern. Replaces the look of `_superseded/46-customer-voucher.html` for this page | `200-customer-offer-voucher-ready-phone.html`, `201-customer-offer-voucher-other-states.html`, `202-customer-offer-voucher-desktop.html` |
| Pages | An offer's public page (`/offers/[slug]`), what "See the offer" opens: the place, then the offer as a ticket in the place's colour with the discount as the headline, one tear line with a bite out of each side, and the Grab it button under it; then when, ends and how many are left, what you get, where to use it and the terms. Matches the voucher in 200 to 202. States: signed in, signed out, already grabbed, all gone, ended, and the owner's preview before it is live (an info message above). Desktop keeps the ticket on the left while the details scroll. The offer's photo is optional: when there is one it sits at the top of the ticket at 16:9, above the coloured header (203 and 205); with none the ticket starts at the header (204). The photo is a stock sample, `photos/sample-offer-pub-food.jpg` | `203-offer-page-phone.html`, `204-offer-page-other-states.html`, `205-offer-page-desktop.html` |
| Customer | One header for everything a customer sees, shared by an offer's page, a place's page (`/@handle`) and the customer area: signed out (logo and Sign in), signed in on a public page (the four links unhighlighted on a desktop; the avatar only on a phone), signed in inside the customer area (current page highlighted; four bottom tabs on a phone, "You" having moved into the avatar), the avatar menu as a dropdown and as a phone sheet, and the loading state. Nothing about running a business appears in it. The business dashboard keeps its own header. The bar is ink, like the marketing pages and the business dashboard, over a cream page: cream logo with the lime dot, cream links with the current one on lime, a cream avatar inside a lime ring (the existing ringed avatar in `components/site/user-menu.tsx`). There is no bell: "What's new" is a row in the menu, and a lime dot on the avatar says when something is unread. Section 6 of 206 draws every state of the links, the Sign in button and the avatar (resting, hover, keyboard focus, current page, pressed, menu open). 203 and 205 show it on an offer's page; 207 and 208 show it on a place's page. The logo goes to `/me` for everyone, as the mockup says; that page is a placeholder with nothing on it but this header, because it has not been designed yet. The bar is sticky, which 206 cannot draw, like both headers it replaced **9 Dec 2026:** signed out, "Sign in" is a quiet pill — a cream outline on the ink bar, not lime — so the page's own lime button is the one thing that shouts. Signed out there is no "How it works" link in the bar, on any width: the logo and Sign in are the whole of it. **9 Dec 2026:** the four links are centred on the bar rather than sitting beside the circle, which is where 206 draws them: the logo's half and the circle's half take an equal share of what is left, so the links are on the middle of the bar at every width. A place's own logo never goes in the header. | `206-customer-header-scenarios.html`, `207-place-page-with-header-phone.html`, `208-place-page-with-header-desktop.html` |
| Customer | One avatar menu, everywhere (211). The marketing pages, an offer's page, a place's page and the customer area open the same menu, with the same rows and the same look; the business dashboard keeps its own. What is in it is decided by who is signed in, never by the page: a customer sees Home (`/dashboard`), Stamp cards, Offers, Places, What's new, then Your account, Help, Sign out; someone with a place sees their place's rows first (the five situations in `docs/ACCOUNT-MENU.md`), then the same customer rows under "As a customer". No "Claim your free page" row. This replaces the menu drawn in 123 and the menu in 206, and it lifts 206's rule that the customer menu holds nothing about business — for people who have a place only. **9 Dec 2026, built:** `components/site/avatar-menu.tsx`, from the rows `lib/account-menu.ts` builds, on the marketing header and the customer header. The trigger, the card, the sheet and the rows are 211's, and the icons are its own drawings rather than react-icons. The places come from `useMyShops()`, scoped to the person; until they arrive the panel holds the shape rather than drawing a customer menu that then grows a place group, which is the first bug on `docs/ACCOUNT-MENU.md`'s list. 211 drops the "And add another" row 123 drew, and keeps the team member's note as a line under their one row -- and the places chooser at `/business/dashboard` shows the new rows in its own chrome, since it keeps `UserMenu`. | `211-avatar-menu-everywhere` |
| Customer | A place's page with a cover photo (212 phone, 213 desktop). Optional: the place uploads one, and without it the page is exactly as it was. On a phone the photo runs edge to edge under the header, 190px tall; on a desktop it sits in the 1040px column, 320px tall with 22px corners. The place's logo sits over the photo's bottom-left edge with a 4px cream ring (72px on a phone, 96px on a desktop), and the name moves under it. The photo is the place's own, so the house filter is not applied. This reverses the 1 December 2026 decision that a place's page has no cover image. Both mockups show the whole page with every section switched on. The offers and the stamp card are drawn the way `/me` draws them (196–199): a band in the place's colour, an off-white `#FBF8F1` body, the same corners, padding and type, all sized in cqw so they scale with their width. Each offer has a notch cut from each side and a dotted tear line above its "Grab it" button. The stamp card has five stamps to a row. On the place's own page the band says what the card is and its status ("Offer · Ends Sunday", "Stamp card · 0 of 10") in place of the logo and name. These replace the solid-colour offer boxes and the white ten-in-a-row stamp card in 144, 207 and 208. **9 Dec 2026, built:** the cover is the place's **first photo** (`business_photos`, ordered by `sort_order`), not a column of its own -- `20270415090000` had already made the cover the first photo, and `20270529090000_the_cover_knows_which_part_shows` adds `cover_position` to that row: 0 to 100, the vertical percent for `object-position`, because the strip is far wider than anything anybody uploads. On the photo rather than the business, so it follows the photo when the gallery is reordered. `components/place-cover.tsx` draws it and `PlacePageHeader` takes `withoutLogo` when there is one. Two things the mockups caught on the way: the page's column was `max-w-[1040px]` with 32px padding, so every row sat 64px narrower than 213 draws (now `max-w-[1104px]`), and the name, description and buttons spanned the whole width where 213 (and 144 before it) put them at the top of the left pile. **Changed again 9 December 2026**, after 213 was redrawn: the two piles are equal, `flex: 1 1 340px` each, 56px apart and 28px apart when they wrap, so each is 492 in the 1040 and the cards fill their column. Three more things the mockup settled: nothing sits between two bordered sections -- the 1px rule and the 20px either side of it do the separating, and the column's gap on top of that read as extra padding under every notice, every set of hours and every address, so a run of sections closes up (the neighbour is the previous block that actually draws something, or an empty stamp card closes the gap under the offers). Find us carries a map: Google Static Maps from the location's coordinates (`lib/static-map.ts`, server-side, the finished address passed down as a prop), falling back to the flat tile 213 draws when there is no key. And Follow and Directions are a pair of equal halves, ink and `soft`, with the socials as named pills in the same `soft` rather than a row of other people's brand marks. The link rows (Book with us through Gift vouchers) are the one list 213 draws: no icon in front of the label -- seven rows each with its own little glyph is seven things to read before the words -- a chevron on the right saying the list goes somewhere, a 1px `#D3CDBF` rule above every row, and 12px inside the first and last rule of the run. They are separate blocks because a business can reorder or switch off any one of them, so the run is however many are on, in a row. The review row's note is where it goes ("Google"), not why to do it: the sell line was a sentence in the slot the other rows use for a value, and on a phone it pushed the label into "Leave us...". **11 Dec 2026:** a live offer is no longer held at the top of the order. It was pinned, could not be dragged, and nothing could climb past it, which left a page with an offer on it one row nobody could touch; a place knows what its page is for. The editor's row says "Move it wherever it works best" in place of "Always first when one is live". **10 Dec 2026:** a notice is drawn first, whatever order the place put its sections in -- it is what has changed since somebody last looked, and reading about an offer and then learning the door is shut is the wrong way round. Not built: the 34px/44px line above the description ("Good coffee, mismatched mugs."). There is no column for it -- 215 draws the place's name there, 212 and 213 a tagline -- so the page shows the description alone until there is a field to fill. On a desktop (213) the two columns are equal width: each is `flex: 1 1 340px` in the 1040px column with a 56px gap, so 492px each, and the cards fill their column. | `212-place-page-cover-photo-phone`, `213-place-page-cover-photo-desktop` |
| Customer | A place's page with less on it (215, phone). Two states beside 212: no offer on while the visitor holds a card (the stamp card moves up and shows their progress, and one plain line says nothing is on), and a place that has just joined (no cover photo, no offer, no stamp card: the logo sits beside the name and the page is short). Only what exists is shown, with no empty boxes. **9 Dec 2026, built:** three things were showing that do not exist. A section that renders nothing still left its wrapper behind, and a wrapper with no height is still a flex item taking the column's 18px gap -- a place with half its sections off read as 144px of blank page (`empty:hidden`). `FindUsBlock` drew "Mon to Sun -- Closed" for a business that has never filled its hours in, which tells a visitor the place is shut all week. And a just-joined page said "Nothing on right now", which reads as something having ended. The held card's line is `cardFaceLine()`, not `stampCardLine()`: the band already says "6 of 10", so the line is what is left. One difference kept: 215 draws Follow alone at the top of a just-joined page, and the page still shows Directions beside it, because the brief kept that behaviour unchanged. | `215-place-page-other-states` |
| Posters | Stamp card posters, the set (233). Five posters with one job: scan, and the stamp card is on the account. The card (A4), the reward (A4), the stamps (A4, dark), a stand-up card (A6) and a window sticker (10cm). What scanning does, signed in, signed out, already holding it, and when the card is closed, is in the table on the mockup. Drawn 10 Dec 2026; not built. Whether it replaces the two stamp posters on 146 is undecided. | `233-stamp-card-posters-the-set` |
| Posters | Offer posters, the set (234). The same five shapes as 233, opening the offer's own page. "Grab", never "claim". Scanning never grabs by itself. A dated poster is marked to take down the day after. Drawn 10 Dec 2026; not built. Whether it replaces 145 is undecided. | `234-offer-posters-the-set` |
| Posters | Window posters, the loud set (235). Six for a window, read from across the road: three for an offer (one word, two blocks, the code is the poster) and three for a stamp card (one big stamp, wall of stamps, the code is the poster). Flat blocks of ink, cream and the place's colour. 1 and 2 need a short punch the business types (8 characters at most), a new field. Drawn 10 Dec 2026; not built. | `235-window-posters-the-loud-set` |
| Posters | The other jobs (236, 237). 236: the place's page, follow and the door sticker, none of which names an offer. 237: reviews (never tied to an offer or a stamp), Wi-Fi (a Wi-Fi code, not a Promotello link, so it can't be counted) and menu and booking. Drawn 10 Dec 2026; not built. | `236-posters-page-follow-door`, `237-posters-review-wifi-menu` |
| Dashboard | QR posters as a gallery (238 desktop, 239 phone). Every poster is on show from day one, grouped by job, in the business's name and colour. A group that needs something first is dimmed, with the reason and one button ("Make an offer", "Add Wi-Fi details", "Add a link"). "Up at your place" is one summary row. On a phone each group is a row to swipe and "Make a poster" is pinned to the bottom. 238 also draws the three other places a poster is offered: after making an offer or stamp card, in the getting-started list, and on Today after three days with no scans. Drawn 10 Dec 2026; not built. | `238-qr-posters-gallery`, `239-qr-posters-gallery-phone` |
| Dashboard | Business profile with dark fields (243 desktop, 244 phone), and every state of the field (245). **Decided 11 Dec 2026: dark fields replace cream fields on every business dashboard form.** 243 and 244 replace 60 and 150. 245 has the states (empty, filled in, cursor in it, wrong, can't be changed, a list, Category is Other, a longer answer, two parts in one field, the tick box), the values and the measured contrast. Every field is dark, not cream: fill `#2E2B27`, a 2px `#8C877D` outline, cream text, `#A8A39A` placeholder, a lime outline when the cursor is in it. The fields now match the site: "Your line" under Category, and Where to find you in the site's order (Location name; Address line 1 and 2; Postcode, Town or city, Area; "Keep my street address private"). It is one shared field style for every dashboard form. Drawn and built 11 Dec 2026. | `243-dashboard-business-profile-dark-fields`, `244-dashboard-business-profile-dark-fields-phone`, `245-dashboard-dark-field-states` |
| Dashboard | An offer's photo (246): the photo part of the new offer and edit offer forms, in the dark field style. A dashed box the whole of which is the button ("Add a photo", "Choose a photo", "or drop one here"); a lime outline while a photo is dragged over it; the chosen photo as a small thumbnail (144px wide, 112px on a phone, 16 to 10) in a solid-outlined box with "Photo added", "Line it up", "Change photo" and "Remove" (**changed 11 Dec 2026** from full width, because the offer card in the preview now shows the photo at full size); coral for a wrong file or a failed upload. The chosen photo also
appears on the preview's card, above the band, the way the offer's own
page draws it (added 11 Dec 2026). "Line it up" is the cropper, redrawn dark: a centred box on a computer, a sheet from the bottom on a phone, with a zoom slider and "Use this photo". One word throughout: photo. Drawn 11 Dec 2026 from the code (`components/image-picker.tsx`, `offer-image-field.tsx`), not from the live page. Built 11 Dec 2026. | `246-offer-photo-field` |
| Onboarding | Stamp card first (241, 242, phone). A proposal, not decided: step 6 becomes "Set up your stamp card." in place of the first offer, and the live screen says "We're posting you a card for where people pay." with "Show my code" for the days before it arrives. Open: how the posted card stands up, the print price, and "Show my code" itself is not drawn. Drawn 10 Dec 2026; not built. | `241-onboarding-step-6-stamp-card-phone`, `242-onboarding-live-card-in-the-post-phone` |
| Public | A place's page with the small rows (230 phone, 231 desktop), drawn 10 December 2026 because the light cards from 214 were too big here: at 492px wide each one was about 283px tall, so three offers and a stamp card ran to 1,377px beside a short left column. On this page only, an offer and a stamp card are a row about 90px tall: words on the left (when it ends, the headline at 19px, one line), and a stub on the right in the place's colour holding the one ink button. The offer keeps its tear line, turned upright, with a bite top and bottom; the stamp card has no tear and shows its stamps small (24px, five to a row, the last one saying Free) in the stub above the button. The bites are 24px across, centred where the words meet the stub. Every state is on 232: an offer on now, grabbed ("Open it"), used and all gone (dimmed, a cream stub, nothing to press); a stamp card new, on the go and reward ready ("Open my card"). More than three offers: three show, soonest to end first, then "Show 2 more offers" opens the rest in place. Fixed sizes, not cqw. Each kind sits under a small label ("Offers · 2 on now", "Stamp card"). Everything else on the page is 212/213. This is a third size of the shared cards (light, full, small), not a new card. **10 Dec 2026, built:** `CARD_SMALL` in `lib/card-design.ts` is the only px block in a file that is otherwise all cqw, and `components/cards/small-row.tsx` holds the pieces both cards share; each card gained one branch and the other two sizes are untouched. Four things the drawing settled. The label inherited the page's 1.5 leading and made every row 2.5px taller than 231 draws it, where 232 leaves it at normal. "Done" and "None left" are words in the stub, not buttons -- a spent offer has nothing to press, which is what the caption says. The card's button is "Open my card" whether it is full or not, not "Claim it". And its three lines are 232's, two of which `cardPageLine()` already said. The label counts what is actually on: an offer with none left is still shown, because somebody who scanned its poster is owed the reason, but counting it would promise something the page then takes away. Filled stamps are ink rather than the place's colour, since they sit on the place's colour. | `230-place-page-small-cards-phone`, `231-place-page-small-cards-desktop`, `232-place-page-small-cards-states` |
| Shared | What's new as a panel, not a page (229). One list of everything Promotello tells someone, as a customer and as a business, opened from "What's new" in the avatar menu over the page they are on: a 400px popover under the avatar on a desktop, a sheet from the bottom on a phone. One row shape for every kind (a 40px mark, a title, one or two lines, who it is from and when, a dot when unread). Five marks: lime tick (good news), the place's own mark, cream clock (running out), sunshine "!" (needs you, the only kind with a button), the p. tile (from Promotello). Chips (Everything, each place, Just me) only for someone who runs a place. `/notifications` stays as the full list behind "See everything" and for links from emails. The behaviour table is on the mockup. **10 Dec 2026, built:** `components/site/whats-new-panel.tsx`, with `components/site/notification-row.tsx` shared with the full list, and `lib/notification-marks.ts` mapping all 27 notification types onto the five marks (a kind nobody has written yet draws the Promotello one rather than going missing). Every way in opens it: both of `user-menu.tsx`'s two row paths, `avatar-menu.tsx`, the business rail's own menu and the phone bar's bell, all now labelled "What's new". Each keeps its href, so a browser without JavaScript still reaches the full list. Three things the build caught. The sheet came out underneath the phone's tab bar: the panel opens from inside the header, and a header with its own z-index is a stacking context, so it renders through a portal into the body. The dim was a full-screen `<button>` labelled "Close what's new", which a screen reader met before the dialog; it is an inert div, and the X, Escape and the swipe are the announced ways out. And `NotificationRow` carried no `type` -- the column exists and `lib/notify.ts` writes it, but neither query selected it, so nothing could have picked a mark. Two departures from the drawing: the error state keeps the Alert component's own "Problem" label, because CLAUDE.md says never to hand-style a message, and "What you hear about" goes to `/account/emails`, since `/account/notifications` is a redirect and those settings are about email. The top-right bell came off the business dashboard with this, and the 46px its row reserved went with it, so the content column now starts level with the rail beside it. | `229-whats-new-panel` |
| Customer | The customer's home (227 phone, 228 desktop), redrawn on 10 December 2026 to match the lists. It replaces 75 and 81. The greeting and one line saying what is ready. Then three sections, each with its heading and a link to the full page: "Ready to use" (stamp cards with a reward ready, then offers ready to use, each with "Show it when you pay"); "Stamp cards on the go" (each with "Open my card"); and "From places you follow" (the bordered place rows from 78 with one line of what is new, and no switch). The cards are the shared light cards, use "list". On a desktop everything is three to a row in the 1120px column, the same grid as 220–222. Each section shows three at most on this page, and the rest are behind its link. A section with nothing in it is not drawn. **10 Dec 2026, built:** the place row came out of the Places page into `components/place-row.tsx` with a slot under its rule -- the email switch there, one line of news here -- and `OfferItem` came out of `OfferList`, because "Ready to use" puts a card and an offer in the same grid. Three parts of the old home went with it: the lime "It's on the house" panel, the row of text standing in for a place, and the dashed box each empty section used to draw. The line under the greeting was reworded: 227 puts "ready to use" once at the end, over both ("One reward and two offers ready to use."), where it read "One reward ready and two offers to use." What a place's line says is `lib/place-news.ts`: a live offer with when it ends, or an offer that ended inside 30 days, or "Nothing new just now." -- not 227's "this week", because nothing records what a customer has seen and the product cannot honestly claim a week. A place that has never had an offer gets no line and no rule at all. | `227-customer-area-home-v2-phone`, `228-customer-area-home-v2-desktop` |
| Customer | The customer's home when they are new and hold nothing: no stamp card, no offer, no place followed (216 phone, 217 desktop). The greeting stays ("Morning, Priya.") with the line "You're in. Nothing here yet, so here's how it fills up." Then "Get your first one" in three numbered steps (Spot a poster or a link; Scan it or tap it; It lands here) and a link, "How Promotello works", to `/me`. Then, under the label "What lands here, for example", the stamp card and the offer as pictures (light cards from 214, leaning -2 and +2 degrees, nothing to press). The "Your stamp cards", "Offers you've grabbed" and "New from places you follow" sections are not drawn at all. As soon as the customer has one card, one offer or one place, the page is 227/228. **10 Dec 2026, built:** `holdsNothing()` in `lib/customer-home.ts` is the switch and `app/dashboard/nothing-yet-home.tsx` is the page. An offer counts whatever state it is in -- somebody whose one offer expired last month has been round the loop, and telling them how to start reads as though we were not watching. What it replaced was three headings announcing three absences, each with a dashed box and a button, two of them pointing at different pages. The birthday suggestion bar came off the dashboard with it: it was the first thing a new customer met, above a greeting that had not said hello yet. `lib/announcements.ts` and `components/customer-announcements.tsx` are untouched, waiting for a better home, and `tests/e2e/announcements.spec.ts` is skipped rather than deleted. | `216-customer-area-home-nothing-yet-phone`, `217-customer-area-home-nothing-yet-desktop` |
| Customer | How it works, for customers (218 phone, signed out; 219 desktop, signed in), at `/me/how-it-works`. It wears the customer header and footer and says nothing to businesses beyond the footer's one line. The customer footer's "How it works" link goes here, not to the business `/how-it-works`. Top to bottom: the headline; Offers ("Grab it, show it, done.") in three steps beside the offer as a picture; Stamp cards ("A stamp every visit.") in three steps beside the stamp card as a picture, mirrored on a desktop; Places ("Follow the ones you like.") in three steps; "Good to know", five short answers; and a closing box whose button is "Sign in" when signed out and "Go to my offers and stamp cards" when signed in. The pictures are the light cards from 214 and lean 2 degrees. `/me` stays the short overview and links here. **10 Dec 2026, built:** `app/me/how-it-works/page.tsx`. Every statement on it was checked against what the product does; one was not true. "Each offer has an end date" became "Some offers have an end date", because `expires_at` has been nullable since `20270404090000` and an offer can run until the business stops it. The rest hold: the reward-ready notification fires from the stamp that fills the card, followers are emailed about a new offer, `/account/emails` switches them off per place, and sign-in is Google or an emailed code with no password anywhere. Not said, and worth saying one day: a guest card is held by a token in that browser, so it does not follow anybody to a new phone. `/me/help` and `/me/contact` moved under `/me` the same day, so the whole section keeps its own header and footer; the two help centres no longer link to each other. | `218-how-it-works-customers-phone`, `219-how-it-works-customers-desktop` |
| Customer | The customer's lists on a desktop: offers (220), stamp cards (221), places (222), and a page with nothing on it (223, drawn for offers with none yet). They are the phone pages 77, 76, 78 and 157 laid out wide, with the same words, cards and controls. The content sits in the same 1120px column as the home page (228), with the heading at 64px. Cards and place rows sit three to a row in a grid (`repeat(3, minmax(0, 1fr))`, 24px gaps, each aligned to the top), so a card is about 357px wide. The filter buttons on offers stay a row under the heading, and "Ran out" keeps its own heading and its own grid. The cream note boxes and the dashed nothing-here boxes are left-aligned and no wider than 560px, and a button inside one is as wide as its words, not the box. 223 is the rule for every nothing-here state on a desktop: 157, 158, 159, 160 and 161 keep their own words and follow its layout. There is no tab bar on a desktop; the header's links do that job. **10 Dec 2026, built:** `/dashboard/places` takes the 1120 column, the 64px heading and 223's nothing-here box, but its rows stay one under another at the full width of the column rather than three across -- decided on the screen, against the mockup. Offers (220) and stamp cards (221) are three across as drawn, with 157, 158, 159 and 160 following 223. One number is wrong on all four and stays wrong for now: the dashboard shell's `px-6` makes a phone card 342px where these mockups draw 358, which is one decision for the four pages together rather than four. | `220-customer-area-offers-desktop`, `221-customer-area-stamp-cards-desktop`, `222-customer-area-places-desktop`, `223-customer-area-nothing-yet-desktop` |
| Customer | The customer's offers (77 phone, 220 desktop, 157 with none yet, 158 with none ready). Three pages behind the chips -- Ready, Used, Ran out -- each counting what is on it. **10 Dec 2026, built:** every offer is the shared `OfferCard`, `use="list"`. Three hand-drawn ones went: an ink box on the Ready page and the home, a cream box for spent offers, and a third in `voucher-list.tsx` that nothing had rendered for some time. The shared card had no colour for a spent offer either, though 214 draws one three times over -- `CARD_SPENT_BAND` is it, chosen by state, so used and ended cards go grey where a ready one carries the place's colour. The line under the headline joins the availability and the end date as two sentences ("Pop in before 11, weekdays. Ends Sunday."); the availability is written by the business and usually arrives without a full stop, so joining on a space alone ran them together. The Ready page keeps its cap of two under "Ran out", and the order stays as it was: the most recently grabbed first, then soonest to end. | `77-customer-area-offers`, `220-customer-area-offers-desktop`, `157-customer-area-offers-none-yet`, `158-customer-area-offers-nothing-ready` |
| Customer | An offer's own page, the one "Show it when you pay" leads to. **10 Dec 2026:** it had no vertical padding of its own -- the dashboard shell adds only `pt-1` -- so it opened 5px under the header and ended flush against the footer. It takes the `py-6` the other customer pages give themselves. The link back says "Offers", and the page is titled "Your offer": a customer grabs an offer, and "voucher" is what the database calls the row. Four places still say "voucher" to a customer and are left for a sweep of their own: the Used and Ran out page titles, the avatar menu's "My vouchers" and one header's description. | `200-customer-offer-voucher-ready-phone`, `201-customer-offer-voucher-other-states`, `202-customer-offer-voucher-desktop` |
| Customer | The customer's stamp cards (76 phone, 221 desktop, 159 with none, 160 with none on the go). **10 Dec 2026, built:** one list, a reward waiting first and then the card they used most recently, with the button inside the card as 76 draws it -- ink "Show it when you pay" on a full card, the `soft` pill "Open my card" on one on the go. `group-page.tsx` and `wallet.tsx` went with it: they drew the filter tabs and a grid for one group of the wallet, and nothing had imported them since 76 removed the filters. Four things the mockups caught. The band's type was too big everywhere -- the status pill at 3.39cqw and the place's name at 5.36cqw where 214, 76, 77 and 221 all say 3.04 and 5.00, enough to wrap a name onto a second line -- which was a fault in every card, offers included. The whole-card overlay link sat over the new button and swallowed its presses, and announced the same words a second time to a screen reader; it is lifted under the button and hidden from the accessibility tree when there is one. The band's name linked to `/@slug`, a 404 for every place whose name was ever taken. And the list was not live: `stamp-cards-live.tsx` refreshed only when a card finished, so a stamp landing at a counter moved nothing on a page whose cards the server draws -- `everyChange` is for the lists, and a card's own page keeps the narrow rule that protects its live count from a late answer. | `76-customer-area-stamp-cards`, `221-customer-area-stamp-cards-desktop`, `159-customer-area-stamp-cards-none-yet`, `160-customer-area-stamp-cards-none-on-the-go` |
| Customer | A stamp card's own page, the one "Open my card" and "Show it when you pay" lead to (224 phone, 225 desktop, 226 on the go and reward ready side by side). It is laid out like an offer's voucher page (200–202): the customer header, a "Your stamp cards" link back, the full card, then Get directions, See their page and Card terms; the customer footer, and on a phone the tab bar with Cards active. The full card is the full StampCard of 214 and 132: the slim band with the place's logo and name and the count (or the "Reward ready" label), the reward as the headline, the stamps five to a row, one line of progress, then "Show it when you pay" over the QR code and the card's code, then when it was started and the card's rule. On a desktop the same column sits in the middle of the page at 440px. Closed and just-started cards use the states drawn in 132. **10 Dec 2026, built:** the card is the shared one at `size="full"`, with three slots added for this page -- `qrNote` (the line under the code, which changes once the card is full), `facts` (what it says about itself under a rule) and `footLinks={false}`, since Terms and View page move out from inside the card to the buttons and the row below it. The QR is drawn at the page's scale, 216px, the way the voucher's own page does it, rather than scaled to the column. One line of 224 is not drawn: the card's own rule ("One stamp per visit."). Nothing stores one -- a programme has terms, and those are the row that opens under the card -- so filling it would print the terms twice. A finished card keeps the light size: there is nothing left to scan, so it has no QR and no dates, as 132 draws it. | `224-customer-stamp-card-page-phone`, `225-customer-stamp-card-page-desktop`, `226-customer-stamp-card-page-states` |
| Dashboard | Where a place adds its cover photo: a "Cover photo" section in the Your page editor, between "Your link" and "What's on it". 59 (desktop) shows it with a photo: the wide preview, then Change photo, Move it and Remove. 149 (phone) shows it empty: a dashed box saying "No cover photo yet" with one "Add a photo" button. Both states apply at both sizes. Marked Optional. The photo is shown as it is, with no filter, cropped to the wide strip; "Move it" picks the part that shows. **9 Dec 2026, built:** `components/cover-photo-panel.tsx`. The cover is the first photo, so this writes `business_photos` the way the Photos screen does -- one upload path, one bucket -- and "Remove" takes the photo off the page altogether, which the hint now says out loud. "Move it" is a slider over the live preview that saves `cover_position`, not a second crop: the photo is kept whole, so the same one can be moved again later without being re-uploaded. `coverTooNarrow()` in `lib/business-images.ts` holds the 1600px line by decoding the file, and says how wide the one they chose actually is. The three buttons are `Button variant="onInk" size="sm"`, not the mockup's hand-drawn pills. **11 Dec 2026:** the editor's two columns are equal and fill the width, the same shape the offers page beside it uses (wrap, 32 apart, each wanting 380), over 59's fixed 549 + 380 which left the page 953 wide whatever the screen. The panel read the cover through `storedImage()`, which wants a URL where `storage_path` is a bare path, so it said "No cover photo yet" about a photo the page was drawing; it uses `photoSrc()` like the page. And the preview box is a flex column, so the cover's top margin cannot collapse out through `<main>` and leave the rounded corners sitting above the cream. The cover's desktop height is said as a shape (`lg:aspect-[13/4]`) rather than a fixed 320, which is still 320 in the 1040 column and gives the preview a cover in proportion instead of a slab. "View my page" moved onto the heading's line, where every other page in the dashboard puts its one button. And the page had borrowed `FormPageLoading` -- a light-theme stack of form fields -- so its skeleton is its own now: ink tints, the two equal columns and the panels, landing within 2px of the real page.| `59-dashboard-your-page-editor`, `149-dashboard-your-page-editor-phone` |
| Customer | The footer that goes with that header, on the same pages, and not the marketing footer: an ink band with the logo, one line saying what this is, five links (How it works, Help, Contact, Terms, Privacy) and the year. On an offer's page and a place's page one more line, "Run a business? Claim your free page", which replaces the "on promotello" line a place's page ended with; inside the customer area that line is left out. On a phone inside the customer area it carries extra room at the bottom for the fixed tab bar. Link states are drawn. 203, 205, 207 and 208 show it in place. The mockup draws Help at `/help`, Terms at `/terms` and Privacy at `/privacy`; the built footer uses `/me/help` and `/me/contact` (the customer's own, under `/me`; `/help` and `/contact` are the business ones), `/legal/terms` and `/legal/privacy`, which are where the pages are. **9 Dec 2026:** it carries the Companies Act disclosure, from `lib/legal.ts`, as a quiet line under the year -- 209 does not draw it, and these pages had it until the marketing footer was taken off them **9 Dec 2026:** on a phone the five links sit in one wrapped row with tighter padding, so the footer is about half the height it was. | `209-customer-footer-scenarios.html` |
| Customer | Places you follow (78 phone, 222 desktop, 161 with none). One row a place: its logo in its own colour, its name, `@handle · area`, a "New offer" label when it has a live offer the customer has not grabbed, and under a rule the switch for "Tell me about new offers" -- the same `business_followers.emails_enabled` the list in `/account/emails` writes, so changing one changes the other. No unfollow here; the line under the list says where. **10 Dec 2026, built:** the rows linked to `/@slug` and every one of them was a 404 -- a place's page is at its handle (`20270327090000`), and the customer home's followed-places rows still have the same bug. "New offer" is a live offer they have not grabbed: nothing in the product records what anybody has seen, so it is what there is still to take. A closed or hidden place keeps an ordinary row, as it did. | `78-customer-area-places`, `222-customer-area-places-desktop`, `161-customer-area-places-none-yet` |
| Customer | The customer's stamp cards and places pages with nothing on them: no stamp cards at all, no cards on the go but some finished, and not following anywhere yet. Phone | `159-customer-area-stamp-cards-none-yet.html`, `160-customer-area-stamp-cards-none-on-the-go.html`, `161-customer-area-places-none-yet.html` |
| Customer | The customer area's shared chrome. The bar across the top is `CustomerHeader` now, shared with an offer's page and a place's page (206), so `CustomerNav` is the tabs at the foot of a phone alone: four of them, and no bell — "What's new" is a row in the menu behind the avatar and a lime dot on it says when something is unread. `CustomerFooter` is 82's slim line, desktop only, because the tabs hold the foot of a phone. Both sit in `app/dashboard/layout.tsx`, so every page under it gets them, and on `/notifications` and the customer's own stamp card page. The account area keeps its own rail (136 to 139) | `206`, `75`, `81`, `82-dashboard-footer-desktop.html` |
| Customer | The stamp cards page, built from 76 with 159 and 160 for its empty states: one list of what is on the go, full cards first, no filter buttons. The card swaps its two lines here — the progress sentence headlines and "n of n stamps" sits under it, where the card's own screen (132) headlines the reward — because in a list what you want is which one is closest. `/collecting` and `/ready` redirect to it; `/finished` stays, in the same tile style, visibly done | `76-customer-area-stamp-cards.html`, `159-customer-area-stamp-cards-none-yet.html`, `160-customer-area-stamp-cards-none-on-the-go.html` |
| Customer | `/me`, the page that tells a customer what they get (196 signed out on a phone, 197 signed in on a phone, 198 and 199 the same on a desktop). It carries the customer header (206) and footer (209). Top to bottom: a headline, one button, a stamp card and an offer as pictures, "What you get" (Offers, Stamp cards, Your places, What's new), "How it works" in three steps, and "Quick answers". Signed out, the button is "Sign in": it opens the usual sign-in (Google or an emailed code) and lands on `/dashboard`. Signed in, the page says the same things and the button is "Go to my offers and stamp cards", to `/dashboard`. The logo in the customer header goes to `/me`. Nothing about businesses except the footer's one line. **9 Dec 2026, built:** the two pictures are drawings of the card and the offer, not the components themselves, for the reason `app/(marketing)/home-product-pictures.tsx` gives -- a third copy of that card now exists, and a shared picture is the next move. The button and the line under it are the only part that knows who is reading, so they stream on their own behind a Suspense boundary and the rest of the page is prerendered; while they arrive there is a plain shape the height of both, which is the same answer 206 gives for the circle. The footers 196 to 199 draw are an earlier, slimmer one: 209 is the footer, redrawn on 9 Dec 2026 so its phone band is tighter and its links wrap in one row; every row of it now matches 196-199's, and the footer is taller than they draw only by the company disclosure (83px on a phone, 37px on a desktop). The headline button is `lg`, so its sides are the button system's 30px rather than the 26px drawn here. **9 Dec 2026, the pictures redrawn:** the offer is built like the stamp card -- a Tangerine `#FF9A3D` band, then the body, then a torn-off stub with "Show it when you pay" and the code, a dotted tear line and a notch bitten out of each side in the page's cream. It is a picture, not a control: no lime button, nothing focusable. The stamp card leans -2 and the offer +2, each on a wrapper of its own so the container query still measures an untilted box, with 18px between them and the mockup's padding round the pair. What 196-199 do not draw is the width between them: the cards had no cap there and were 994px wide at 1023px, so the pair now stop growing at 400px at every width, sit centred rather than against the left edge, and stand side by side from 850px -- 400 and 400 and the 18px gap -- until the desktop column takes over at 1024. Neither changes the two widths the mockups draw. | `196-customer-me-signed-out-phone`, `197-customer-me-signed-in-phone`, `198-customer-me-signed-out-desktop`, `199-customer-me-signed-in-desktop` |
| Dashboard | Slim footer for signed-in screens (`AppFooter`): one line on desktop, inside the More tab on a phone | `82-dashboard-footer-desktop.html`, `83-dashboard-footer-phone.html` |
| Dashboard | Account menu at the foot of the sidebar (desktop); top bar, bottom tab bar and account sheet (phone) | `84-dashboard-account-menu-desktop.html`, `85-dashboard-phone-navigation.html`, `86-dashboard-phone-account-menu.html` |
| Dashboard | Sub pages inside each tab: a row of pills under the title (desktop and phone), and a map of which screen lives under which tab | `87-dashboard-sub-pages-desktop.html`, `88-dashboard-navigation-map.html`, `89-dashboard-sub-pages-phone.html`, `90-dashboard-sub-pages-phone-my-page.html` |
| Dashboard | Today for a new shop: setup checklist (desktop, finished state, phone) | `91` to `93` |
| Dashboard | Stamp cards: one on offer with older ones finishing, swapping to a new card, and the three creation steps on a phone | `94-dashboard-stamp-card-home.html`, `95-dashboard-stamp-card-swap.html`, `96` to `98` |
| Dashboard | The stamp card page (`/stamp-card`) in its other states: no card yet, one card on offer with the list of cards customers hold, nothing on offer, and every message that can sit at the top of the page, each with its kind. Desktop and phone. `94` is the same page with one card on offer and older ones finishing | `151-dashboard-stamp-card-no-card-yet.html`, `152-dashboard-stamp-card-one-card.html`, `153-dashboard-stamp-card-nothing-on-offer.html`, `154-dashboard-stamp-card-messages.html`, `155-dashboard-stamp-card-no-card-yet-phone.html`, `156-dashboard-stamp-card-one-card-phone.html` |
| Dashboard | Place chooser at `/business/dashboard`: several places (desktop and phone), and no shop yet | `113-place-chooser-desktop.html`, `114-place-chooser-phone.html`, `115-place-chooser-no-place-yet.html` |
| Dashboard | QR posters, the whole flow: list, what it is for, make it yours, print, point it somewhere else, take it down. These replace `_superseded/65-dashboard-qr-posters.html` | `99-posters-1-list.html`, `100` to `104` |
| Brand | QR code with the new "p." badge in the middle, and the rules for it (`lib/qr.ts`) | `105-qr-code-new-badge.html` |
| Email | Emails the product sends, each shown in light and dark mode: sign-in code, customer voucher, offer is live, month in numbers | `106` to `109` |

### Mockup 70, on autopilot

Built with eight messages where the mockup draws five. The three it
leaves out are the ones that already existed and still had to appear:
welcome for new followers, birthday and bring a friend.

Two panels were rewritten rather than copied. "How they arrive" said
every message goes to customers who said yes and carries a way to
stop it; that is true of the six nudges and wrong about the two stamp
card messages, which go to everyone holding a card, guest cards
included, and carry no unsubscribe because they are the thing
somebody is waiting for. "Keep it rare" asked for the limit to be
confirmed, and it is one nudge per business per day, London time,
with the reward-carrying one going first.

Everything else is the mockup's: the panel, the row, the title, the
bubble with its 14px 14px 14px 4px corner, the 56x30 switch and the
button, all measured and matching.

### Mockup 69, How it's going: what was built differently

At `/business/<id>/how-its-going`. The folder was `analytics`
until the address was made to match the heading; `/analytics`
still redirects, because the monthly report email has been
putting it in inboxes since it was built.

The mockup draws numbers the database could not back, so three
things on it are not what it shows.

**"Window poster" and "Table cards" are one group, Posters.**
`qr_codes` carries a free-text label the business writes and a
poster layout; nothing on it says where a poster was put. Splitting
them would have meant labelling every poster already printed.

**"Instagram bio" starts from 30 November 2026.** The tracker has
sent `bio` since the link-in-bio page was built, but
`record_page_view` whitelisted `qr` and `share` and turned the rest
into `web`. Those visits are recorded as `web` and nothing else
about them survives, so there is no backfill and the section says
so in a line underneath.

**"Tapped something" appears only once there is something in it.**
Taps were not recorded until this page needed them, and a flat zero
between two real numbers reads as a broken funnel rather than a new
measurement.

Also: the hero says "That's offers used and stamps given", without
the mockup's "at your counter" (docs/VOICE.md), and "Came to the
counter" is "Used it". The numbers are not deduplicated per person
-- a stamp belongs to a card, an offer to an account, and a guest
card has no account, so there is no key the two share. "How we
count" says that in as many words.

### Mockup 68, Customers: what was built differently

**The Followers list is not built.** The privacy policy says twice
that a business sees "statistics about their followers, such as how
many there are, but not who they are", and `business_followers` has
exactly one select policy -- the follower's own. The count tile is a
statistic and stays. The "Followers" filter chip is gone with the
list, so the chips are Everyone, Stamp card, Nearly there, Gone
quiet.

**Names are first names, not "Chris P."** The policy says a business
sees a first name, and `staff_redemption_customers` has returned
`split_part(full_name, ' ', 1)` since vouchers were built. An
initial is most of a surname in a small town.

**"Card ending 1234" is for an account holder, not a guest.** The
mockup assumes a nameless guest card; the database will not allow
one -- `stamp_cards_owner_check` wants a token, a name and an
email together. The fallback earns its place for an account holder
who never set a name, which is the common case.

### Mockup 67, Used and stamped: what was built differently

At `/business/<id>/used-and-stamped`, renamed from `/redemptions`,
which still redirects -- a code on the link goes to Home with the
scanner open, `?show=to-use` goes to Offers, anything else to the
record.

**No scanning on it.** The mockup draws the page staff stood at.
Scanning is on Home (mockups 128 to 130) and this is what has
already happened, so the only thing pointing back is one line under
the heading.

**"Who scanned it" is blank for older vouchers.** A stamp has
carried `created_by` since stamp_card_events was built; a voucher only
got `used_by` with this work, and nothing about an older row says
who it was.

**The take-back is not in the mockup**, which leaves a bracketed
placeholder asking whether staff can undo a scan. They can, within
seven days, owners and admins only, and never across a reward
already handed over. It sits under the line it is about rather than
in a column of its own: the mockup's row has four columns and the
name column grows with the offer title, so a fifth had nowhere to
go and pushed the tag and the scanner out of line.

**No "Still to use" filter.** This page only shows what happened.
What has not happened is the count beside each offer.

Mockups 21 to 187 were drawn without the repo to hand. Text in [square brackets], plan features, counts and sample numbers in them are placeholders: take real values from the code (`lib/billing.ts` and the like), and do not ship a claim the product does not do.

## Superseded mockups

Moved to `mockups/_superseded/` on 9 December 2026 so nobody builds from them. The numbers are not reused.

| Old | Use instead |
|---|---|
| `01-dashboard-today` | `128` to `130` (Home with scan), `91` to `93` (setup checklist) |
| `02-business-marketing`, `04-home-page`, `124`, `125` (home v2) | `164`, `165` (home v3) |
| `21-how-it-works`, `126`, `127` (v2) | `166`, `167` (v3) |
| `22-features` | `168`, `169` |
| `37` to `41` (posters) | `145` to `148` |
| `46-customer-voucher` | `200` to `202` |
| `51-customer-stamp-card`, `52-customer-reward-ready` | `132` to `134` |
| `65-dashboard-qr-posters` | `99` to `104` |
| `80-customer-area-you` | The avatar menu in `206`, and the account area, `136` to `139` |
| `162-customer-me-signed-out` | `196` to `199` (`/me`, what you get) |
| `75-customer-area-home`, `81-customer-area-home-desktop` | `227`, `228` (the customer's home, redrawn) |
| `142-place-page-full-design-phone`, `144-place-page-desktop`, `207-place-page-with-header-phone`, `208-place-page-with-header-desktop` | `212`, `213` (a place's page with every section on, the cover photo and the shared cards) |


## "Shop" is not our word for a business

Promotello is for every high-street trade — restaurants, pubs, salons,
gyms and barbers as well as shops. To an owner it is **your place**;
where the name is known, use the name; in billing, legal, settings and
admin it is **business**. The customer tab is **Places**. "At the
counter" is gone: a voucher says **Show it when you pay**.

**This overrides the wording in every mockup in this folder.** They
were drawn before the rule. Copy the look, not the nouns.

`docs/VOICE.md` has the full table and the cases where "shop" stays.

## Known errors in the mockups

Do not copy these.

- **"Stamp card" appears in places.** It is "stamp card", always.
- **Prices, trial lengths and limits are typed in**, and some are wrong ("first month free" for founding members). Use `lib/billing.ts`.
- **Placeholders** such as `[XX] of 50`, `[trial length]`, `[Your business name]`.
- **All names, numbers, menus and hours are sample data.** "Odd Sock Coffee", "Harlow & Finch" and "Fade Room" are invented.
- **The link list on a place's page is a guess.** The real page has `bio_sections`, `bio_links` and fixed kinds; use those.
- **QR codes are decorative patterns.**
- **The address window on the letter is indicative.** Use Stannp's guide.

## Colours

| Name | Value | Use |
|---|---|---|
| Ink | `#151412` | Dark backgrounds, text on light |
| Paper | `#F4F0E6` | Light backgrounds, text on dark |
| Paper, deeper | `#E8E2D3` | Secondary cards on light |
| Panel | `#24221F` | Cards on dark |
| Muted on dark | `#A8A39A`, `#D9D4C8` | Labels and body on dark |
| Muted on light | `#4F4A42`, `#5C574E` | Labels and body on light |
| Lime | `#C8F53C` | Promotello's accent. Always with ink text on it |

Lime is a fill and a highlight. It is never text on a light background and never has white text on it. On dark backgrounds lime text is fine.

Accent colours (ink text on all of them): Lime `#C8F53C`, Coral `#FF6B4A`, Sunshine `#FFD23F`, Mint `#7CE0D3`, Bubblegum `#FF8FC7`, Sky `#6CB8FF`, Lilac `#B79CFF`, Tangerine `#FF9A3D`. The stamp card uses the same eight. The dashboard always uses lime.

## Type and shape

- **Display:** Bricolage Grotesque, weight 800, tight letter spacing (about -0.03em), line height near 0.95 for large headlines. Headlines, big numbers, buttons.
- **Body:** Inter, 400 to 600.
- **Cards:** 22px radius. **Buttons:** pills, at least 44px tall.
- **Offers are tickets:** notched sides and a dashed tear line above the action.
- **Labels:** small capitals on a flat block for status.
- **Tilts:** allowed, used lightly (changed 9 December 2026; a "nothing tilts" rule was in force for part of that day). Pictures of the product, such as a stamp card or an offer, can lean a couple of degrees, and a pair leans opposite ways (-2 and +2 on `/me`, 196–199). Keep it to pictures and labels: text blocks, buttons, forms and whole sections stay straight.
- **No shadows.** Flat fills and, where something needs separating, a 2px ink outline.
- **Stamps:** filled circles for collected, dashed circles for remaining.
- One accent per page. No gradients. No emoji as icons. Text contrast at least 4.5:1.

## Logo

Files in `public/brand/restyle/svg` and `png`. Letters are outlines.

| Role | File | Where |
|---|---|---|
| Primary | `promotello-wordmark-light`, `-dark`, `-ink`, `-paper` | Header, emails, letter |
| Icon | `promotello-icon-dark`, `-lime`, `-round` | Favicon, app icon, profile picture |
| Supporting | `promotello-stamp-ink`, `-paper` | Window stickers, posters |
| Supporting | `promotello-ticket`, `promotello-sticker` | Social posts; tilt when placed |
| Supporting | `promotello-stacked-light`, `-dark` | Square spaces |
| Business side | `promotello-for-business-light`, `-dark` | `/business` pages |

Favicons, app icons and the share image are in `Claude outputs/promotello-brand-assets/website` and `apps`, with a README.

## Voice: "your mate who knows the street"

`docs/VOICE.md` has been rewritten around this (phase 7) and is the rulebook; what is below is the summary and the before-and-after table.

- **Short and spoken.** "Pop in before 11", not "Valid until 11:00".
- **Local and specific.** Real things, British words: cuppa, pop in, on the house.
- **Verbs with a bit of grab.** Grab, nab, pop in, stamp, drop.
- **One wink per screen.** One playful line; the rest plain.
- **Words before numbers.** "12 people grabbed your offer", then the figure.
- **Straight where it matters.** Errors, payments and legal text are plain.
- **Customers get it turned up; owners get it to the point,** always about footfall or money.
- **Avoid:** dated slang, strings of emoji or exclamation marks, "leverage", "solutions", "engage your audience".
- **Fixed words:** "stamp card", "offers".
- **Still true whatever the tone:** numbers come from `lib/billing.ts`, and copy does not claim the product does something it does not do.

| Where | Before | After |
|---|---|---|
| Offer button | Redeem offer | Grab it |
| Offer saved | Offer successfully claimed | It's yours. Show this at the counter. |
| Redeemed | Coupon redeemed | Stamped. Enjoy. |
| Followed | You are now subscribed | You're in. We'll shout when there's something new. |
| Stamp card progress | 5 of 8 visits completed | 3 more and the next one's on the house |
| Empty dashboard | You have no active promotions | Nothing live. Your street's waiting. |
| Create offer | Create promotion | Drop an offer |
| Dashboard headline | Redemptions this week: 12 | 12 people grabbed your offer |
| Quiet week | No activity recorded | Quiet one. Try an offer for your slowest day. |
| Save error | An error occurred | That didn't save. Try again. |
| Marketing headline | Promotion solutions for local businesses | Get the street through your door |
| Pricing headline | Plans and pricing | Free to be found. Pro when it pays. |

## Buttons

Mockup 191. One component, `components/ui/button.tsx`, and nothing else.
There were 316 Buttons and 88 links hand-styled to look like one, in
eight different heights, two faces and four weights. The heights were the
tell: 32, 44, 46, 48, 50, 52, 54 and 56 pixels, all of them somebody's
idea of the house button.

### Pick by the surface, then by the job

| Surface | The one thing asked for | The second choice | A way out | Deletes |
| --- | --- | --- | --- | --- |
| **ink** — the dashboard, dark bands, over a photo | `primary` (lime) | `onInk` | `quietOnInk` | `danger` |
| **cream** — admin, the customer area, account | `ink` | `outline` (`soft` on a place's page) | `quiet` | `danger` |
| **lime, or a place's own colour** | `ink` | `outline` | `quiet` | `danger` |

`paper` is the fourth on ink: a cream fill for a press inside a dark card
where lime would be the second lime on one screen.

`soft` is the sixth: a `#E7E2D6` fill for the second choice on a place's
own page (212, 213), where Follow and Directions are a pair of equal
halves and the page is already carrying the place's colour in its cards.
A row of outlined pills under somebody's name reads as a form. It is not
in 191, which was drawn before the place page was, and the sheet should
pick it up.

`chipOnInk` is the fifth: a solid dark-grey fill for a jump to a section
further down the same page, the row of them under a heading on /features
and /how-it-works. It is filled rather than outlined so a row of eight
reads as one block instead of eight buttons competing with the words
around them. It is not a second choice and never finishes anything -- a
chip that does something belongs to one of the four above.

**One `primary` per screen.** It is the thing the page is asking for. A
screen with two is a screen that has not decided.

### Sizes

| | height | padding | face | notes |
| --- | --- | --- | --- | --- |
| `sm` | 44px | 18px | Inter 600, 15px | the only size in the body face |
| `md` *(default)* | 52px | 26px | Bricolage 800, 17px | |
| `lg` | 60px | 30px | Bricolage 800, 18px | a hero, or what finishes a form |
| `icon-sm` / `icon` | 44 / 52px | square | | nothing smaller than 44 |

`block` makes it full width. `busy` puts a spinner before the words,
marks it `aria-busy` and stops it answering, so the same form cannot be
sent twice.

### A link that looks like a button

The same component, rendering the link:

```tsx
<Button variant="ink" render={<Link href="/x" />} nativeButton={false}>
    See my page
</Button>
```

A real `<a>` reaches the page, so prefetch, middle-click and right-click
all still work. There are no hand-styled pill links.

### What never happens

- **No colour, height, padding, font, border or radius in a Button's
  `className`.** Those belong to the variant and the size. Layout —
  margin, width in somebody else's grid — is still the caller's.
- **No new variant without a mockup.**
- **Nothing under 44px.**
- **No `link` variant.** A link in a sentence is a plain underlined link
  in the text colour, not a button wearing a different shape.

`tests/unit/the-buttons-are-one-component.test.ts` fails the build on any
of it. Its allow-list is short and every entry says why it is there:
tabs, chips, radio groups, the nav, a carousel's arrows over a
photograph, and the drawings of the product. Each of those carries a
selected or unread state that no variant expresses -- putting them
through `Button` would mean a ternary at every call site, which is the
thing the test exists to stop.

## Fields

Every form in the business dashboard uses one field, defined once in
`components/dark-field.tsx` (mockups 243, 244, 245): fill `#2E2B27`,
a 2px `#8C877D` outline, 14px corners, at least 52px tall, 16px
`#F4F0E6` text, `#A8A39A` placeholder.

- The cursor turns the outline lime (`#C8F53C`). **No ring, no glow,
  no shadow** -- 245 says so, and a unit test fails the build if one
  appears.
- Something wrong turns it coral (`#FF6B4A`), with `aria-invalid` and
  the message tied to the field by `aria-describedby`.
- A field nobody may change goes dashed and dims to 0.75.
- `color-scheme: dark` is part of the field, not an extra. It is what
  the browser draws its own parts from: the calendar button on a date,
  the clock on a time, the spinner on a number, the list a select
  drops down. Without it they come out of the light theme -- black
  icons on a dark field. A checkbox or radio drawn outside the field
  needs it said on the input itself (the team roles, the private
  address tick box).
- A longer answer is at least 104px and grows by the handle; a list
  draws its own chevron rather than the browser's -- 20px, 18px from
  the edge, which is the same inset as the text. 245 draws it at 18px
  and 16: that put the chevron nearer the edge than anything else in
  the field, so it read as stuck against the corner.

Measured on `#2E2B27`: typed text 12.38:1, placeholder 5.61:1, the
lime outline 11.12:1. The `#8C877D` outline is 3.94:1 on the field,
4.44:1 on a panel and 5.15:1 on the shell -- above the 3:1 a boundary
needs on all three.

`Input` and `Textarea` in `components/ui` stay light. They are shared
with sign-in, the customer side, admin and the setup flow's paper
cards, so a dashboard form passes `FIELD` or `AREA` in rather than
the primitive being changed. The cream dashboard pages -- Description,
Address, Logo, Opening hours, Events -- keep the light field;
`components/dashboard-surface.tsx` is the list of which pages are
dark.

Never write a field style in a page. It was written five times
before this (profile-form-parts, the page editor, the poster
designer, the new-card steps, and a second dark one inside
location-fields), and twice more as wrappers of descendant selectors
that repainted `LocationFields` and the reward fields from outside.
Those wrappers also reached a checkbox and stretched it into a 52px
tick box the width of the panel. A unit test fails the build on any
of it.

### Two places the build does not follow 245

- **The error message has no "!" mark, and is `#E03131`, not
  `#FF8F75`.** Messages are only ever `Alert` or `AlertFieldError`,
  and that component deliberately has no badge and one colour that
  works on ink and on cream -- a two-colour version had to be told
  which surface it was on, which is what went wrong before. The words
  carry the meaning, so nothing rests on colour alone either way.
- **"Your colour" is labelled pills, not 243's round swatches.** A
  swatch with no name is a colour nobody can say out loud.
- **The chevron is 20px at 18px in, not 18px at 16.** See above.

## An offer's photo

The photo field on the new offer and edit offer forms is
`components/offer-image-field.tsx`, drawn from mockup 246. One dashed
target the whole of which is the button, the chosen photo full width
at 16 to 10, and "Line it up" as a dark dialog -- a centred box on a
computer, a sheet from the bottom on a phone.

It is built beside `ImagePicker`, not as a fourth shape inside it.
That component already carries three (`surface`, `modal`, `bare`) for
six callers -- the setup flow, the photos page, the cover photo, the
category image and two admin screens -- and 246 shares almost no
markup with any of them. What is shared is the work: `imageFileError`,
`IMAGE_ACCEPT`, `cropImage` and `ImageCropper` itself.

`ImageCropper` gained one prop, `bare`, which gives the dragging
surface and nothing else -- no zoom row, no hint, no cream box -- so
the dialog can draw 246's own frame and slider. It is off by default,
and the two screens already using the cropper render exactly as they
did.

One word throughout: **photo**. The field never says image or device.
`imageFileError` still says "image" and is shared with the logo, the
cover photo, the category image and admin, so the wording is turned
over inside this field rather than in everybody's copy.

### Three places the build does not follow 246

- **The three actions are the Button component**, so "Line it up" and
  "Change photo" are `onInk` at 44px rather than 246's 46px pills, and
  **"Remove" is `quietOnInk` rather than underlined text**. Every
  button is one component and a unit test enforces it; a hand-drawn
  pill is the thing that rule exists to stop.
- **Focus is the Button's own cream outline**, not lime, for the same
  reason: a colour in a Button's className is what the rules forbid.
  The dashed box and the zoom slider are not buttons, so they do show
  the lime outline.
- **The error message has no "!" mark.** Same reason as the dark
  field: messages are `AlertFieldError`, which has no badge and one
  colour on purpose.

### A thumbnail, not the photo twice

Changed 11 December 2026, with the mockup. The chosen photo was drawn
full width at 16 to 10, which was right while the field was the only
place it appeared. Now the offer card in the preview shows it at full
size, so the field draws it as a thumbnail in a solid box instead --
144px wide, 112px on a phone -- with "Photo added" beside it and the
three buttons under them. Every value is 246's.

The line beside it says where the photo went, and that depends on the
layout: the editor's two columns wrap when the row has less than 768px
for them (420 + 320 + the 28px gap), and the preview then sits about
two screens below the field rather than beside it -- 1738px below at
390px wide, 1307px at 768px. The dashboard's own sidebar opens at `lg`
and takes the row back under 768px, so a 1040px laptop wraps where a
1000px one does not. No breakpoint says that, so the shell's row is a
`@container` and the field asks it: "It's on your offer card in the
preview." where it is beside the form, "It's on your offer card,
further down." where it is not.

Fixed with it: the cursor came back from the dialog on Escape and on
"Choose another" but not from **"Use this photo"**, which left it on
the body. `closeDialog` restored it and `useThisPhoto` did not. One
place does it now, in an effect keyed on the dialog closing, because
the button it hands the cursor to may not be on the page yet at that
moment -- choosing the first photo draws the chosen state for the
first time and the dashed box it was pressed from is gone.

### The photo on the preview's card

Added 11 December 2026. The editor's preview says "How customers will
see it" and was drawing a card with no photograph on it, while the
offer's own page (203/205) puts the photo above the band. `OfferCard`
took one optional prop, `photo`, drawn as the first thing inside
`CardShell` so the card's own corners clip it. 214 draws no photograph,
so no other caller passes one and a list, a place's page and `/me` are
untouched.

It is the photo the field is showing: `onChange` already handed the
object URL over with the file, so nothing is uploaded until Publish or
Save and there is only ever one URL for a chosen photo. On the edit
form a saved `image_url` is the fallback, and Remove takes it off the
card as well as out of the field.

**One mismatch, left alone:** the field crops at **16 to 10**, which is
246, and both the card and the offer's own page draw the photo at
**16 to 9** and crop it to fill. So a sliver off the top and bottom of
what was lined up is not shown. The preview is now wrong in exactly the
way the real page is, which is the point of a preview; making them
agree means changing one of the two numbers, and that is a decision for
246 or for the page, not for the preview.

## Messages

Every message a person reads is one of five kinds, drawn by
`components/ui/alert.tsx` (docs/restyle/mockups/131). The component
renders the icon and the word -- Info, Done, Heads up, Problem, Plan
-- so no page supplies them, and so the meaning never rests on colour
alone.

### Choosing the kind

- **error** -- an action failed, input is invalid, or something is
  blocked and cannot proceed.
- **success** -- an action just worked. Shown once.
- **warning** -- a state that is off, limited or about to cause
  trouble, which the user can fix: a closed business, an offer
  ending, something they paused, details missing that stop something
  working.
- **plan** -- caused by the plan, or fixed by upgrading: a limit
  reached, paused by the plan, a feature on a higher plan. Always
  with one button to billing or pricing.
- **info** -- everything else worth saying. If it is not worth
  saying, do not say it.
- A mistake in **one field** becomes an `AlertFieldError` under that
  field, not a banner at the top of the form.

### One real example of each

| kind | where |
|---|---|
| info | `app/(business)/.../[businessId]/page.tsx` -- the page is not live yet |
| success | `app/(business)/.../offers/page.tsx` -- an offer saved |
| warning | `app/(business)/.../[businessId]/page.tsx` -- this business is closed |
| error | `app/(business)/.../automations/page.tsx` -- that didn't save |
| plan | `app/(business)/.../offers/page.tsx` -- an offer is paused on Free |

### The rules around them

- **One message per event.** The same thing happening twice on one
  screen is one message.
- **At most one plan message per page.** If two apply, show the more
  urgent.
- **Success goes on the next navigation**, and can be dismissed.
  **Never auto-hide an error.**
- **Never style a message by hand.** No `bg-`, `text-` or `border-`
  colour on an Alert, and no hand-rolled coloured box doing an
  Alert's job. A test fails the build for both.
- **A message's button is `AlertAction`**, never a `Button` with
  colours on it. The pill takes its colours from the kind it sits in,
  and the kinds are not all light: `info` is a dark panel, so an ink
  pill on it is invisible, and so is ink body text. Put the words in
  `AlertDescription` and the link in `AlertAction` and both are
  already right. Mockup 154 draws every kind with its pill.
- **No arrow on it.** The pill is 44px with 15px/600 words and
  nothing else; 154 draws no icon in any of them.
- **A message keeps its icon.** The one exception is `mark={false}`,
  which drops the disc and keeps the word: mockup 138's blocker panel
  on the delete page, where the message is a heading over a list of
  things to go and do rather than a line to glance at. Note that 154
  draws the disc on the same five kinds, so the two mockups disagree
  about it; that panel is the only place in the app that opts out.
