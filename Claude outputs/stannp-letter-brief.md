# Brief: printable follow-up letter per preview (for Stannp)

Paste this into Claude Code in the promotello repo as the task.

## Goal

From an admin preview, generate a finished A4 letter PDF for that one business, which I upload to Stannp. The letter is the follow-up for businesses that were emailed 14 or more days ago and have not claimed, replied or declined. It also covers businesses we cannot email at all (sole traders).

## What to build

1. **A print view at `/admin/previews/[businessId]/letter`**, admin only, laid out as A4 with print CSS so "Save as PDF" in the browser gives the file. Follow the pattern already used by `app/sales-pack/[businessId]` and the QR posters.
2. **A "Letter due" marker on the previews list**: status `sent`, `contacted_at` at least 14 days ago, `claimed_at` null. Put the rule in a pure function with unit tests.
3. **A `letter_sent_at` column on `business_previews`** and a "Mark letter sent" action, so a business is not posted twice. Read `docs/ENVIRONMENTS.md` first; the migration runs on the local copy before anything else.
4. **A CSV export of due letters** with business name, address lines and postcode, in case Stannp wants the recipient list separately from the PDFs.

## The letter

Two sides of one A4 sheet.

**Front (the personal letter)**
- Logo top left (`public/brand/promotello-horizontal-primary.svg`), `promotello.com/business` top right.
- Address window area top left, left completely blank: Stannp prints the address there itself. Take the exact clear zone from Stannp's "A4 Letter" design guide (stannp.com/uk/support) and keep it as named constants. Do not guess the measurements.
- Top right panel: QR code to the preview link, labelled "Scan to see your page". Build the link with `previewLink()` and `absoluteUrl()`; build the QR with `lib/qr.ts`. Add `?via=letter` (or the existing equivalent) so letter scans can be told apart from email clicks.
- Headline: "Your Promotello page is waiting, {business name}", name in coral.
- Four short paragraphs, then sign-off, then a P.S. carrying the founding offer.
- Footer: `companyDisclosure()` from `lib/legal.ts`.

**Back (how it works, mostly pictures)**
- A phone frame showing their real preview page (cover image, logo, name, sample offer), drawn from the same data the preview page uses.
- A stamp card drawn from `sample_reward` and `sample_stamps`, and the offer from `sample_offer`. If a preview has none, leave that block out.
- Three steps: window poster, customer claims on their phone, stamp card brings them back.

## Wording

- Reuse the argument and order of `outreachMessage()` in `app/admin/previews/preview-shared.ts`. Add an `outreachLetter()` beside it so the words live in one place.
- Prices, trial length and founding limit come from `lib/billing.ts`; places left from `lib/founding-places.ts`. Never type a price into the letter.
- Two differences from the email:
  - Do not say "here in {town}". Say "for {town}'s local businesses".
  - The opt-out is "email me and I'll take it down", since nobody can reply to paper.
- Mention that I emailed them first, in one clause, only when `contacted_at` is set.

## Design

- Brand colours `#17233B`, `#FFF8F0`, `#FF593F`; Plus Jakarta Sans.
- Printed body text at least 12pt, dark on white. Colour in flat blocks, no large dark floods.
- Keep 15mm clear inside every edge. Nothing may overflow onto a third page; long business names must wrap without pushing content off the sheet.

## Checks

- `npm run lint` and `npm run test:unit` pass.
- Print a letter for a preview with a long name and one with no sample offer, and confirm each is exactly two pages.

## Later, not now

Stannp has an API that can post a letter from a PDF. Once the manual upload has been done a few times, look at sending straight from the admin screen. Check Stannp's current API docs before building.
