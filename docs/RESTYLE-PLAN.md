# Implementation plan: the Promotello restyle and one-page work

Version 4, 25 Nov 2026. Version 2 followed the Phase 0 audit of the real repo (`claude/phase-0-audit.md`). Versions 3 and 4 record Harry's decisions of 25 Nov (21:02 and 21:09) and the state of Phase 1a.

For Claude Code in the promotello repo. Read `docs/restyle/DESIGN.md` alongside this. Files named `claude/...` (the audit and the older briefs) live in the Promotello project on claude.ai, not in this repo; what matters from them is folded into this plan and into `docs/restyle/DESIGN.md`, so do not go looking for them.

## How to work

- **The repo's own rules come first:** `CLAUDE.md`, `AGENTS.md` (this Next.js version differs from older ones; read its bundled docs), `docs/MULTI-CITY.md`, `docs/ENVIRONMENTS.md`, `docs/ROADMAP.md`. `docs/VOICE.md` was rewritten in phase 7 and is the rulebook again.
- **Where a 25 Nov brief disagrees with the audit or the repo on what exists, the repo is right.** The audit lists the known disagreements.
- **Extend what exists.** Handles, bio pages, accent colours, setup steps, suspension, email signature and generated social images are already built. Do not build parallel versions.
- **One phase at a time, one branch and pull request per phase.**
- **The site is live and outreach has started.** Preview links (`/business/preview/<name>-<token>`), `/q/<code>` poster links, every handle and every old slug must keep resolving.
- **Migrations:** local first with `npm run db:reset`; live only through `npm run db:ship`. Never type `--remote` on a reset.
- **Prices, trial lengths, limits and founding places** come from `lib/billing.ts` and `lib/founding-places.ts`. Never type them. Do not change billing.
- **`npm run lint` and `npm run test:unit` pass** at the end of every phase. Copy and colour changes will break tests that assert on them; update those tests in the same pull request, and run `npm run test:e2e` for any phase that changes a page customers or businesses use.
- **Stop and ask** at every "Decision" and before removing any feature.

## Source documents

| Doc (in the Promotello project, under `claude/`) | Holds | Trust |
|---|---|---|
| `phase-0-audit.md` | What the repo has, and where the briefs are wrong | Current |
| `design-restyle-brief.md` | New colours, fonts, shapes, page designs, logo set, "mate" voice | Current, except its trial lengths and its "never stamp card" rule |
| `reserved-handles-brief.md` | Longer reserved list | List is usable. Its format rules are wrong: handles use hyphens, not underscores |
| `social-post-templates.md` | Six Instagram post layouts | Current as design. The repo already generates post and story images |
| `outreach-email-brief.md`, `stannp-letter-brief.md` | Older outreach wording | Check against `lib/preview-email.ts`, which has moved on since |

## Page designs

In the repo at `docs/restyle/`. Read `docs/restyle/DESIGN.md` before any phase from 1b on: it has the colours, type, shapes, logo roles, the voice, a table of which design file goes with which phase, and a list of known errors in the mockups. The designs are plain HTML files in `docs/restyle/mockups/` that open in a browser; compare the running site against them side by side. Two interactive ones (accent picker; setup and dashboard flow) are in `docs/restyle/mockups/source/` and are read as markup.

The same designs on a canvas, for Harry: https://claude.ai/artifact/8uRaSZWjUcsLWwGETEM3Ja (private; Claude Code cannot open it).

Files added to the repo on 25 Nov, untracked: `public/brand/restyle/` (new logos, SVG and PNG), `lib/reserved-handles.ts` (proposal, not wired in), `Claude outputs/promotello-brand-assets/` (favicons, app icons, share image, social files, README).

## What is decided

