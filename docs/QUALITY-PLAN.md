# Quality plan: keeping Promotello smooth for businesses

Written 8 December 2026, after the end-to-end test in docs/QA-FIX-BRIEF.md. This plan is about stopping the next round of bugs before a business finds them. Fixing the current ones is the QA brief's job.

Work through it in stages. Finish a stage before starting the next, except where a stage says it can run alongside another. Read CLAUDE.md first; every rule there applies.

## Why these stages

The repo already has about 75 Playwright specs, including create-offer, qr-posters, poster-targets and stamp-cards. The QA test still found 8 high-severity bugs in exactly those areas. There's no `.github/workflows` folder, so nothing runs the suite before a deploy. The specs also test features one at a time, while the bugs were in the joins between them: pausing an offer broke its poster, and saving a stamp card on Free stranded it after upgrading. Three problems follow:

1. **Tests don't gate deploys.** Fixed in Stage 1.
2. **Tests don't follow a real business through several features.** Fixed in Stage 1 with golden-path specs.
3. **Failures are silent, and nobody watches the live site or how businesses actually use it.** Fixed by Stage 1's no-silent-failures rule and by Stages 2 and 3.

## Priorities at a glance

| Stage | Priority | When | What it gives you |
| --- | --- | --- | --- |
| 0. QA fix brief, Phase 1 (H1–H8) | P0 | Now | The core flows work |
| 1. Safety net: CI, golden paths, no silent failures | P0 | Alongside Stage 0 | Fixed bugs stay fixed |
| 2. Measurement: PostHog | P1 | After Stage 0 | You see where businesses get stuck |
| 3. Live watch: daily check on promotello.com | P1 | With or after Stage 2 | You hear about breakage before a business does |
| 4. Pilot with real businesses | P2 | After Stages 1–3 and QA Phase 2 | Problems no test finds |
| 5. Routine | P2 | From the pilot onwards | It stays smooth |

---

## Stage 1: Safety net (P0)

### 1.1 Run the tests before every deploy
- Add a GitHub Actions workflow that runs `npm run lint`, `npm run test:unit` and `npm run test:e2e` on every push and pull request. It needs Supabase (local, per docs/ENVIRONMENTS.md) and the secrets the e2e suite needs. Stripe can be stubbed, or billing.spec.ts can run only when the secrets exist.
- Production deploys happen only from a green main branch. Either turn off Vercel's auto-deploy for main and deploy from the workflow, or add a Vercel deployment check. Document which in docs/ENVIRONMENTS.md.
- Run the whole suite once now. List every failing or flaky spec and fix or quarantine each one, with a reason written next to it. A suite people learn to ignore is worse than none.
- **Done when:** A pull request with a failing test can't reach production, and the suite is green on main.

### 1.2 Find out why the existing specs missed the QA bugs
- For each H1–H8 item, find the spec closest to it and say in one line why it didn't catch the bug. For example, create-offer.spec.ts may always fill the small print, and poster-targets.spec.ts may never pause the offer.
- Change those specs to match real use: empty optional fields, Back buttons, pausing, upgrading partway through.
- **Done when:** Each H item has a spec that fails on the old code and passes on the fix. Write the list into docs/testing/.

### 1.3 Golden-path specs
Write these as new specs. Each one follows a single business, or a business and its customer, through several features in one go, the way a real owner would. Put them in `tests/e2e/golden/` and run them first in CI.

1. **New business to first redemption.**
   - Sign up, then do onboarding with Back pressed once on every step.
   - Assert there's exactly one business.
   - Write your own first offer with empty small print and put it live.
   - Make an offer poster and resolve its /q/ link.
   - As a separate customer, claim the offer. As the owner, redeem it. Check that a second redeem is refused.
