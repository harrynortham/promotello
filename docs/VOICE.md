# How Promotello writes

The voice is **your mate who knows the street**. Short, spoken, local and
specific. The reader is a café owner between customers, or somebody
deciding in ten seconds whether to walk in.

This file was rewritten in November 2026 for the restyle
(`docs/RESTYLE-PLAN.md`). It replaces the voice written down a month
earlier, which was accurate about the product and too careful about
everything else. What survived is below, and it survived for a reason
each time: a rule about what is true, or a rule about where a sentence
lives.

`docs/restyle/DESIGN.md` holds the before-and-after table. This file holds
the rules.

## The voice

**Short and spoken.** "Pop in before 11", not "Valid until 11:00". Read it
aloud; if you would not say it to somebody across a counter, write it
again.

**Local and specific.** Real things and British words: cuppa, pop in, on
the house, down the road. Specifics beat adjectives — "a code lasts an hour
and works once" beats "secure, time-limited codes".

**Verbs with a bit of grab.** Grab, nab, pop in, stamp, drop.

**Words before numbers.** "12 people grabbed your offer", then the figure.
A number on its own makes the reader do the work.

**One wink per screen.** One playful line. The rest plain. A page of jokes
is a page nobody trusts with their money.

**Lead with the problem, not the mechanism.** "A stamp card that never gets
lost in a coat pocket", not "digital stamp card functionality".

**Say why.** Every instruction earns its place by naming what it gets you:
"Put it in your window, so passers-by find your offers." A step with no
reason attached is a step people skip.

**Admit the limits.** The product is early. "It works from day one with
your own customers, and gets better as your street joins" is worth more
than a claim a sceptical owner can disprove in one click.

**Turn it up for customers, to the point for owners.** A customer is being
invited. An owner is being told something about footfall or money.

**Straight where it matters.** Errors, payments, legal text and anything
somebody reads when they are already annoyed: plain, specific, no wink.

**Avoid:** dated slang, strings of emoji or exclamation marks, "leverage",
"solutions", "engage your audience", "seamless", "powerful", "simply".

## The rules

| Rule | Example |
| --- | --- |
| British English | organise, colour, licence (noun) |
| Contract, everywhere | "it's", "you'll", "isn't" — not "it is not" |
| No exclamation marks | "Happy birthday, Mike" — the reward carries the warmth |
| No comma before the final *and* / *or* | "offers, posters and stamp cards" |
| Straight apostrophes | `'` not `’` |
| Spaced em dashes | "security — all in one place" |

**The comma rule is about lists, not clauses.** "Hand over the reward, mark
it redeemed, and the card starts again" keeps its comma: the last part is a
clause with its own subject, and taking it out makes a run-on.

Headings are no longer held to sentence case, and place names are no longer
avoided for reasons of style. `docs/MULTI-CITY.md` still governs what a
page may say about where it is, which is a different question.

## Say the same thing the same way

One name per thing. Copy that appears twice is copy that will disagree.

| Say | Not |
| --- | --- |
| stamp card | stamp card, loyalty programme, points card |
| offer | promotion, deal, voucher (the thing a business creates) |
| your page (the public one) | your profile |
| staff guide | till guide |
| Add a stamp | Add stamp |
| staff scan it on their phone | scan it at the till |
| by the counter | by the till |
| No new hardware | No new till |

**"Stamp card", always, and "loyalty" nowhere.** Not in copy, not in a
route, not in a table, a column, a function, a variable or a comment. It
used to be only a wording rule, with the database left to call it what it
liked; that is over. The names a developer reads are the words a customer
reads, and a developer who sees `loyalty_cards` all day writes "loyalty
card" into a page eventually.

A competitor's product name is not covered by this: Square Loyalty is
called Square Loyalty, and `docs/ROADMAP.md` names it. So is the industry
category, where the market is being described rather than this product.

