# Business dashboard: a guided test run for Claude in Chrome

A script for Claude in Chrome to walk through while Harry watches and
comments. It starts at registration, goes through setup and the
checklist on Home, then visits every tab, screen and field in the
business dashboard one at a time.

Built from the code as it stood on 4 December 2026 (routes under
`app/(business)/business/`, tabs from `lib/dashboard-nav.ts`, the
checklist from `lib/setup-steps.ts`). If a screen has moved, follow
the screen and say what changed.

---

## Read this first (instructions for Claude in Chrome)

1. **Local only.** Run everything against `http://localhost:3000` with
   the local database (`docs/ENVIRONMENTS.md`). If the app is pointed at
   the live database, stop and tell Harry. Never test on promotello.com.
2. **One test at a time, out loud.** Before each test, say its ID and
   what you are about to do in one line. After it, say Pass, Fail or
   Odd, and one line on what you saw.
3. **Stop at the end of every section** (the lines marked ⏸) and wait
   for Harry. He may comment, ask you to repeat something, or skip on.
   Also stop at once if he types while you are mid-test.
4. **Keep a log.** Keep a running table in the chat:
   `ID | Result | What I saw | Harry's comment`. At the end, give the
   whole table back so it can be pasted into a doc.
5. **Look as well as click.** For each screen, check for: anything cut
   off or overlapping, buttons under 44px tall, a hand-styled message
   instead of the Alert box, an error shown in a banner when it belongs
   under its field, the word "loyalty" anywhere, and wrong or placeholder
   copy. Read the console after each screen and report any red errors.
6. **Things you must not do yourself:**
   - Type a real card number. On the Billing tests, use Stripe's test
     card `4242 4242 4242 4242` only if Checkout shows "Test mode";
     otherwise stop and hand it to Harry.
   - Send anything to a real person's email. Team invites go to
     `@example.com` addresses only.
   - Press anything that deletes or closes the business unless the test
     says to, and say so before you press it.
7. **Sign-in codes.** Promotello signs in with a 6-digit email code, no
   password. Local emails land in the local inbox at
   `http://localhost:55324`. Open it in a second tab, read the newest
   email to the test address, and type the code. If that inbox is not
   reachable, ask Harry for the code.
8. **Test data to use throughout:**
   - Owner: name `Test Owner`, email `owner+run1@example.com`
     (bump the number on a re-run)
   - Business: `Harbour Grind Test`, category Café, address
     `12 Gloucester Road`, postcode `BS7 8AE`, Bristol
   - Team member: `staff+run1@example.com`
   - Test images: any small JPG/PNG Harry points you to. If none, ask.
9. **Phone size.** Unless a test says otherwise, use a wide desktop
   window. Section 11 repeats key screens at 390 × 844.

---

## 1. Registration — `/business/register`

| ID | Do this | Expect |
| --- | --- | --- |
| 1.1 | Open `/business/register` signed out. | Heading, "Continue with" social buttons, a "Your name" field, an "Email address" field, a "Create your account" button, links to Terms and Privacy, and "Sign in with your existing account". |
| 1.2 | Press "Create your account" with both fields empty. | An error under each field, not a banner. Nothing is sent. |
| 1.3 | Name `Test Owner`, email `not-an-email`. Submit. | An error under the email field only. |
| 1.4 | Fix the email to the test address. Submit. | Button reads "Sending your code…", then a code screen saying a 6-digit code was sent to the address. |
| 1.5 | Type `000000` as the code. | An error that the code is wrong or has expired. Still on the code screen. |
| 1.6 | Press back / "use a different email" (whatever is offered), then submit the same address again within a minute. | It does not ask Supabase for a new code; it says a code was already sent and to use that one. |
| 1.7 | Get the real code from the local inbox and type it. | Signed in and taken to "Add your business" (`/business/setup/new`). |
| 1.8 | In a new tab, open `/business/register` again while signed in. | Sent straight on to the business dashboard or setup, not shown the form. |
| 1.9 | Check the Terms and Privacy links open the right pages. | Both load. |

⏸ Stop for Harry.

