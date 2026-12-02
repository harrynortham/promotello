# The account menu: who sees what

The menu behind the avatar, in every situation it has to cope with.

Drawn in `docs/restyle/mockups/123-avatar-menu-who-sees-what.html`,
which replaces the menu in mockups 84, 86 and 120. **This file is the
situations, not the design.** A redraw changes how the rows look; it
does not change who should see which ones, and that is the part that
keeps being got wrong.

Built in `components/site/user-menu.tsx`.

## Why this is written down

The menu looks like one component and is really five. Every time it is
touched, the cases that are not the author's own account go unnoticed:

- An owner was shown the **customer** list, so "Business dashboard"
  sat below "My vouchers" as if it were an afterthought.
- Adding two rows to it produced **three** dashboards on one menu --
  "My dashboard", "Dashboard" and "Business dashboard".
- Deduplicating them by address removed the wrong one, because an
  owner with several places has a "My dashboard" that points at the
  chooser, which is the same address as the row it was meant to
  replace.
- Somebody on a place's **team** has never been considered at all. They
  get the customer menu, with no way to the one screen they are there
  for.

None of that showed up in a screenshot of the author's own account.
All of it showed up the moment somebody signed in as somebody else.

## The five

Everyone sees the same tail, in this order, at the bottom:

| Row | Where it goes | Shown |
|---|---|---|
| My stamp cards | `/dashboard/stamp-cards` | Always for a customer. For an owner or staff, only if they hold one |
| My offers | `/dashboard/redemptions` | Same rule |
| Notifications | `/notifications` | Always, with the unread count |
| Account settings | `/account` | Always |
| Sign out | — | Always |

What sits above it:

### Customer, no shop

Nothing above the tail. Just before Sign out, the one offer that is
not for them yet: the label **"Run a business?"** over the action
**"Claim your free page"** → `/business/register`.

The label is doing real work. "Claim your free page" alone is the main
button a stranger sees, and to somebody who already has an account
"your free page" reads as the page they have rather than one for a
shop they may not run. See `docs/VOICE.md`.

### Owner, one shop

The place's name as a label, then:

| Row | Where it goes |
|---|---|
| Dashboard | `/business/<id>` |
| View my page | `/@<handle>`, with the handle shown underneath |

### Owner, still setting up

The same, except **Dashboard** becomes **Finish setting up** →
`/business/setup/<id>`.

"Still setting up" means the page has not reached our queue:
`approval_status` is `pending` and `review_requested_at` is null. That
is the bar `queue_business_if_ready()` holds it to
(`20270123090000_the_queue_fills_itself.sql`) -- the description, the
address and the hours. Do not invent a second definition of finished.

### Owner, several places

A label reading **"Your places"**, then each place by name with its
state beside it -- **Live** or **Still setting up** -- then:

| Row | Where it goes |
|---|---|
| All my places | `/business/dashboard`, with "N more" when the list is capped |
| And add another | `/business/setup/new` |

No "View my page": with several places there is no "my page" to open,
and picking one would be picking wrong most of the time.

At most `MOST_SHOPS_SHOWN` are named. The mockup draws two; the sample
account runs twenty-one, and naming them all pushes Notifications and
Sign out off the bottom of the screen.

### Staff on someone's team

A member of a place who does not own it. The place's name, then:

| Row | Where it goes |
|---|---|
| Scan a customer | `/business/<id>` (Home, where the scanner is) |
| You're on the team | not a link -- a note saying why the rest is missing |

Straight to the one thing they are there for, and none of the settings
they cannot change. Owner is `business_members.role = 'owner'`;
anything else is staff, and `admin` counts as running the place
wherever that distinction is drawn.

The menu is not the only place this applies:

- Signing in with nothing asked for lands a member on
  `/business/<id>` -- Home, where the scanner is (`landingFor()` in
  `lib/landing.ts`). It used to be the redemptions page, because that
  was where you scanned; Used and stamped is a record now, and Home
  opens with the scanner already up for a member.
- Today draws no setup checklist for a member. The steps are the
  owner's to finish, and "So far" is rendered outside that branch so
  hiding one does not hide both.
- Nothing sells the plan to a member: no "Go Pro" in the rail, no
  "See Pro" card on Offers. Buying it is the owner's business.

This was an open question and is now decided. The rail gives a member
Home and "Used and stamped" and nothing else: Offers, Customers, My
page and More are all `manageOnly`, and the offers group collapses to
the one screen they can use.

Decided with it, on Home: the scanner opens for them without waiting
for a checklist that is the owner's to finish; the invitation to
write an offer is not drawn for them; and neither is anything that
asks for a payment card, because Billing is behind a tab they cannot
open.

Per poster, the same rule: a member prints one again, and does not
point it somewhere else, change its look or take it down. The routes
behind those already turn them away, so drawing them offered three
doors that do not open -- which is the shape every bug on this list
takes.

## Before changing it

The places query must be scoped to the person
(`.eq("user_id", …)`). A member may read the whole team under the RLS
policy, so without it the list comes back with everybody's row: a place
appears once per member, and somebody on the team inherits the owner's
row and the owner's menu with it. That is not a theoretical worry --
it is what happened the first time this was built.

Sign in as each of the five and look. The data for four of them is a
`business_members` row and a place, which
`node --env-file=.env.local` can make in a few lines against the local
stack. A screenshot of one account proves nothing about the others --
that is how every bug listed at the top of this file got in.
