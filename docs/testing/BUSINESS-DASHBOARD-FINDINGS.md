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