## 2. Add your business — `/business/setup/new`

| ID | Do this | Expect |
| --- | --- | --- |
| 2.1 | Look at the screen. | A "Business name" field, a "What kind of place is it?" choice, and a preview card that says "Your place" until a name is typed. |
| 2.2 | Submit with nothing filled in. | Errors under the name and under the kind ("Choose a category."). |
| 2.3 | Type `Harbour Grind Test`. | The preview card updates with the name as you type. |
| 2.4 | Type the name of a place that already has a pre-built page (ask Harry for one, or skip). | A box "We may already have a page for this", listing the page with its address and a button to view it, plus a way to carry on as a new place. |
| 2.5 | Pick each kind of place in turn and watch the preview. | The preview's kind label changes. Where a kind needs a sub-choice, a "Which one?" list appears. |
| 2.6 | Choose Other. Leave "Tell us in a few words" at one letter. Submit. | Error under that field (needs at least 2 characters). |
| 2.7 | Set the kind back to Café. If "Your first name" is showing (account has no name), leave it empty and submit, then fill it. | Error under first name when empty. |
| 2.8 | Submit properly. | Taken into the setup flow at `/business/setup/<id>`. |

⏸ Stop for Harry.

## 3. The setup flow — `/business/setup/<id>`

The flow walks six of the eight steps: handle, colour, logo + about,
address + hours, first offer, then "you're live". Check the progress
list along the side updates after each one.