2. **Offer lifecycle and its poster.** Pause, end and delete an offer. After each, the poster's /q/ link lands on the business page, and the posters list shows a warning.
3. **Edit round trip.** Create an offer of every kind, open Edit, save without changing anything, and assert the row and the description are unchanged. Then change the headline and assert the description, poster, offer page and staff redeem screen all agree.
4. **Stamp card from Free to reward.**
   - On Free, save a card for later, then start the Pro trial and hand the card out.
   - Make its poster and assert the QR goes to the join page.
   - As a customer, join. As staff, stamp it to full, with the cooldown moved forward in the test database rather than waited out. Hand over the reward.
   - Check the customer's card and the "rewards handed over" count.
5. **Roles.**
   - As Staff, every manager route redirects or refuses out loud.
   - As the owner, claiming your own offer is handled as M7 decides.
   - Stamping your own card is refused.
6. **Phone width.** Run golden paths 1 and 4 again at 390px wide. Assert no horizontal scroll, and that every button is visible with readable contrast. Use the existing axe setup in accessibility.spec.ts.

- **Done when:** All six pass in CI, and each fails if you revert the matching QA fix.

### 1.4 No silent failures
- **Rule:** Every server action and every client-side Supabase write returns success or an error, and the screen shows it. Use Alert or AlertFieldError, with the kind chosen by docs/restyle/DESIGN.md. Raw database or Supabase messages never reach the screen.
  1. Add one helper that maps Supabase/Postgres errors to user messages: check-constraint, RLS refused (42501) and the app's P000x codes.
  2. The helper sends anything unmapped to Sentry with context: route, business ID, user role.
- Every react-hook-form `handleSubmit` call passes an invalid callback. Add a unit test that fails the build if one doesn't, the same way the repo already tests Button classNames.
- Add the rule to CLAUDE.md under Messages.
- **Done when:**
  - The helper exists.
  - Every existing write path goes through it, including Save for later, staff edits and onboarding steps.
  - The build test is in place.

### 1.5 Make Sentry tell you things
Sentry is already installed: errors only, EU region, no personal data.
- Tag each event with the release (the Vercel commit SHA) and the business role.
- Alert by email on any new issue, and on any issue affecting 3 or more users in an hour.
- Fire a deliberate test error on a preview deploy and confirm the alert arrives.
- **Done when:** A new error on production reaches your inbox within minutes.

---

## Stage 2: Measurement with PostHog (P1)

Start after the QA Phase 1 fixes are live, so the funnels measure the fixed product.

### 2.1 Mark test data first
- Add `is_test boolean default false` to businesses. Set it on QA Test Cafe Renamed, QA Duplicate Test and every e2e and synthetic-check business.
- Exclude test businesses from every customer count, report, email and the billing "we sent you" figure.
- **Done when:** No dashboard number or report includes a test business.

### 2.2 Install PostHog without breaking the cookie promise
The cookie policy (app/legal/cookies) says "We don't use analytics or advertising cookies, so there's no cookie banner". Keep that true.
- Use PostHog EU cloud, with a Next.js rewrite such as `/ingest` so ad blockers don't drop events.
- **Public and customer pages:** `persistence: "memory"`, no cookies, no session replay, no autocapture on forms.
- **Business dashboard, signed in:**
  - Identify by user ID. Group by business, using PostHog group analytics with type "business".
  - Session replay on, with every input and every customer name, email and code masked.
- Before turning replay on, update app/legal/privacy, and check whether dashboard replay needs consent under UK rules (PECR and the 2025 Data Use and Access Act). Write the answer in docs/.
- **Done when:**
  - No new cookies on public pages (assert this in an e2e test).
  - The dashboard is identified and grouped.
  - The privacy page is updated.

### 2.3 Key events, sent from the server
Send these from server actions with `posthog-node`, next to the existing `trackOnboarding` calls in lib/onboarding-events.ts. Keep onboarding_events as the database record and send the same steps to PostHog.

