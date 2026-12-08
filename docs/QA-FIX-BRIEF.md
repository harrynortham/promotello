# QA fix brief: end-to-end test, 8 Dec 2026

A brief for Claude Code. It lists every bug found when promotello.com was tested end to end as a new business, a Staff member and a signed-out customer. Work through it in the order given, one numbered item at a time. Each item says what happens, how to reproduce it, the cause where it is known, and what "fixed" means.

Full report with screenshots: https://claude.ai/artifact/Y8F7rjDaaQpniDBPquXxV8

## Rules for this work

- Read CLAUDE.md first and follow it.
  - Every message goes through Alert or AlertFieldError, with its kind chosen by docs/restyle/DESIGN.md.
  - Every button is the Button component, with its variant chosen by surface and job.
  - Copy follows docs/VOICE.md.
  - Never write the word "loyalty".
  - Prices and trial lengths come from lib/billing.ts.
  - Read docs/WALLET-PASSES.md before touching how a card is stamped or finished.
  - Migrations follow docs/ENVIRONMENTS.md: local `npm run db:reset` first, the live database only through `npm run db:ship`.
- For each item:
  1. Reproduce it with a failing test where practical: unit tests for pure logic, Playwright for flows.
  2. Fix the cause, not the symptom.
  3. Run `npm run lint`, `npm run test:unit` and the relevant e2e spec.
- Commit each item separately. The commit message names the item, such as "H1: small print is optional again".
- At the end of each item, say which Alert kind or Button variant you used and why, as CLAUDE.md asks.
- If an item turns out to be intended behaviour, don't change it. Say so, and say what copy would stop it reading as a bug.

---

## Phase 1: High severity (breaks a core flow or loses work)

### H1. "Optional" small print is required, so custom offers can't be saved
- **What happens:** On a new offer, an empty "Any small print?" blocks saving with "The terms needs at least 2 characters." The help text says "Leave it empty if there isn't one." It blocks the onboarding step 6 "Or write your own" path and every from-scratch offer.
- **Repro:**
  1. Go to /business/<id>/offers/new and pick Something else.
  2. Fill the headline, leave the small print empty, click Put it live.
- **Cause:** `components/offer-fields.tsx` line 205: `terms: requiredText("The terms", { min: 2, max: 5000 })`. Line 373 already turns an empty value into "Each customer can grab it once.", so it was meant to be optional.
- **Fixed when:** Empty small print saves, and the default terms line is applied. A non-empty value is still capped at 5000. Add a unit test for the schema. Also check the edit form (`edit-offer-form.tsx`) and the stamp card's "Small print (optional)" for the same problem.

### H2. "Save for later" on offers silently does nothing
- **What happens:** Clicking Save for later sends no request, shows no message and stays on the page. Drafts stays at 0. Seen on Free with one live offer, where the screen explicitly says "Save this for later, or go Pro", with both a 333-character and a short headline.
- **Cause (partial):** In `app/(business)/business/(business-dashboard)/[businessId]/offers/new/new-offer-form.tsx`, `onSaveDraft` calls `handleSubmit((values) => onSubmit(values, true))()` without the invalid callback that the form's own `onSubmit` has. Any validation error on a field the editor doesn't draw is swallowed.
- **Also find:** Which field fails validation. Check `title` (`offer-fields.tsx` line 179), the headline max length, and `expiresAt` with "Runs until I stop it".
- **Fixed when:**
  - Save for later saves a draft on Free while an offer is live.
  - Any validation failure on that path shows a message.
  - A too-long headline shows "The offer can be up to N characters." under the field.
  - Add a Playwright test covering the Free + live offer + draft case.

### H3. Pausing an offer turns its window poster into a dead end
- **What happens:** After an offer is paused, scanning its poster (/q/<code>) signed out lands on "OFFER UNAVAILABLE. We couldn't find that deal." The marketing (How it works) promises "The code never changes, so the poster outlives the offer."
- **Fixed when:**
  - A poster whose offer is paused, ended, expired or deleted sends the scan to the business page (/@handle), or to the place's current live offer if there is one, never to a "not found" page.
  - The posters list shows a warning on any poster whose target isn't live.
  - Write the rule down in code comments so the poster redirect and the offers list agree.
  - Cover paused, ended and deleted in an e2e test.