Nor is the blog. `content/blog/digital-vs-paper-loyalty-cards.mdoc` and
`how-many-stamps-loyalty-card.mdoc` are named after what somebody types
into Google, and nobody searches for "stamp card". The product does not
say "loyalty"; the blog answers the people who do.

A unit test fails the build if the word appears under `app`, `lib` or
`components`.

**Social icons go in one order, everywhere:** Instagram, Facebook, X,
YouTube, LinkedIn, TikTok. `SOCIAL_ORDER` in `lib/social-links.ts` is the
order, and `tests/unit/social-links.test.ts` and
`tests/unit/email-signature.test.ts` fail if one list is reordered on its
own. A list with only some of them keeps the same relative order. The site
footer shows Instagram alone, which is a design decision in
`docs/restyle/mockups/18-site-footer.html`, not a reordering.

**Name a button exactly as it reads.** Someone following an instruction is
looking at the screen while they read it.

**The same words must mean the same thing to whoever is reading.** One
wording per action is the rule above, and this is the exception that
proves it: when the same button is shown to two kinds of reader, check
it cannot be read two ways before reusing the words.

"Claim your free page" is the main button for somebody who has never
been here, and it matches the home page hero. Offered unchanged to a
signed-in customer it stops being plain — they have an account, so
"your free page" can read as the page they already have rather than one
for a business they may not run.

The fix is a label above it rather than different words in it:

| Who is reading | What they are offered |
| --- | --- |
| Signed out | **Claim your free page** |
| Signed in, runs a place | **Go to my dashboard** |
| Signed in, no place | **My stamp cards and offers**, and lower down, under the label **Run a business?**, the same **Claim your free page** |

The question disambiguates in three words and stops a bare imperative
telling most customers to do something that is not for them — while
the action itself keeps one wording everywhere, which is the rule
above. Two strings for one action would have been the smaller problem
solved by making a bigger one.

## Promotello is not only for shops

A shop is one of the trades we are for. The others are restaurants,
pubs, cafes, salons, gyms, barbers, garages and everything else on a
high street, and "your shop" tells every one of them that the product
was built for somebody else.

**This rule overrides the wording in any mockup.** The mockups were
drawn before it and say "shop" throughout; take the look from them
and the words from here.

| Where | Say |
| --- | --- |
| To an owner, about theirs | **your place** — "Set up your place", "Get people into your place" |
| When you know the name | **the name** — "Odd Sock Coffee's page", never "this shop's page" |
| Billing, legal, settings, account deletion, admin, money emails | **business** — "Business profile" stays |
| Choosing between several | "Which one are you working on?", "Add another place", "All my places", "Switch place" |
| Customer side | "Places you follow", and the tab is **Places** |
| Inviting an owner | **Run a business?** |
| Listing trades | shops may appear as one of several: "cafes, restaurants, barbers, salons and shops" |

Keep "shop" where it is literally one: coffee shop, barber shop, print
shop, a sample business that is a shop, and anything a business typed
itself. Never "venue", "store", "outlet" or "establishment".

### The counter

Staff know what the counter is; a customer reading "at the counter" on
their phone is being told where to stand by a stranger.

| Before | After |
| --- | --- |
| Show it at the counter | **Show it when you pay** |
| used it at the counter | **used it** |
| "At the counter" as a screen title | **Used and stamped** |
| Staff "Scan at the counter" | **Scan a customer** |

Never "at the till".

### And

"A poster for your window" is just **a poster**, unless the sentence is
about a window on purpose. Keep "Your street's waiting" and "Get the
street through your door" — the street is the place, not the trade.
Keep "stamp card", "offer", "team" and "staff".

`tests/unit/the-word-is-place.test.ts` enforces the banned phrasings
and holds the allow-list for the literal cases.

## Two things that are true, whatever the tone

These are not matters of taste, and the restyle did not loosen them.