1. **The bold look, now.** Ink `#151412`, paper `#F4F0E6`, lime `#C8F53C`, Bricolage Grotesque for display, Inter for body, tickets and stickers as shapes. The restyle starts now and does not wait for the roadmap gate.
2. **One page per business, at `/@handle`.** The business page at `/businesses/<slug>` is retired and redirects permanently to the handle. Handles are free on every plan.
3. **New accent colours.** Businesses choose from the eight bright colours: Lime `#C8F53C`, Coral `#FF6B4A`, Sunshine `#FFD23F`, Mint `#7CE0D3`, Bubblegum `#FF8FC7`, Sky `#6CB8FF`, Lilac `#B79CFF`, Tangerine `#FF9A3D`. They replace the six dark ones.
4. **The directory stops being the first thing a visitor meets.**
5. **The "mate" voice overrides `docs/VOICE.md`.** Its tone and its wording rules go, including: never "at the till", "local" not "independent", sentence-case headings and no place names for reasons of style. Done in phase 7: `docs/VOICE.md` now holds the mate voice. One change on the way through — "never at the till" survived as a rule about what is true rather than one about taste, because there is still no till integration and copy may not claim otherwise. Two things stay because they are how the code works, not how it sounds: numbers come from `lib/billing.ts` (a unit test fails otherwise), and copy does not claim the product does something it does not do. `docs/MULTI-CITY.md` still governs how pages are built per city.
6. **"Stamp card", always.** Never "loyalty card". This reverses the rule in `design-restyle-brief.md` and renames the dashboard's "Loyalty card".
7. **The home page becomes the business-led page.** The directory is retired from view but kept in the code for later: Explore, Offers, Businesses, Categories and Events listings.
8. **The reserved handle list is extended** to the longer list.
9. **Setup gains a handle step and a colour step.**
10. Photo-backed Instagram posts with text and logo are the social direction.
11. All nine logo variations are adopted.
12. **Every colour switches to the new set, with nothing kept for existing choices.** No business is live yet; everything in the database is demo data. Any stored dark accent moves to lime, and the stamp card uses the same eight bright colours as the page.
13. **Single offer pages stay reachable** from a place's page so offers can still be claimed. Only the listings are hidden.

## Decisions still open

| | Decision | Blocks |
|---|---|---|
| L | The grouping of the 14 dashboard items under five tabs | Phase 6 |
| M | Terms of service wording for handle removal, after a solicitor's review | Phase 8 |

## Phase 0: audit

Done. See `claude/phase-0-audit.md`. Still unread and worth reading before the phase that touches them: the rest of `docs/ROADMAP.md`, `docs/MULTI-CITY.md`, `docs/LAUNCH-FUNNEL.md`, `docs/OUTREACH.md`, the dashboard screens, the setup flow, the admin area and the email templates.

## Phase 1: foundations

**Status, 25 Nov:** 1a is done on branch `feat/name-the-brand-colours`, uncommitted, for Harry to review. 2,529 typed colours in class names across 230 files now use `brand-ink`, `brand-accent` and `brand-paper`; 21 more files (emails, QR codes, story images, drawn illustrations) read `lib/brand.ts`; `app/globals.css` rules read the `--promotello-*` variables; a new unit test keeps CSS and code in step. 612 unit tests pass and lint passes on the hand-changed files. Not run: the build, the dev server and the end-to-end tests. **Groundwork for 1b, also done and uncommitted on the same branch, still with no visible change:** two more names, `brand-on-accent` (text on a solid accent fill, white today) and `brand-accent-text` (the accent used as text, border or ring, coral today). 55 `text-white` on accent buttons and 388 accent text, border and ring classes across 159 files now use them. This is what lets the accent become lime, which white text and coral-style links cannot sit on. 12 solid accent fills have their text colour set elsewhere and need checking by eye. A patch of 1a alone is saved at `Claude outputs/phase-1a-name-the-brand-colours.patch`.

**The switch itself (1b) is then small:** in `app/globals.css` set `--promotello-ink: #151412`, `--promotello-cream: #f4f0e6`, `--promotello-coral: #c8f53c`, `--promotello-on-accent: #151412`, and `--promotello-accent-text` to ink by default and lime inside dark sections (for example `.bg-brand-ink { --promotello-accent-text: var(--promotello-coral); }`); match `lib/brand.ts`; then go through the pages by eye, since no rule can know every background.

Left for 1b because they are the old colours in other forms: `lib/email-signature.ts` (mirrored by `marketing/email/signature.html`), 12 `rgba(23,35,59,…)` shadows, 7 coral tints (`#FFF4EE`, `#FFD9D1`), the palettes in `lib/bio-sections.ts`, `lib/cover-colours.ts` and `lib/loyalty-design.ts`, and the files under `marketing/`.

The old colours are typed into class names about 2,600 times across roughly 250 files, so this is done in two pull requests.

**1a. Name the colours, change nothing.**
- Add named tokens to the `@theme` block in `app/globals.css` for the three brand colours and map them to the current values.
- Replace typed `#17233B`, `#FF593F` and `#FFF8F0` in class names with the tokens, by script, then by hand for inline styles, emails and generated images.
- Leave data-driven colours alone: `bio_accent`, loyalty card colours, `lib/cover-colours.ts`.
- Done when the site looks identical, the tests pass, and a search finds the old hex values only in the token definitions and in data.

**1b. Switch the look.**
- Change token values to the new palette; add Bricolage Grotesque through `next/font` as the heading font and Inter as the body font.
- Check contrast wherever navy text sat on cream and coral was a button: lime needs dark text, coral took white.
- Wire in the new logo, favicon, app icons and share image (the repo has `app/favicon.ico`, `public/favicon.svg`, `public/icons/`, `public/site.webmanifest` and a generated `app/opengraph-image.tsx`; replace like for like).
- Build the shared shapes once: ticket, sticker, pill button, number tile.
- Emails, posters, the sales pack, the letter, generated covers and post and story images each need a look, since they carry the brand outside the site.

