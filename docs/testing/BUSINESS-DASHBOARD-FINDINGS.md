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
