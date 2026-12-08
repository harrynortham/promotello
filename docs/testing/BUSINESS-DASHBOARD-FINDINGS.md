# Business dashboard test run — findings to fix

Raised while walking `BUSINESS-DASHBOARD-TEST-RUN.md` on 4 December 2026,
against the local database with a fresh account (`owner+run1@example.com`,
business "Harbour Grind Test").

Two kinds of entry, kept apart on purpose:

- **Fix the app** — something a customer or a business would meet.
- **Fix the script** — the test run describes a screen that has moved,
  so the row needs rewriting rather than the code.

---

## Fix the app

### A1. The setup flow is two products — steps 1–2 new, 3+ old

Known and deliberate, recorded as `setup-flow-rebuild-seam` and started
3 December: steps 1 and 2 are the new dark full-screen flow, step 3
onward still renders the old cream `SetupShell`. Pressing "Carry on"
from step 2 drops out of one design into the other. Nothing is broken;
it reads as two products in one sitting, which is what somebody signing
up sees on their first five minutes.

The rebuild to mockups 172–187 is unfinished. This is the one thing on
the list a new business cannot miss.

### A2. ~~Clearing your handle gives you a worse one~~ — WRONG, withdrawn

Raised, then checked properly and withdrawn. The handle lives in
`business_handles`, not in `businesses.slug`: after clearing the box and
pressing Carry on, the row still reads `harbourgrindtest`, current. The
`harbour-grind-test-k8anp6` I pointed at is the directory slug, which is
a different thing and was never the link.

What is left is mild and by design: clearing the box and carrying on
keeps the suggested handle and says nothing. `actions.ts` says the
handle and colour steps "cannot be failed", so there is nothing to fix
unless the silence itself is wrong.

### A3. A handle mistake is shown twice, in two places — FIXED

Submitting `admin` draws both:

- under the field: "That handle is reserved."
- and a banner: "PROBLEM / That link isn't free / That handle is reserved."

Same for a badly formed handle ("A handle is 3 to 30 characters…").
CLAUDE.md: a mistake in one field goes under that field, not in a
banner. One of the two should go, and by that rule it is the banner.

### A4. The wrong sign-in code is a banner, not a field error — FIXED

`/business/register`, step 1.5: a wrong code draws "PROBLEM / Unable to
sign you in / That code is wrong or has expired." as an Alert. The code
is one field and the mistake is in it.

Arguable — it is a server-side auth failure rather than a validation
mistake — but worth deciding deliberately rather than by accident, since
the same screen puts "Enter your email address." under its field.

### A5. Handles are only checked on submit — PART FIXED

Typing `Harbour Grind` now cleans to `harbourgrind` as you type and
says "A link has no spaces. Use a hyphen instead." under the field. What
is still only checked on submit is whether a well-formed handle is free
or reserved — `admin` looks fine until you press Carry on.

Was: typing `Harbour Grind` or `admin` into the handle box showed nothing
while you typed. The reserved and the malformed are both caught, but only
after Carry on. The box sits under "It's yours", which reads as a claim
that it is free.

### A6. ~~Only Google under "Continue with"~~ — expected

Apple is not built yet. Not a finding.

### A7. The old step's markup lingers after Carry on

Immediately after submitting step 1, the step 2 screen still held the
step 1 fields (`businessName`, the kind radios) and a button reading
"Saving…". A reload cleared it. Seen once, not yet reproduced — worth a
look when the flow is finished, since a stuck "Saving…" is the kind of
thing somebody presses twice.

---

## Fix the script

### S1. 2.6 — there is no "Tell us in a few words"

The script expects a free-text box with a two-character minimum when
"Something else" is chosen. What exists is a category dropdown: "Which
one? → Choose a category", listing Cafés & coffee, Bakeries,
Restaurants and the rest. The behaviour is right — submitting without
choosing draws "Choose a category." under the field — so the row needs
rewriting.

### S2. 3.1 — there is no progress list

The script expects "a progress list naming the steps" beside step 1.
What exists is "Step 2 of 5" in the header, and the step names appear
later, on the hub after step 2 ("2 of 6 done", with Your link, Your
colour, Logo, About you, Where you are, First offer).

Note the two counts disagree: the header says 5 steps, the hub says 6.

### S3. Section 3 describes a wizard; what exists is a wizard then a hub

The script walks steps in order. The flow is two full-screen steps and
then a hub you pick from. Rows 3.5 to 3.19 need re-pointing at the hub,
and this is tangled with A1 — worth rewriting once the rebuild lands
rather than twice.