- `business_signed_up`, `onboarding_step_completed` (with the step), `handle_picked`
- `offer_published`, `offer_paused`, `offer_saved_as_draft`
- `poster_created` (with the target type), `poster_scanned` (from the /q/ redirect)
- `offer_claimed`, `voucher_redeemed`
- `stamp_card_handed_out`, `stamp_card_joined`, `stamp_added`, `stamp_refused` (with the reason), `reward_given`
- `trial_started`, `card_added`, `plan_changed`, `staff_invited`
- `action_failed` (with the route and the mapped reason, from the Stage 1.4 helper)

**Done when:** Each event fires once per real action in the golden-path specs, which assert this against a PostHog mock.

### 2.4 Dashboards to build in PostHog
- **Activation funnel:** signed up → handle picked → first offer live → first poster created → first poster scanned → first redemption. Broken down by week and by acquisition source.
- **Time to first redemption,** per business.
- **Stamp card funnel:** handed out → first join → first stamp → first reward.
- **Failures:** `action_failed` and `stamp_refused` by reason; rage clicks and dead clicks on dashboard pages.
- **Done when:** These four dashboards exist and are linked from docs/LAUNCH-FUNNEL.md.

### 2.5 Feature flags
- Wrap risky changes from the QA brief, such as overnight hours (H8) and draft stamp cards (H5), in PostHog flags, so they can go to pilot businesses first.
- **Done when:** A flag can turn a feature on for one named business.

---

## Stage 3: Watch the live site every day (P1)

Can start as soon as Stage 2.1 (test flag) is done.

- One permanent test business on production, flagged `is_test`, with a live offer, a poster, a stamp card and a staff member.
- A Playwright spec, `tests/e2e/synthetic/live-check.spec.ts`, that runs against promotello.com:
  - Load the home page and the business's /@handle page.
  - Resolve its poster's /q/ link.
  - Claim the offer as a test customer.
  - Look up and stamp the test card as staff.
  - Check the cooldown refusal appears with the right message.
  - Sign in with a service-role magic link, never a real inbox. Keep the keys in GitHub secrets.
  - Clean up its own claims and stamps afterwards.
- Run it on a schedule with GitHub Actions, every morning at 07:30 UK time. Alert by email when it fails.
- **Done when:** A deliberately broken route on a preview deploy makes the check fail and send the alert.

---

## Stage 4: Pilot with real businesses (P2)

Start after Stages 1–3 and QA Phase 2 are done. Most of this is work for you, not code.

**Pick the businesses.** 3 to 5 places on Gloucester Road, mixing a café, a barber or salon, and a pub, so overnight hours and busy service get tested.

**Set each one up in person and watch without helping.** Note every hesitation. Time from sign-up to first live offer; aim for under 10 minutes.

**Test the poster in the real window.**
- Print it on their printer.
- Scan it through the glass from 1 and 2 metres, in daylight and under shop lights, with an iPhone and an Android.
- Run the same check on an A5 counter poster.

**Watch a real rush.** Watch staff stamp cards and redeem vouchers during a busy hour. Check the 10-minute cooldown doesn't block legitimate repeat customers.

**Add a feedback route** (code). A "Something not working?" link in the dashboard that sends you the page, business and role, plus a free-text box.

**Week 1 check-in.** Message each business after 7 days. Compare what they say with their PostHog funnel and replays.

**Done when:** Every pilot business has had a voucher redeemed by a real customer, and the pilot findings are written into a new section of docs/testing/BUSINESS-DASHBOARD-FINDINGS.md and turned into fixes.

---

## Stage 5: Routine (P2, ongoing)

**Before each release:**
- CI green, including golden paths.
- No new Sentry issues on the preview deploy.
- A one-minute check on a phone: sign in, scan a poster, stamp a card.

**Weekly (about 30 minutes):**
- The activation funnel and where it drops.
- The top Sentry issues.
- `action_failed` reasons.
- Five session replays of businesses that stalled.

**Monthly:** A full manual end-to-end pass like the 8 December test, as a fresh business, at desktop and phone width. Claude can run it again in the built-in browser.

**After any change to offers, posters, stamp cards or roles:** Rerun golden paths 2 to 5 by hand on the preview deploy as well as in CI. These areas fail at the joins.