| ID | Do this | Expect |
| --- | --- | --- |
| 3.1 | Look at the first screen. | "Your link" with a handle already made from the business name. A progress list naming the steps. "Finish later" available. |
| 3.2 | Clear the handle and carry on. | Error under the field. |
| 3.3 | Try a handle with spaces and capitals, e.g. `Harbour Grind`. | Either cleaned to a valid form as you type or an error explaining what is allowed. |
| 3.4 | Try a handle that is taken or reserved (e.g. `admin`, `promotello`, or another test business's handle). | "That one won't work" / "That link isn't free" message. |
| 3.5 | Set a free handle, e.g. `harbourgrindtest1`. Carry on. | Moves to colour. Handle step ticked in the progress list. |
| 3.6 | Click every colour swatch. | The sample offer card ("Free pastry — This is how your offers will look.") recolours each time. Each swatch has an accessible name. |
| 3.7 | Choose one and carry on. | Moves to the about/logo screen. Colour ticked. |
| 3.8 | "About your place": carry on with it empty. | Error under the field. |
| 3.9 | Type a short line. Under "Your logo", upload a test image. | Image picker lets you zoom/reposition, then shows the logo in a circle. |
| 3.10 | Carry on. | Moves to address and hours. Logo and About ticked. |
| 3.11 | Address: carry on with everything empty. | Errors under the required fields (address line 1, postcode / city). |
| 3.12 | Fill address line 1, leave line 2 empty, enter postcode `BS7 8AE`. Try the "street is private" option on and off. | Postcode is accepted; city fills or is accepted. The private option explains what it hides. |
| 3.13 | Hours: "How your week looks" — try "Every day", then "Monday to Friday" with a separate "Saturday and Sunday" row. Set a closing time earlier than opening on one day. | Times can be set per pattern. Bad times show an error under that row. |
| 3.14 | Fix and carry on. | Moves to "A first offer". Place step ticked. |
| 3.15 | Look at the suggested offers (the radio list). Pick one, then clear it and type your own in "Or write your own". | Only one choice at a time; writing your own deselects the suggestions. |
| 3.16 | Press "Put me on the street". | The "you're live" screen. Businesses are approved automatically, so the public page should be live straight away — open it to check. |
| 3.17 | Go back through the flow with the Back links. | Earlier answers are still filled in. |
| 3.18 | Separately: on a second test business, press "Finish later" on step one, and skip the logo ("I'll add it later"). | Finish later lands on the dashboard. Skipping the logo still lets the page be sent for review. |
| 3.19 | From "you're live", press "Go to your dashboard". | Home at `/business/<id>`. |

⏸ Stop for Harry.

## 4. The setup checklist on Home

The same eight steps as a card on Home: handle, colour, logo, about
you, where you are, your bio, first offer, poster.

| ID | Do this | Expect |
| --- | --- | --- |
| 4.1 | Look at the checklist. | 8 steps. Steps finished in setup are ticked. A progress count/percentage. The next unfinished step is the only one with a filled button. |
| 4.2 | "Put your link in your Instagram bio": press its copy button. | Link copied (a confirmation shows). The step ticks. |
| 4.3 | "Print a poster for your window": press its button. | Opens QR posters → new poster. (Don't finish it here; Section 8 does.) Come back. |
| 4.4 | If "Drop your first offer" isn't ticked, press it. | Opens the new-offer screen. Come back. |
| 4.5 | Once all 8 are done (after Section 8), reload Home. | "You're set. Now let the street find you." with a "Got it" button. |
| 4.6 | Press "Got it" and reload. | The card is gone for good. |
| 4.7 | On the "Finish later" business from 3.18 (address or hours still missing), look for the banner "Your page isn't live yet". | Says what is missing. Nobody has to approve anything. |
| 4.8 | Fill in what's missing, then reload Home. | The business is approved automatically: the banner goes, and "See your page" / "View my page" open the live public page. If it still says it's waiting to be checked, that's a Fail. |

⏸ Stop for Harry.

## 5. Home tab — `/business/<id>`

| ID | Do this | Expect |
| --- | --- | --- |
| 5.1 | Read the greeting and the numbers row. | "Welcome to Promotello, <first name>". Tiles: walked in and used it, new faces this week, still holding a coupon, people grabbed an offer, stamps given, looked at your page. Zeros on a new business, no "NaN" or blanks. |
| 5.2 | Press "Scan a code". | The camera scanner opens ("Point at the code on their phone."). Allow or deny camera — either way there is a typed fallback. |
| 5.3 | Typed look-up: enter `nonsense`. | "That isn't a code." |
| 5.4 | Enter a real redemption code (Harry can claim the test offer as a customer in another browser profile to make one). | The offer is found and can be marked used; it then appears under Used and stamped. |
| 5.5 | "Drop an offer" and "View my page" buttons. | Open the new-offer screen and the public page. |
| 5.6 | "Offers nearing their limits" panel (only shows when an offer is near its cap). | Correct offer and count. |
| 5.7 | Business switcher (top of the rail): open it. | Lists both test businesses; switching changes every screen to the other one. |
| 5.8 | Avatar menu. | Read it against `docs/ACCOUNT-MENU.md`. Report every item and where it goes. |

⏸ Stop for Harry.

## 6. Offers tab

### 6a. Offers — `/offers`

| ID | Do this | Expect |
| --- | --- | --- |
| 6.1 | Look at the list. | Groups: live, Coming up, Ended, Drafts. Each card shows "grabbed it / used it" counts and Edit, Share it, Make a poster. |
| 6.2 | "Narrow the offers down" filter: try each option. | List narrows; empty groups say so rather than vanishing silently. |
| 6.3 | Open "How offers work". | Five steps: write it, we check it, it goes live, customers claim it, you redeem it. |
| 6.4 | "Share it" on a live offer. | Share sheet or link copied. |
| 6.5 | "Make a poster" on an offer. | New poster screen with this offer chosen. |
| 6.6 | On Free, any "Go Pro to run it" / "See Pro" buttons. | Lead to Billing. |

### 6b. New offer — `/offers/new`

Test every offer type, then every field once.

| ID | Do this | Expect |
| --- | --- | --- |
| 6.7 | "Start from one of these" starters: pick each. | Fields fill in from the starter. |
| 6.8 | Type **Percentage off**: try 0, 101, `abc`, then 20 with "What it's on" `pints`. | Errors for the bad values; the preview headline reads like "20% off pints". |
| 6.9 | **Money off**: amount `5`, on `a cut and finish`. | Headline e.g. "£5 off a cut and finish". |
| 6.10 | **2 for 1**: with and without an item. | Sensible headline both ways. |
| 6.11 | **Multi-buy**: How many `3`, For a total of `15`, item `cocktails`. | Headline e.g. "3 cocktails for £15". |
| 6.12 | **Set price**: Price `15`, What it's for `beard trim`. | Headline reads right. |
| 6.13 | **Something free**: What's free `pastry`, When they buy `Any breakfast`, then empty. | Headline with and without the condition. |
| 6.14 | **Something else**: "What's the offer?" `3rd half price`. | Uses the typed words as the headline. |
| 6.15 | Description: very long text. | A character limit or error; the preview card doesn't break. |
| 6.16 | Image: upload a landscape photo, then a portrait one, then a non-image file. | Landscape crops in place; portrait can be repositioned; non-image refused with a message under the field. |
| 6.17 | When it works: "Any time you're open", "Certain days" (tick Mon–Fri), "Certain days and times" with From after Until. | Day chips toggle; bad times error under the field. The availability line on the preview updates. |
| 6.18 | Who is it for: Everyone / New customers only. | Preview says who it is for. |
| 6.19 | Limits: "No limit", then a cap of 0, then 50. | 0 rejected; 50 accepted. |
| 6.20 | When does it end: a past date, then a date next month. | Past date rejected. |
| 6.21 | Any small print: fill and clear. | Optional; shows under the offer on the preview. |
| 6.22 | Submit with required fields empty. | Errors under each field; the "Unable to create offer" banner only for a server problem. |
| 6.23 | Submit a valid offer. | "Your offer is live", with "See your offers" and "Create another". The offer shows on the public page. |
| 6.24 | "Create another". | A clean form. |

### 6c. Edit offer — `/offers/<offerId>/edit`

| ID | Do this | Expect |
| --- | --- | --- |
| 6.25 | Open Edit on the test offer. Change the headline and save. | Saved; list shows the change. Any review rule for edited offers follows `docs/OFFER-EDIT-REVIEW.md`. |
| 6.26 | Edit an offer that has already been claimed. | Fields that can't change once claimed are locked or explained. |
| 6.27 | Delete offer → Cancel. | Dialog closes, nothing deleted. |
| 6.28 | Make a throwaway offer, then Delete offer → confirm. | It disappears from the list. |

### 6d. Used and stamped — `/used-and-stamped`

| ID | Do this | Expect |
| --- | --- | --- |
| 6.29 | Look at the page after 5.4. | Counts: offers used, stamps given, rewards handed over. The redemption from 5.4 is listed. |
| 6.30 | Undo / take back the redemption. | Asks first, then removes it and the counts drop. |
| 6.31 | "Something look wrong?" and "Who's scanning" panels. | Make sense and link where they say. |

### 6e. Events — `/events` (only shows on Growth)

| ID | Do this | Expect |
| --- | --- | --- |
| 6.32 | On Free/Pro, try opening `/business/<id>/events` directly. | "Events are part of Growth", not a broken page. Skip the rest unless Harry puts the test business on Growth. |
| 6.33 | On Growth: add an event with Title, Date, Starts only. | "Event added"; shows under Coming up. |
| 6.34 | Try Ends before Starts, a past date, and empty Title. | Errors under the fields; "Not saved" only for a server problem. |
| 6.35 | Fill Where, Price and Description too. "Instagram image" button. | Image downloads or opens. |

⏸ Stop for Harry.

## 7. Customers tab

### 7a. Customers — `/customers`

| ID | Do this | Expect |
| --- | --- | --- |
| 7.1 | Look at the page on a new business. | Counts (on your stamp card, follow your place, one stamp from a reward) at zero, and a clear empty state. |
| 7.2 | "Find someone": search for a name that isn't there, then one that is. | No-results message, then the person. |
| 7.3 | "Gone quiet" and "Nudges are part of …" panels. | Gated panels link to Billing on Free. |
| 7.4 | Download (CSV) if offered. | File downloads with the right columns. |

### 7b. Stamp card — `/stamp-card`

| ID | Do this | Expect |
| --- | --- | --- |
| 7.5 | With no card: "You haven't got a stamp card yet" → "Start a stamp card". | Three steps: The deal, The look, Check and start. |
| 7.6 | The deal: Card name empty, Stamps needed 0 and 100, Reward empty. Next. | Errors under each field. |
| 7.7 | Fill name `Coffee card`, stamps 8, reward `A free coffee of your choice`, small print optional. Next. | Moves on. |
| 7.8 | The look: change Band and Stamps colours/styles. | The card preview updates. |
| 7.9 | Back, then Next again. | Answers kept. |
| 7.10 | "Start handing it out". | Confirmation, then the card shows as on offer ("Your stamp card is on offer"). |
| 7.11 | "How stamp cards work", "For whoever's serving" → "Print the staff guide". | Explainer opens; staff guide opens at `/staff-guide/<id>`. |
| 7.12 | "Stop handing this out" → "Keep handing it out", then do it for real, then "Start handing this out again". | Each step shows the right message; state flips both ways. |
| 7.13 | Edit the card (`/stamp-card/<programId>/edit`): change the name, save. | "Save changes" works. If stamps have been given, "The deal on this card is settled" and the deal fields are locked. |
| 7.14 | "Card design" dialog → Cancel. | Nothing changes. |
| 7.15 | "Start a new card" while one exists. | Asks "Swap your stamp card?" with a way to keep the current one. |
| 7.16 | "Stamp cards issued" → "Show card"; Previous / Next paging. | Opens a card; paging works or is hidden when there is one page. |
| 7.17 | "No poster opens this card yet" notice. | Links to make a poster for the card. |

### 7c. On autopilot — `/automations`

Eight messages: Welcome, Nearly there, Reward ready, We miss you,
New offer, Welcome new followers, Birthday treat, Bring a friend.

| ID | Do this | Expect |
| --- | --- | --- |
| 7.18 | Look at the list. | All eight, each with a line saying when it sends, a switch, and sent/used counts. Ones not on the plan are marked and link to Billing. |
| 7.19 | Switch one on and off; reload. | The state sticks. |
| 7.20 | For a reward message (e.g. Birthday treat): Reward empty, Valid for 0 days, Terms very long. Save. | "Check the reward and the days." / "Those terms are too long." in the right place. |
| 7.21 | We miss you: "After no visit for (days)" 0, then 30. | 0 rejected; 30 saved. |
| 7.22 | "Change the words": edit a message and use "Drop in:" placeholders (e.g. first name). Save. | Saved; preview shows the placeholder filled. |
| 7.23 | "How they arrive" and "Keep it rare" panels. | Read well and match what the switches do. |

### 7d. How it's going — `/how-its-going`

| ID | Do this | Expect |
| --- | --- | --- |
| 7.24 | Look at the page on a new business. | Funnel (Saw your page → Tapped something → Grabbed an offer → Used it), where they found you (Instagram bio, Posters, Shared links, Everywhere else), busiest days, repeat visits. Zeros, no broken charts. |
| 7.25 | Any period / date switcher. | Changes the numbers. |
| 7.26 | "Offer by offer", "Try this", "How we count". | Each offer listed; tips and explanation readable. |
| 7.27 | Open the public page once and claim the offer as a customer (Harry, another profile). Reload. | "Saw your page" and "Grabbed an offer" go up. |

⏸ Stop for Harry.

## 8. My page tab

### 8a. Your page — `/page`

| ID | Do this | Expect |
| --- | --- | --- |
| 8.1 | Look at the sections list. | Rows such as Your offers, Your stamp card, Opening hours, Find us, Social links, A notice, Your own links — each with up/down arrows and a switch. |
| 8.2 | Move a row up and down with the arrows; reload. | Order sticks; the top and bottom arrows are disabled where they can't move. |
| 8.3 | Switch a section off; open the public page. | It's gone from the public page. Switch back on. |
| 8.4 | Rows that need something missing (e.g. "Add in profile"). | Link to the Business profile field. |
| 8.5 | A notice: type `Closed this Sunday for a wedding`, "Save notice". | Shows on the public page; clearing it removes it. |
| 8.6 | Your own links: add `Order a wholesale bag` → `yourplace.co.uk/wholesale`. Try a bad URL, an empty label. | Bad input errors under the field; a good link appears, can be moved and removed ("Remove"). |
| 8.7 | "Your link" copy / "See my page" / "View my page". | Copies the handle link; opens the public page. |

### 8b. Business profile — `/edit` and its single-field screens

Test each field on `/edit`, then each single-field screen
(`/address`, `/cover`, `/description`, `/hours`, `/logo`).

| ID | Do this | Expect |
| --- | --- | --- |
| 8.8 | Read the page. | Sections: Logo, What you're known for, Where to find you, When you're open, A photo, Handle, Colour, First offer, then the fields below. |
| 8.9 | Business name: empty, then changed. | Error when empty. Name change follows `docs/BUSINESS-EDITS.md` (may need checking before it shows publicly — report what it says). |
| 8.10 | Category: switch, then Other with the "Tell us in a few words" box. | Hint "Not listed? Pick Other…" and the extra box appear. |
| 8.11 | Description: empty, very long, normal. | Errors/limit under the field. |
| 8.12 | "Your link" / handle here. | Shows the handle; changing it sends you to Settings or is explained. |
| 8.13 | Location name, Address line 1, Address line 2 (optional). | Required fields error when empty. |
| 8.14 | Phone number: letters, an email address, `0117 496 0123`. | Rejects letters and the email ("Never put in an email"). Good number adds a Call button on the public page. |
| 8.15 | WhatsApp number: `07700 900123`. | Adds a WhatsApp button on the public page. |
| 8.16 | Contact email: `not-an-email`, then `hello@yourplace.co.uk`. | Error, then saved. |
| 8.17 | Website, Menu link, Booking link, Google review link: bad URL, then `https://example.com`. | Errors under each; good links show the matching buttons on the public page. |
| 8.18 | Opening hours and Photos on this page. | Edit or link to their own screens. |
| 8.19 | Save with nothing changed, then with a change. | Saves cleanly; "Unable to save changes" only on a real failure. |
| 8.20 | `/address`: required fields empty, then fixed. | Errors under fields; saves. |
| 8.21 | `/description`: empty, then fixed. | Same. |
| 8.22 | `/hours`: change a day, close a day, overlapping/backwards times. | Errors under the row; saves. |
| 8.23 | `/logo`: upload, zoom/reposition, "Choose another", remove. | Each works; with no logo the initials show. |
| 8.24 | `/cover`: upload a landscape photo; try the generated cover if offered. | Saves; shows on the public page. |
| 8.25 | On each single-field screen, the back link. | Returns to Business profile, and the My page tab stays highlighted. |

### 8c. QR posters — `/posters`

| ID | Do this | Expect |
| --- | --- | --- |
| 8.26 | Empty state. | "Nothing in your window yet" with "Make a poster". |
| 8.27 | `/posters/new`: "What's this poster for?" — try each: Grab an offer, Drop an offer, Start a stamp card, Follow your place, See your page, Leave a review. | Each option makes sense; ones needing setup (no offer, no card, no Google review link) say so with a way to add it. |
| 8.28 | Poster name: 1 character, 61 characters, then `Front window`. | "Give the poster a name between 2 and 60 characters…" for the bad ones. |
| 8.29 | "Next: make it yours": Layout, Small line on top, Headline, Line underneath, colours (including "Your own colours" with a hex). | Preview updates live. Bad hex rejected. |
| 8.30 | Back, then Next. | Choices kept. |
| 8.31 | "Save and print". | "Poster saved", then the print screen: Print, Download as an image, Make another poster, Back to my posters. |
| 8.32 | Press Download as an image. Don't print unless Harry says. | An image downloads. |
| 8.33 | On the poster list: "Point it somewhere else" (`/point`) → choose a different destination → Save. | "Pointed somewhere new". "Nothing to reprint" note shows. |
| 8.34 | "Change the look" (`/look`) → change colours → "Save the look"; then Cancel on a second try. | "The new look is saved"; Cancel changes nothing. |
| 8.35 | "Take it down" (`/down`) → "Keep it up", then take it down for real. | Moves to Taken down; "Bring it back" restores it ("That poster works again"). |
| 8.36 | "Retire poster" → "Keep it", then retire for real on a throwaway poster. | Dialog works both ways. |
| 8.37 | On Free, try to make a second poster. | "One poster on Free." with a way to upgrade. |
| 8.38 | Scan or open the poster's link. | Lands on what it points at. |

### 8d. Photos — `/photos`

| ID | Do this | Expect |
| --- | --- | --- |
| 8.39 | Upload a photo, then a non-image. | Photo added; non-image refused under the field. |
| 8.40 | Gallery Previous/Next, reorder or remove if offered. | Works; public page matches. |

⏸ Stop for Harry.

## 9. More tab

### 9a. Team — `/team`

| ID | Do this | Expect |
| --- | --- | --- |
| 9.1 | Read "How your team works" and "Who can do what". | Roles explained: owner, admin, member. "The staff guide" → Open it works. |
| 9.2 | Invite: Email empty, then `not-an-email`. | Errors under the field. |
| 9.3 | Invite `staff+run1@example.com` as a member ("What they can do"). | Listed as pending. |
| 9.4 | Send again; Cancel the invite (confirm dialog → Cancel, then for real). | Each shows a success message. |
| 9.5 | Invite again, then Harry (or you in another profile) opens the invite link from the local inbox and accepts. | Member appears in the team list. |
| 9.6 | Change the member's role to admin and back. | Saves. |
| 9.7 | Remove → Cancel, then Remove for real. | Gone from the list. |
| 9.8 | Transfer ownership ("New owner's email"): open it and Cancel only. Don't transfer. | Dialog explains what happens. |

### 9b. Billing — `/billing`

| ID | Do this | Expect |
| --- | --- | --- |
| 9.9 | Read the page on Free. | Plans with Monthly / Yearly switch, "Compare plans", "How you pay", "Receipts", "Leaving", "Is it paying for itself?", Billing help. Prices match `lib/billing.ts`. |
| 9.10 | Switch Monthly ↔ Yearly. | Prices change; yearly saving is right. |
| 9.11 | Choose Pro → Stripe Checkout. Confirm it says Test mode, pay with `4242 4242 4242 4242`, any future date, any CVC. (Needs `stripe listen` running — see CLAUDE.md.) | Back on Billing: "You're signed up" or the waiting screen, then the plan shows. "Check again" works if it's slow. |
| 9.12 | Cancel Checkout on a second try. | "Checkout cancelled". |
| 9.13 | Card and billing details / receipts buttons. | Open the Stripe portal (test). |
| 9.14 | `/billing/cancel`. | "Before you cancel": What stops, What doesn't, the smaller-plan suggestion, "Keep my plan". Don't cancel unless Harry says. |
| 9.15 | Now on Pro: revisit gated things (second poster, Customers nudges, autopilot). | They unlock. |

### 9c. Settings — `/settings` and `/settings/notifications`

| ID | Do this | Expect |
| --- | --- | --- |
| 9.16 | Read the page. | Your sign-in, What we tell you about, Your handle, Take a break, Looking for something else? (links to Business profile, Billing, Team). |
| 9.17 | "Change handle" → Cancel; then change to a taken one; then to a free one. | Taken refused; free one saves and the public link changes. Warn Harry first: old posters/bio links may stop working. |
| 9.18 | Notification switches: An offer is fully claimed, An offer is running low, Your day in numbers. Toggle each; reload. | States stick. |
| 9.19 | "Tell me when an offer has this many left": 0, -1, 5. | Bad values rejected; 5 saved. |
| 9.20 | "Change these" → `/settings/notifications`. | Opens and matches. |
| 9.21 | "Close this business" → "Keep it open". Then, on the second (throwaway) test business only, close it for real (type the confirmation). | Home shows "This business is closed" with Reopen. |
| 9.22 | Reopen. | Business back; "We couldn't reopen it" only on failure. |

⏸ Stop for Harry.

## 10. What a team member sees

Sign in as the accepted member from 9.5 (redo 9.3–9.5 if removed).

| ID | Do this | Expect |
| --- | --- | --- |
| 10.1 | Look at the nav. | Only Home and "Used and stamped". No Customers, My page or More. |
| 10.2 | Type `/business/<id>/offers`, `/edit`, `/billing`, `/team` directly. | Refused or redirected; no screen full of buttons that fail. |
| 10.3 | Scan / look up a code. | Works. |
| 10.4 | Avatar menu. | Matches the member case in `docs/ACCOUNT-MENU.md`. |

⏸ Stop for Harry.

## 11. Across every screen

| ID | Do this | Expect |
| --- | --- | --- |
| 11.1 | Resize to 390 × 844. Visit Home, Offers, New offer, Stamp card, Your page, Business profile, Posters, Billing, Settings. | Bottom tabs instead of the rail; nothing cut off or scrolling sideways; buttons at least 44px. |
| 11.2 | On each tab, the pills row above the title. | Shows the tab's screens, highlights the current one; deeper screens show a back link instead. |
| 11.3 | Throttle the network (DevTools → Slow 4G) and load each tab. | A skeleton shaped like the page shows first (`docs/DASHBOARD-PAGES.md`), not a blank screen or a jump. |
| 11.4 | Search every page's text for "loyalty". | Never appears. |
| 11.5 | Collect console errors seen across the run. | Listed in the final report. |

---

## At the end

Give Harry:

1. The full log table (ID, result, what you saw, his comments).
2. A short list of the Fails and Odds, worst first.
3. Every console error, with the screen it came from.
4. What test data was left behind (businesses, offers, posters, team
   invites) so it can be cleared, or `npm run db:reset` run.

---

## Before you start: run the screen audit

`npm run audit:screens` walks all 25 screens signed in as the sample
owner and measures what a person cannot reliably eyeball:

- a button under 44px
- text under 4.5:1 against its real composited background
- the word this project does not use
- a broken image
- a screen that scrolls sideways

It exits non-zero if anything is wrong, so it belongs in front of a
launch rather than in somebody's memory. `AUDIT_WATCH=1` shows the
browser; `AUDIT_APP`, `AUDIT_INBOX` and `AUDIT_OWNER` point it
elsewhere.

Do that first. It takes a minute and clears the whole class of finding
that run 2 spent most of its time on, which leaves this script for the
things only a person can judge: whether the words are right, whether
the thing it did was the thing you wanted, and whether you would know
what to do next.

Two things it is deliberately built around, because both produced
confident nonsense first time:

1. A dashboard draws its nav twice, for the rail and for the phone. The
   hidden copy measures 1.14:1 unless `checkVisibility` is asked about
   the ancestors.
2. Tailwind reports `oklab(... / 0.6)` for an alpha blend, and the
   nearest background may be a 5% tint over something else. Painting the
   stack onto a 1x1 canvas and reading the pixel lets the browser do the
   conversion and the compositing; parsing the string does not.

It skips tabs, chips and switches on the 44px check, because
`docs/restyle/DESIGN.md` allow-lists them -- an audit that reports a
known exception every run teaches people to ignore it.

## If you drive the browser from a script, close it in a `finally`

Run 3 ended with a suite that took 45 minutes and failed five tests,
none of them real. The cause was eighteen orphaned `headless_shell`
processes: the walk scripts were written as

```js
const browser = await chromium.launch();
// … steps, any of which may throw …
await browser.close();
```

and several threw a `TimeoutError` on a selector that had moved. Each
one left its browser running. The suite runs a single worker, so
seventeen extra browsers took the machine's load average to 29 and the
suite slowed to a third of its pace; `page.goto` then timed out in
`admin-overview` and four other specs, which looks exactly like a bug
and is not one.

So: `try { … } finally { await browser.close(); }`, and before trusting
a suite's numbers, check

```bash
pgrep -f headless_shell | wc -l     # should be 0 before you start
uptime                              # load should be single digits
```

A stopped run also skips its teardown, so its users and businesses stay
behind and the next run inherits them. Clearing the orphans and the
leftovers took the same suite from 5 failed in 45 minutes to **359
passed, 0 failed, in 8.1 minutes** -- faster than the baseline.