### S4. 1.9 — the legal links are `/legal/*`

Not `/terms` and `/privacy`. Both load and are correct; only the
script's paths were guesses.

---

## Checked and fine

- Registration: validation under each field, the busy label "Sending
  your code…", the code screen, the one-minute cooldown on a second
  request, a wrong code refused, the real code signing in.
- A signed-in visit to `/business/register` goes to the dashboard.
- `/legal/terms` and `/legal/privacy` both 200.
- Add your business: both field errors, the preview card following the
  name as it is typed, the kind label changing with each choice, and
  "Something else" revealing its sub-choice.
- The eight colour swatches all carry an accessible name (Lime, Coral,
  Sunshine, Mint, Bubblegum, Sky, Lilac, Tangerine).
- No "loyalty" anywhere on the screens visited. No console errors.

---

# Run 2 — 8 December 2026

Driven in a real Chrome over its debugging port, signed in as the
sample owner on Harbour Grind. Every screen also measured for: buttons
under 44px, text under 4.5:1 against its real composited background,
"loyalty", broken images, sideways overflow.

## Fixed during the run

- **31 buttons under 44px on the My page tab**, none of them the Button
  component: `page-editor.tsx` had its own `PILL` (42px), `GO` (42px)
  and `NUDGE` (30 by 36) vocabulary. All on the component now, and the
  buttons test was widened to read raw `<button>` elements, which it
  never had. It then found "Mark as read" twice in the admin, three
  pills in Take it back, and "Remove" on the page editor.
- **`(optional)` beside Area on Business profile** was `text-brand-ink/60`
  on the ink card: 1.10:1. The card now tells `LocationFields` it is
  dark.
- **"Sign out" in the account rail** was 23px tall.

## Section 6 — Offers

| ID | Result | What I saw |
| --- | --- | --- |
| 6.1 | Pass | Live (2), Coming up (0), Ended (0), Drafts (0). Each card: grabbed it / used it, Edit, Share it, Make a poster, Pause. |
| 6.2 | Pass | Empty groups say so: "Nothing scheduled. An offer can wait for the day you want it." |
| 6.3 | **Fail** | There is no "How offers work" anywhere on the page. |
| 6.4 | Odd | "Share it" is a link to the public offer page. Nothing is shared and nothing is copied. |
| 6.5 | Pass | "Make a poster" carries the offer: `/posters?for=<offer id>`. |
| 6.8 | Pass | 0 and 101 are refused on submit with "Enter a percentage between 1 and 100." under the field. "abc" cannot be typed: the field is `type="number"`. 20 + pints gives "20% off pints". |
| 6.9 | Pass | "£5 off cut and finish" — the leading article is dropped on purpose (`cleanItem`, so "Free a filter coffee" cannot happen). The script's expected wording is the stale half. |
| 6.11 | Odd | "3 for £15". Multi-buy has no item field, so the item in the script's expectation cannot be entered. |
| 6.12 | Odd | "£15 beard trim" — no connecting word. Reads like two labels rather than a sentence. |
| 6.13 | Pass | "free pastry with any breakfast", and "free pastry" with the condition cleared. |
| 6.14 | Pass | "3rd half price", the typed words. |

### 6.3 — two "How it works" dialogs nobody can open

`offers/how-it-works.tsx` exports `OffersHowItWorks` and **nothing
imports it**. `stamp-card/how-it-works.tsx` is the same. `team/` is
rendered by its page, so the pattern works where it is wired.

Either they belong back on their pages or the two components should go.
Harry's call.

### Not a bug, worth writing down

- **6.21** expects the small print to be optional. The field is labelled
  "Terms and conditions **Required**" and the schema agrees, so the
  script is the stale one.
- `offer-fields.tsx:373` falls back to "Each customer can grab it once."
  when the terms are empty, which validation makes unreachable. Dead
  branch, not a bug.

## Screens measured clean

Business dashboard: Home, Offers, Used and stamped, Customers, Stamp
card, On autopilot, How it's going, My page, Posters, Photos, Team,
Billing, Settings, Address, Business profile.

Customer dashboard: Dashboard, Offers, Stamp cards, Notifications.

Account: Account, Profile, Notifications, Privacy, Security.

## Two measurement traps, for whoever runs this next

The audit was wrong twice before it was right, and both would have
produced confident nonsense:

1. **Hidden duplicates.** A dashboard draws its nav twice, once for the
   rail and once for the phone. The hidden copy measured 1.14:1.
   `checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })`
   walks the ancestors; `display`/`visibility` on the element alone does
   not.
