-- Four more messages, words a business can change, and a limit on how
-- often one person hears from them.
--
-- The four that exist keep their rewards, their settings and their
-- behaviour. What is new:
--
--   card_welcome   when somebody starts a stamp card
--   nearly_there   one stamp from the reward
--   reward_ready   the card is full
--   new_offer      already sent today, but never a card on this page
--
-- Three of them carry no voucher, which the table could not hold: it
-- required a reward of three characters or more. So reward is
-- nullable now and the length check only applies when there is one.

alter table public.business_automations
    drop constraint if exists business_automations_kind_check;

alter table public.business_automations
    add constraint business_automations_kind_check
    check (kind in (
        'card_welcome', 'nearly_there', 'reward_ready', 'winback',
        'new_offer', 'welcome', 'birthday', 'brought_a_friend'
    ));

alter table public.business_automations
    alter column reward drop not null;

alter table public.business_automations
    drop constraint if exists business_automations_reward_check;

alter table public.business_automations
    add constraint business_automations_reward_check
    check (
        reward is null
        or (char_length(trim(both from reward)) between 3 and 120)
    );

-- The one line the business writes. Null means ours, which is held in
-- lib/automations.ts: storing a copy of the default would freeze it
-- at whatever it said the day they first opened the page.
alter table public.business_automations
    add column if not exists message text;

alter table public.business_automations
    drop constraint if exists business_automations_message_check;

alter table public.business_automations
    add constraint business_automations_message_check
    check (
        message is null
        or (char_length(trim(both from message)) between 20 and 240)
    );

-- New offer has been going out since before it was a switch, and its
-- default is on. A row per business, written now, so turning it into
-- a card does not quietly turn it off for everybody who already has
-- followers expecting it.
insert into public.business_automations (business_id, kind, enabled, reward)
select b.id, 'new_offer', true, null
from public.businesses b
on conflict (business_id, kind) do nothing;

-- Every message we send that is not a voucher, and when.
--
-- This is what makes "once per card per cycle" true rather than
-- hoped for. cycle is the card's rewards_redeemed at the time, so a
-- stamp taken off and put back on is the same cycle and cannot fire
-- a second one; filling the card, taking the reward and starting
-- again is a new cycle and can.
--
-- held_until is the one-a-day rule: a nudge that lost its place in
-- the queue is kept here with tomorrow's date rather than dropped,
-- and the next run decides whether it is still true.
create table if not exists public.automation_sends (
    id uuid primary key default gen_random_uuid(),
    business_id uuid not null references public.businesses(id) on delete cascade,
    kind text not null,
    -- One of these two says who. A guest card has no account.
    user_id uuid references auth.users(id) on delete cascade,
    guest_email text,
    -- Set for the three stamp card messages.
    card_id uuid references public.loyalty_cards(id) on delete cascade,
    cycle integer not null default 0,
    sent_at timestamptz,
    held_until date,
    created_at timestamptz not null default timezone('utc', now()),
    constraint automation_sends_who_check
        check (user_id is not null or guest_email is not null)
);

-- Once per card per cycle, for the three that are about a card.
create unique index if not exists automation_sends_card_cycle_idx
    on public.automation_sends (business_id, kind, card_id, cycle)
    where card_id is not null;

-- And once per person per day for the rest, which is what the daily
-- rule is counting.
create index if not exists automation_sends_day_idx
    on public.automation_sends (business_id, user_id, sent_at);

create index if not exists automation_sends_held_idx
    on public.automation_sends (held_until)
    where held_until is not null;

alter table public.automation_sends enable row level security;

-- Nobody reads this from the browser. It is written by the service
-- role in the daily run and read by the page through a count, which
-- goes through its own function below.
revoke all on public.automation_sends from anon, authenticated;

-- What the page shows under each card: how many went out in the last
-- thirty days. Security definer because the table itself is closed,
-- and scoped to a business the caller is actually on.
create or replace function public.automation_send_counts(requested_business_id uuid)
returns table (kind text, sent bigint)
language sql
stable
security definer
set search_path = public
as $$
    select s.kind, count(*)
    from public.automation_sends s
    where s.business_id = requested_business_id
      and s.sent_at is not null
      and s.sent_at > now() - interval '30 days'
      and public.is_business_member(requested_business_id, 'member')
    group by s.kind;
$$;

grant execute on function public.automation_send_counts(uuid) to authenticated;