## Phase 2: one page at `/@handle`

- A migration that replaces the array in `handle_is_reserved()` with the longer list from `lib/reserved-handles.ts`. First run every row of `business_handles` through the new list and report any existing handle that would now be reserved. Then delete `lib/reserved-handles.ts` or turn it into the test fixture.
- Review-held names (chains) need a home: a second function or a flag for admin approval.
- **Retire `/businesses/<slug>`:**
  - Make the bio page show everything the business page shows, below the buttons, without losing the arrangement in `bio_sections`. List what the 1,181-line business page has that the bio page lacks before starting, and ask about anything that would be dropped.
  - Flip the canonical tag (the bio page currently points at the business page).
  - Redirect `/businesses/<slug>` and its old forms to `/@handle` in `proxy.ts`, permanently.
  - Update `businessPath()` (21 files call it) and the database functions that return `/businesses/...` paths, including `record_qr_scan()` and its `#loyalty-…` anchors.
  - Update `app/sitemap.ts`, directory cards, category and explore pages, offer pages, and the `post-image` and `story-image` routes.
  - Page title, description and structured data carry the name, area and city, since the address no longer does.
- Done when every old address type lands on the right `/@handle` page, tests cover the redirects, and nothing public links to `/businesses/<slug>`.

## Phase 3: the place's page in the new look

- Restyle `app/bio/[handle]/page.tsx` to the "Example business page" and "How a shop's logo shows" mockups, keeping `bio_sections`, `bio_links`, `bio_taps` and the one-tap claim working.
- Replace `BIO_ACCENTS` in `lib/bio-sections.ts` with the eight bright colours. Coral is stored as null today; null becomes lime. `inkOn()` already picks dark or light text by brightness; all eight need dark text.
- Logo badge: fit, never crop; initials when there is no logo. Check what the existing logo and generated-cover code already does before adding anything.
- Add a "Report this page" link (used in Phase 8).

## Phase 4: home page and navigation

- Retire the directory from view: Explore, Offers, Businesses, Categories and Events listings come out of the header, the footer, the home page and the sitemap, and their routes are switched off behind one setting (suggested: a constant in `lib/features.ts`, like `EVENTS_ENABLED`). Keep all the code and data so it can be switched back on.
- While hidden, those addresses should send visitors to the home page, not show an error.
- Home page: the business-led page from the "Home page (pre-launch)" mockup, with a customer sign-up line. Follow `docs/MULTI-CITY.md` on naming places.
- The business marketing page was re-pitched in commit `67205a7`; restyle it and bring its wording into the mate voice without losing its argument.
- Pricing shows what `lib/billing.ts` says: Free with 1 live offer, Pro, Growth, founding terms.

## Phase 5: setup flow

- The flow exists: register, new business, then six steps in `lib/setup-steps.ts` (logo, description, address, hours, cover, offer).
- Restyle it to the prototype. Add a handle step (a handle is already made automatically from the name; this lets them change it) and a colour step with the eight bright colours.
- Keep the claimed-preview path pre-filled.

## Phase 6: dashboard

- Today's 14 navigation items stay as features. Regroup them under five destinations, proposed: Today (Overview); Offers (Offers, Redemptions, Events); Customers (Stamp card, Automations, Analytics); My page (Bio link, Business profile, Photos, QR posters); More (Team, Settings, Billing). **Decision:** confirm the grouping.
- Bottom tabs on phones (`components/business-mobile-nav.tsx`), rail on wider screens (`components/business-sidebar-nav.tsx`).
- Overview: headline in words, live offer as a ticket, setup checklist from `lib/setup-steps.ts`.

## Phase 7: words, emails, letter, social images

- Rewrite `docs/VOICE.md` first as the mate voice, keeping the two rules in "What is decided", item 5, then change copy to match it. "Stamp card" everywhere. It stays the single rulebook, and `CLAUDE.md` keeps pointing at it.
- Outreach wording lives in `lib/preview-email.ts`; bring it into the mate voice without losing its argument.
- Restyle the letter, transactional emails and the email signature (`lib/email-signature.ts`).
- Bring the generated post and story images in line with `claude/social-post-templates.md`.

## Phase 8: handle misuse

- Suspension, reasons and the audit log exist. Add: an admin action to change or release a handle, the reports list fed by "Report this page", and manual approval for chain names.
- **Decision:** terms of service wording for handle removal, checked by a solicitor before it goes live.

## Later

- A second, calmer page style for restaurants and traditional shops.
- Pro extras around the page: remove the footer credit, verified tick, custom domain.
- Bringing directory links back street by street once a street reaches the gate.
- Stannp letters through their API.