**Numbers come from code, never from the keyboard.** Prices, trial lengths,
plan limits and the number of founding places are in `lib/billing.ts` and
`lib/founding-places.ts`. Write `freeFor(TRIAL_DAYS)`, never "30 days".

This is the rule that was broken most. Nine places told a business its
trial was 30 days while it was being offered 90, including a help panel
sitting on the billing page whose own heading said three months.
`tests/unit/trial-length-is-not-typed-out.test.ts` now fails if a trial
length is typed out, and it found the ninth itself. The restyle mockups
have prices written into them and at least one is wrong; the mockups are
drawings, not a source.

**Copy does not claim the product does something it does not do.** The
review found four sentences that were simply untrue: "Card required" where
Checkout takes no card, "You're also listed in the Bristol directory" to a
business that was not, "VAT included" when we are not VAT registered, and
"Only you can add stamps" when any team member can. Each had been read many
times.

Never "till", anywhere a person reads it. A voucher is never redeemed
"at the till", because staff scan a QR code on their own phone and
`llms.txt` says in as many words that there is no till integration. That
much was always a truth rule rather than a wording one, which is why it
survived the rewrite.

The rule used to stop there and allow a poster to go "by the till",
a till being a place rather than our mechanism. It no longer does: the
word kept coming back through that gap, in posters, help, the FAQ and
the legal page, and a rule with an exception in it is a rule nobody can
apply from memory. **A poster goes by the counter.** One word, no
judgement call.

The one place "till" survives is `llms.txt` saying there is no till
integration, where naming the thing is the whole point of the sentence.
Code comments use it too, as shorthand for the screen staff scan on;
nobody reads those but us.

## One place decides each sentence

These are already the single source for what they say, and new copy joins
them rather than repeating them:

| What | Where |
| --- | --- |
| An offer's headline | `lib/offer-kinds.ts` |
| When an offer can be used | `availabilityLine()` in `lib/schedule.ts` |
| Prices, plans, trials, founding places | `lib/billing.ts` |
| What a notification says | `lib/notifications.ts` |
| Why something was declined or suspended | `lib/review-reasons.ts` |
| What is left to set up | `lib/setup-steps.ts` |
| The dashboard's five destinations | `lib/dashboard-nav.ts` |

`lib/review-reasons.ts` shows the shape to copy: the code is stored on the
row and the sentence is rebuilt on every read, so the email, the
notification, the dashboard and the help article cannot drift.

## Before it ships

**Does the product do this?** See above. It is the rule that has been
broken in the ways that matter most.

**Read it where it will be read.** A page in the browser, an email rendered
through its builder, a printed sheet on paper. "Free late checkout: Free
late checkout" is invisible in source and obvious in an inbox.

**Who is reading, and how committed are they?** A business owner has signed
up and will persevere. A customer is deciding in ten seconds.

## The words the automatic messages send

Eight defaults, in `lib/automations.ts`. A business can replace any of
them; these are what they start as, and what to match when writing a
ninth.

| Message | Default |
|---|---|
| Welcome (stamp card) | Welcome to {business}. Show it when you pay for your first stamp. {stamps left} more and the next one's on the house. |
| Nearly there | One more stamp to go. Next up: {reward}. See you soon? |
| Reward ready | Your card's full. {reward} is waiting when you pay. |
| We miss you | It's been a while. Pop in this week and we'll add an extra stamp. |
| New offer | New at {business}: {offer}. Grab it while it's on. |
| Welcome new followers | Thanks for following {business}. To get you started: {reward}. |
| Birthday treat | Happy birthday from {business}. On us today: {reward}. |
| Bring a friend | Thanks for bringing a friend to {business}. For you: {reward}. |

**{reward} is a phrase, not a noun.** It holds whatever the business
typed into the reward field -- "A free coffee of your choice", not
"coffee" -- so a line reading "your next {reward}" comes out as "your
next A free coffee of your choice". Let it stand on its own, after a
colon or as the subject. A unit test enforces this.