### H4. "Make a poster for this card" produces an offer poster
- **What happens:** After handing out a stamp card, the success banner's "Make a poster for this card" (/posters/new?for=stampCard) opens the editor on the offer. The saved poster is listed as "Offer poster" and its QR opens the offer page.
- **Also:** The poster wizard restores the previous session's state. Opening /posters/new later jumped to step 2 with the old offer and the old "Where will it go?" text.
- **Fixed when:**
  - `?for=stampCard` selects "Start a stamp card" and the QR points at the stamp card join page.
  - A fresh /posters/new starts at step 1 with nothing from a previous poster.

### H5. A stamp card saved for later can never be handed out, and its name is locked
- **What happens:**
  1. On Free, the stamp card wizard offers only "Save it for later".
  2. That card is then shown under "Finished with / Stopped / Nobody left on it".
  3. After upgrading, "Hand it out again" (`cards-at-a-glance.tsx` line 302, `edit#reopen`) opens the editor with only Save changes. There's no #reopen element and no way to put the card on offer.
  4. Starting a new card with the same name fails only after all 3 steps ("You have had a card with that name before"), and the typed details are lost.
  - The stamp card page also shows "DONE Your stamp card is on offer" and "NOTHING ON OFFER" at the same time after saving a draft.
- **Cause:** "Save it for later" stores `is_active=false`. `[programId]/edit/page.tsx` renders `StartHandingOutAgain` only when `program.is_active && program.closed_at`, so a never-handed-out draft has no path back.
- **Fixed when:**
  - A draft card is its own state (shown as "Draft", not "Stopped"), with a working "Hand it out" action once the plan allows it.
  - Free users see why they can't hand it out yet.
  - The success banner after saving a draft doesn't say "on offer".
  - The duplicate-name check runs on step 1 ("The deal"), before the user does steps 2 and 3, and the wizard never discards input on a server error.

### H6. Back on onboarding step 2 creates a second business
- **What happens:** Step 2's Back link points to /business/setup/new, a blank step 1, not this business's step 1. Filling it in again creates a duplicate business. The test account now has "QA Duplicate Test" because of this.
- **Fixed when:** Back from step 2 goes to step 1 of the same business, with its name and category filled in. Editing them updates that business. /business/setup/new is only reached from "Add another place".

### H7. Editing an offer drops its condition, and the description goes stale
- **What happens:**
  - An offer made as Something free, item "A cookie", When they buy "any latte", reopens in Edit with When they buy empty. Saving without noticing changes the offer.
  - The description is generated once at creation ("free cookie with any latte, until Sunday 31 January.") and never regenerated. After the headline was edited to "Free cookie or brownie with any latte", the poster's line underneath, the public offer page ("About this offer") and the staff redeem screen ("WHAT THEY GET") all still said "free cookie with any latte". Staff see two different deals.
- **Fixed when:**
  - Every field round-trips through Edit, including `kind_condition` (or whatever column stores "When they buy").
  - An auto-generated description is regenerated when the offer changes, unless the business typed its own. Store whether it was typed or generated.
  - The poster's "Line underneath" placeholder follows the same rule.
  - Add a test: create an offer, open Edit, save without changes, and assert the row is unchanged.

### H8. Times past midnight: raw database error, and pubs can't enter their hours
- **What happens:**
  - An offer with From 18:00 Until 09:00 passes the form and fails on save with the raw text 'new row for relation "offers" violates check constraint "offers_availability_check"'.
  - Opening hours reject 18:00 to 01:00 ("The closing time must be after the opening time"), but the product targets pubs and bars.
- **Fixed when:**
  - Never show a raw Postgres error to a user anywhere. Map constraint failures to field messages and log the original.
  - Decide, and implement: either support overnight ranges (closing past midnight) for both opening hours and offer times, or reject them in the form with a clear message.
  - Supporting overnight ranges is the right call for pubs. If you take it, update `offers_availability_check` and `availabilityLine()` in lib/schedule.ts.

---

## Phase 2: Medium severity

### M1. Invisible buttons
- **What happens:**
  - "Pause" on the offer card in the Offers list is cream text (`rgb(244,240,230)`) on a cream card.
  - "See your offers" and "Create another" on the "Your offer is live" screen are the same.
- **Cause:** In `new-offer-form.tsx`, `variant="onInk"` is used on a cream card. Find the Pause button's equivalent.
- **Fixed when:** These buttons use the cream-surface variants (`outline` or `quiet`) per DESIGN.md. Search for any other `onInk`/`quietOnInk` button rendered on a cream surface and fix those too.

