-- Three things Today's checklist has to remember, per shop.
--
-- The checklist on Today (docs/restyle/mockups/91 to 93) works every
-- step out from real data except these, which have nowhere else to
-- live:
--
--   bio_link_copied_at   Nothing can see inside somebody's Instagram
--                        bio. Pressing "Copy my link" is the only
--                        moment we know about, so it is taken as the
--                        answer. A step that can never be ticked is
--                        worse than one ticked a little early.
--
--   setup_hidden_at      "Hide for now" puts the card away and leaves
--                        a "Finish setting up" link in its place. Per
--                        shop rather than per person: somebody running
--                        two shops has finished one and not the other.
--
--   setup_done_seen_at   The "You're set" card is shown once and never
--                        again, so the moment it is dismissed has to
--                        survive a reload.
--
-- All three are on businesses rather than business_members for the
-- same reason: they describe the shop's progress, not the reader's.
--
-- No backfill. Every existing shop has these null, which is right:
-- none of them has pressed "Copy my link", so none is finished, so
-- none sees the "You're set" card for work it did months ago. A shop
-- that is otherwise complete sees one step left and a card it can
-- hide.

alter table public.businesses
  add column if not exists bio_link_copied_at timestamptz,
  add column if not exists setup_hidden_at timestamptz,
  add column if not exists setup_done_seen_at timestamptz;

comment on column public.businesses.bio_link_copied_at is
  'When the shop last pressed "Copy my link" on Today. Stands in for "the link is in their bio", which nothing can check (20270408090000).';

comment on column public.businesses.setup_hidden_at is
  'When the shop pressed "Hide for now" on the setup checklist. Null means show it (20270408090000).';

comment on column public.businesses.setup_done_seen_at is
  'When the shop dismissed the "You''re set" card. Set once; it never shows again (20270408090000).';

-- No grant: authenticated already holds UPDATE on the table, and
-- businesses_update_admins decides who may write to which row. A new
-- column inherits that.
