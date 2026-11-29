-- The editor asks two questions where it used to ask one.
--
-- docs/restyle/mockups/57-dashboard-offer-editor-desktop.html asks
-- "What do they get?" and "When they buy", because that is how a
-- freebie is actually offered: a flat white, with any breakfast. We
-- had one field and people wrote both into it, which is why the item
-- limit kept looking too short.
--
-- The condition is its own column so the headline can be rebuilt from
-- parts, the same way kind_value and kind_quantity already are.

alter table public.offers
  add column if not exists kind_condition text;

-- Same shape as kind_item: trimmed, and short enough to read on a
-- ticket.
alter table public.offers
  drop constraint if exists offers_kind_condition_shape;

alter table public.offers
  add constraint offers_kind_condition_shape check (
    kind_condition is null
    or (
      kind_condition = btrim(kind_condition)
      and length(kind_condition) between 1 and 24
    )
  );

comment on column public.offers.kind_condition is
  'What they have to buy to get it ("any breakfast"). Null when the offer has no condition. lib/offer-kinds.ts builds the headline from this and kind_item.';