### M2. Stamps needed dropdown is unreadable
- **What happens:** In the stamp card editor (`[programId]/edit`), the select has near-black text (`lab(2.75 0 0)`) on a near-black background (`rgb(21,20,18)`).
- **Fixed when:** It's readable in both states.
- **Also:** The new-card wizard offers 4/5/6/8/10 stamps while the editor offers 3 to 20. Make them agree, or explain the difference.

### M3. Stamp cooldown message is wrong
- **What happens:** The database refuses a second stamp within 10 minutes (`last_stamped_at > now() - interval '10 minutes'`, P0005). The dialog says "That card was stamped a moment ago. Give it a minute." It also offers "Add a stamp" and "Try again" while the cooldown is running.
- **Where:** `scan-and-look-up.tsx`, `whyCardFailed`.
- **Fixed when:**
  - The lookup shows the cooldown up front ("Stamped at 3:08pm. The next stamp can go on from 3:18pm.") instead of an Add a stamp button that will fail.
  - The message names the real wait.
  - Decide whether 10 minutes is the right guard. It doesn't stop two stamps in one long visit.

### M4. New stamp card claims a first stamp that isn't there
- **What happens:** A new customer's card says "Welcome to <place>. Your first stamp's on the card." while showing 0 of 4.
- **Fixed when:** Either the welcome stamp is actually given (decide if that's intended, and check the poster join path in /stamp-card/<id>?ref=qr), or the copy doesn't promise one.

### M5. Stamp card poster preview isn't what prints
- **What happens:** In the poster editor, "Start a stamp card" previews "COLLECT 4 STAMPS / Get a free coffee" with the card image. The saved poster prints "COLLECT 4 STAMPS / See what's on at <place>" with offer-style footer copy ("Claim it free on Promotello, then show your code when you pay").
- **Fixed when:** The print page renders exactly what step 2 previewed, and the stamp card footer copy is about joining the card.

### M6. Handle squatting and the marketing demo handle
- **What happens:**
  - A new business could take `oddsockcoffee`, the handle used across the marketing site.
  - Old handles redirect forever. After the test switched away, /@oddsockcoffee now redirects to the test business.
  - A taken handle shows no message: Carry on just doesn't advance.
  - The availability check gives no feedback for anything but your own handle ("It's yours").
- **Fixed when:**
  - `oddsockcoffee` and the other demo handles (Scoop Theory, Tidewater Taproom, Forno Rosso slugs) are on the reserved list.
  - The live redirect from @oddsockcoffee is removed.
  - Taken handles say so while typing.
  - Handles a business held only during onboarding, and never printed, are released when changed. Decide the rule.

### M7. Owners can claim and redeem their own offers, inflating the numbers
- **What happens:** Signed in as the owner, claiming your own offer and marking it used at /redeem/<code> counts in "people grabbed an offer" and in Billing's "Promotello sent 1 person through your door". That's the figure the "If we sent you nobody, tell me" promise rests on. Stamping your own card is already blocked ("own card"), so offers are inconsistent with that.
- **Fixed when:** Members of a business (owner, admin, member) can't claim that business's offers, or their claims are excluded from all customer counts and reports. Pick one and apply it everywhere the counts are computed.

### M8. Staff can reach manager screens, and their actions fail silently
- **What happens:** A Staff member (role text: "Nothing else on the dashboard") can open /offers, /offers/<id>/edit (with Save changes and Delete offer), /stamp-card and /posters by URL. RLS correctly blocks their writes, but "Put it back up" and "Save changes" fail silently. Save even redirects to the list as if it worked.
- **Fixed when:**
  - Those routes redirect staff to Home or show a proper "Your role can't do this" page.
  - Any server action that RLS refuses shows an error instead of pretending to succeed.
  - Check docs/ACCOUNT-MENU.md for the role rules before changing this.

### M9. Example offers from made-up places shown to real customers
- **What happens:** On a real offer page, "More food & drink near Bristol" lists Example offers from Scoop Theory, Tidewater Taproom and Forno Rosso.
- **Fixed when:** Example or demo offers never appear on real customer pages. They can stay on marketing demos.

### M10. Duplicate stamp card name rejected too late
Covered in H5. Validate the name on step 1 and keep the user's input on any error.

### M11. Business profile "N changes not saved" bar sticks after saving
- **What happens:** On /business/<id>/edit, after Save changes succeeds, the "6 changes not saved" bar stays until reload.
- **Fixed when:** The form resets its dirty state to the saved values on success.

### M12. Onboarding form problems
- **What happens:**
  - Step 1's "Business name" label isn't linked to its input. Screen readers and `getByLabel` can't find it.
  - On step 2, a 60-character handle shows "A link has no spaces. Use a hyphen instead.", and that error stays after the handle is fixed.
  - Accented names lose letters: "QA Test Café & Co" suggests `qatestcafco`. Transliterate é to e.
- **Fixed when:** The label is linked, each handle rule shows its own message, errors clear when the input becomes valid, and accents are transliterated.

### M13. Paused offers count as live
- **What happens:** The Offers filter shows "Live (1)" and the place picker shows "1 live offer · 1 used this week" for a paused offer.
- **Fixed when:** Paused offers are counted and filtered separately.

---

## Phase 3: Low severity and polish

- **L1.** The dashboard checklist "Print a poster for your window" stays unticked after posters exist.
- **L2.** The "Your offer is live" screen says "A poster that opens your page is up today, and this offer is on it" before any poster exists. Say it only when a poster exists, and otherwise invite them to make one.
- **L3.** The poster editor and the stamp card intro preview default to Lime while the text says "Using your place colour, Coral". Use the place colour (`bio_accent`).
- **L4.** Poster footers print www.promotello.com/businesses/<slug> or /q/<code>. The marketing shows promotello.com/@handle. Decide which the poster prints, and match the marketing.
- **L5.** The "In a sentence" preview lower-cases the first letter of the headline: "qA free cookie with any latte". Only lower-case a leading capital when the next letter is lower-case, or don't change case at all.
- **L6.** Grammar:
  - "1 people grabbed an offer" (dashboard "So far"): pluralise properly.
  - "The terms needs at least 2 characters": goes away with H1, but fix `requiredText` grammar for plural labels.
- **L7.** A new Staff member sees the owner's banner: "Welcome to Promotello, <place> is set up. Your business is live. Pick up from the steps below."
- **L8.** Business description allows 5000 characters while the hint says "One or two sentences is plenty". The public page cuts it off with no "more" link. Lower the limit (about 300) or add a "Read more".
- **L9.** Onboarding "See your page so far" still says "Show" when it's open. Toggle to "Hide".
- **L10.** The voucher subtitle on /dashboard/offers/<id> is lime text on white. Too little contrast.
- **L11.** Performance: dashboard pages often show skeletons for 3 seconds or more, and offer saves take 3 to 4 seconds. Profile the slowest routes (offers list, offer edit, business profile). No change is required if it's just cold starts, but report what you find.
- **L12.** After signing out, /business/<id> redirects to /login without `?next=`. Keep the destination so the user lands back where they were.

---

## Phase 4: Marketing copy that contradicts the product

Make the claims agree with each other and with the product. Prices and trial lengths come from lib/billing.ts.

- **Team:** Features' plan table lists "Team accounts for your staff" under Free. How it works labels Team "Pro". The test business could invite staff while on the Pro trial, so check which is true on Free.
- **Automations:** Labelled "Pro" on Features and "Growth" on How it works.
- **Free poster scans:** Pricing and Features say Free has "One QR poster, with its scans counted". How it works and Features say "Scan counts on Pro".
- **Offer code:** The Features mock-up shows "ODD 4F7K". Real codes are 10 characters, like FA01D95245. Update the mock-up.
- **Poster promise:** "The code never changes, so the poster outlives the offer" is only true once H3 is fixed.

---

## Not yet tested, so test after the fixes

- Reaching a full stamp card and handing over the reward: as Staff, look up a card at 4 of 4 and give the reward, then check the customer's card and the "rewards handed over" count.
- An offer passing its end date: customer view, poster scan and voucher state.
- Deleting an offer: voucher holders, poster scans and the offers list.
- Offers have no image field at all. Decide whether offers need photos (the test brief expected them).

## Test data to clean up on the live site

- Businesses "QA Test Cafe Renamed" (@qatestcafe, Pro trial, no card) and "QA Duplicate Test" (@qaduplicatetest), both owned by harrynortham@me.com.
- The handle redirect @oddsockcoffee to @qatestcafe.
- Stamp cards "QA Coffee card" and "QA Loyalty card".
- Posters "By the door", "Counter stamp card" and "Till stamp card".
- The offer and its used voucher FA01D95245.
- Staff account "QA Staff" (hello@promotello.com).
- The account name on harrynortham@me.com was changed to "Harry QA". Change it back.