2. **Colours that are not sRGB, and backgrounds that are not opaque.**
   Tailwind returns `oklab(… / 0.6)` for an alpha blend, so parsing
   numbers out of the string gives oklab components read as RGB. And the
   nearest background may itself be a 5% tint over something else. Paint
   the whole stack onto a 1x1 canvas and read the pixel: the browser
   does the conversion and the compositing. That turned 1.12:1 into
   5.86:1 on the Team page.

The lime full stop in "promotello." is exempt: a logotype is outside
WCAG 1.4.3 and the brand colour is fixed.

## Section 7 — Customers

| ID | Result | What I saw |
| --- | --- | --- |
| 7.1 | Pass | The three counts (on your stamp card, follow your place, one stamp from a reward), the four filters (Everyone, Stamp card, Nearly there, Gone quiet), an empty state that says what to do, and the "What you can see" note about first names and visits only. |
| 7.2 | Not run | "Find someone" is not on the page with no customers. Needs a business that has some. |
| 7.3 | Not run | This business is on Pro, so nothing is gated. Needs a Free business. |
| 7.4 | Pass | `/customers/download?show=everyone` returns 200, `text/csv`, columns `Name, Connection, Joined, Stamps, Last visit, State`. No email and no phone, which matches the promise on the page. |
| 7.5 | Not run | Harbour Grind already has a card. The three-step flow was reached through 7.15 instead. |
| 7.6 | Odd | No errors appear. "Next: the look" is **disabled** until the step is valid, so it cannot be pressed empty. 44px. Also: stamps are chips (4, 5, 6, 8, 10), so the script's 0 and 100 cannot be typed. |
| 7.7 | Pass | Name and reward filled, Next moves to "2 OF 3 The look" with the eight colours and the stamp shapes. |
| 7.9 | Pass | Back returns to "1 OF 3" with both answers still in the fields. |
| 7.15 | Odd | No "Swap your stamp card?" question. It goes straight into the flow with an **info** message: "Stamp card stops being handed out — Nobody is collecting it yet, so nothing is lost. It stops being offered the moment this one starts." Telling somebody the consequence reads better than asking them to confirm, and the wording is tailored to there being no holders. Leaving the page is the way to keep the current card. |

Nothing was created: the flow was left at step 1.

### A note on the word that is not used

`components/loyalty-card.tsx` is gone; the one card design is
`components/stamp-card.tsx`, imported by 14 files. The word survives in
exactly two legitimate places, and the unit test allows both: `loyalty`
as a reserved handle in `lib/reserved-handles.ts` so nobody can claim
it, and one comment in `lib/plan-loss.ts` naming the old migration file.

---

# Run 3 — 8 December 2026, unattended

Harry was out for an hour and asked for the whole script run, every
field filled, findings logged and a plan. Onboarding was walked on a
brand-new account (`walk-…@example.com`, business "Walk Test Cafe"), so
nothing here leaned on the sample data.

The full e2e suite ran first, for the first time with a Stripe listener
up: **356 passed, 3 failed, 51 skipped, 13.1 minutes.**

## Fixed, with the reason

### 1. A lead could not have a preview built from it

`/admin/sales/<id>/preview` said *"The lead still needs a town, an
area"* for a lead whose town and area had just been typed. The page
checked the lead's `city_id` and `area_id`; the postcode used to fill
those in on save, and since the sorted-names work a lead is filed by
its council and only when every name sorted there points at one town --
which the nightly catch-up does, and the form does not.

The action never needed them: it takes the postcode's own place name,
because a lead has nobody to type a town. The page's own comment said
it checked "the same list the action checks". It does now. **That drift
was mine, from changing the action and not the page.**

### 2. `filing-a-location` was deleting the seed's sorted "Bristol"

Its `beforeEach` clears `town_names` for three councils so each test
starts from nothing sorted -- right -- but it never put them back. So
Bristol stayed unsorted, its nineteen businesses stayed unfiled,
Bristol stopped being a town the site shows, and `seo.spec.ts` got a
404 for the city listing's share image. It snapshots and restores now,
businesses and all. Verified: Bristol is still shown after that spec
runs.

### 3. Two specs still expected the postcode to fill the town in

`business-previews` (the admin lead form) and `setup-flow` (step 3).
Missed when the form stopped guessing in step 4. Both type the town
now.

### 4. Writing your own first offer lost it

The last step of setup passes a chosen starter as an index and a
written offer as `?own=<the sentence>`. The page read
`{ created, from, starter }` and never `own`. So a business wrote "Free
test bun with any coffee", pressed "Put me on the street", and arrived
at an empty form with their words in the address bar. Picking a starter
worked, which is why the step looked fine.

### 5. One stale secret stopped all 410 tests

The listener guard threw. It warns now, prints the secret to paste, and
says only `billing.spec.ts` is affected. A unit test also holds the
forwarded event list to what `app/api/stripe/webhook/route.ts` switches
on -- the list was written down twice and the route is the only one
that decides.

## Walked and passing

**Registration and the business (9 of 9).** Errors under both fields
when empty; the email one alone for `not-an-email`; the code screen;
`000000` refused with "That code is wrong or has expired"; the real
code signs in; "Carry on" empty gives "The business name needs at least
2 characters." and "Choose a category."; the preview follows the name;
"Something else" reveals its sub-choice.

**The six setup steps, every field.**

| what | result |
| --- | --- |
| a handle with spaces | "A link has no spaces. Use a hyphen instead." |
| a taken handle | refused on pressing: "That handle is taken." No live check as you type. |
| a postcode in the town box | "That looks like a postcode. Which town or city is it in?" |
| their own name in the town box | "That's your business name. Which town or city are you in?" |
| a real town | nothing said, which is right |
| hours | all three patterns selectable: same every day, weekdays and weekends, each day on its own |
| description, offer | both save; "Put me on the street" hands over to the offer form |
| the offer | published: "Your offer is live. It's on your page now." |

**The dashboard.** All 19 screens load on a Free business with sensible
headings, nothing under 44px, no sideways scroll, no broken images, no
"loyalty", no console errors.

| ID | Result | What I saw |
| --- | --- | --- |
| 6.6 | Pass | Gated links go to `/billing` and `/pricing`. |
| 9.1 | Pass | "The staff guide", "Who can do what", and a working "How it works". |
| 9.3 | Pass | An invite to `staff+walk1@example.com` is listed as pending. |
| 9.9 | Pass | Free, Pro, Growth; How you pay; Receipts; Questions about a payment? |
| 9.10 | Pass | Monthly £24 and £39 become yearly £240 and £390 — ten months for twelve, so "2 months free" is literally true. |
| 9.16 | Pass | Your sign-in, What we tell you about, Your handle, Take a break, Looking for something else? |
| 9.17 | Pass | A taken handle: "That handle is taken." A free one saves. |
| 9.19 | Pass | 0 and -1 both refused with "That has to be a whole number, one or more." and nothing stored; 5 saved, "Saved". |
| 9.21 | Pass | "Keep it open" leaves it open. The confirm is **disabled until the business's name is typed exactly** — a wrong name keeps it off. Then it closes. |
| 9.22 | Pass | "Open it again" reopens it. |
| 9.11–9.13 | Pass, by the suite | Stripe Checkout will not render its form in a headless browser, so this could not be done by hand. `billing.spec.ts` covers it and its five tests passed with the listener up, including starting a founding trial and opening the portal. The app's half was confirmed here too: pressing "Start free trial" creates a `cs_test_…` session. |

## Still to decide — not fixed, because each is a product call

1. **Two "How it works" dialogs nobody can open.** `OffersHowItWorks`
   and the stamp card's are exported and imported nowhere; `team/`'s is
   wired and works. Either put them back on their pages or delete the
   two components. *Recommendation: wire them up — the team one earns
   its place, and 6.3 and the stamp-card row both expect them.*
2. **"Share it" shares nothing.** It is a link to the public offer page.
   *Recommendation: either copy the link and say so, or rename it
   "See it" and leave the sharing to the browser.*
3. **Multi-buy has no item field**, so the headline can only be "3 for
   £15" and never "3 cocktails for £15". *Recommendation: add the item,
   since every other kind has one.*
4. **Set price reads "£15 beard trim"** — two labels rather than a
   sentence. *Recommendation: "Beard trim for £15".*
5. **The team invite leans on the browser.** The email field is
   `type="email" required`, so an empty or malformed address is refused
   by Chrome's own bubble rather than an `AlertFieldError` under the
   field. It works, but it is the browser's words in the browser's
   styling, and the README says data-entry forms use react-hook-form
   with Zod. *Recommendation: move it onto the house pattern.*

## Not run, and why

- **5.2–5.4** the camera scanner and a real redemption code: needs a
  customer on another profile claiming the offer first.
- **Section 10** what a team member sees: needs the invite accepted
  from the inbox in a second profile.
- **7.2** "Find someone" and **7.3** the gated panels: the first needs
  customers, the second a Free business on the Customers page, which
  this account has but with nobody in it.
