-- Who is due a stamp card message, and why.
--
-- The three that carry no voucher. They are picked here rather than
-- in the app for the same reason the vouchers are: the plan check and
-- the consent check belong next to the data, where a second caller
-- cannot forget them.
--
--   card_welcome   Pro.    Service. Everyone holding a card, guests
--                          included. Once per card.
--   nearly_there   Growth. A nudge, so it waits for a yes and only
--                          goes to followers who want emails.
--   reward_ready   Pro.    Service. Once per fill.
--
-- "Once per fill" is the cycle: the card's rewards_redeemed at the
-- time. A stamp taken off and put back on is the same cycle and
-- cannot fire twice; taking the reward and starting again is a new
-- one and can. automation_sends holds that, with a unique index.
--
-- Nothing is written here. The caller sends first and records what
-- actually went out, so a failed send comes back round next run
-- rather than being marked done.
create or replace function public.automation_messages_due()
returns table (
    kind text,
    business_id uuid,
    business_name text,
    card_id uuid,
    cycle integer,
    email text,
    first_name text,
    stamps integer,
    stamps_required integer,
    stamps_left integer,
    reward text,
    message text,
    unsubscribe_token uuid
)
language sql
stable
security definer
set search_path = public
as $$
    with cards as (
        select
            c.id as card_id,
            c.program_id,
            c.user_id,
            c.stamps,
            c.rewards_redeemed as cycle,
            c.created_at,
            c.finished_at,
            p.business_id,
            p.stamps_required,
            p.reward,
            b.name as business_name,
            -- An account's address, or the one a guest gave us.
            coalesce(u.email::text, c.guest_email) as email,
            coalesce(
                nullif(split_part(coalesce(u.raw_user_meta_data->>'full_name', ''), ' ', 1), ''),
                nullif(split_part(coalesce(c.guest_name, ''), ' ', 1), '')
            ) as first_name
        from public.loyalty_cards c
        join public.loyalty_programs p on p.id = c.program_id
        join public.businesses b on b.id = p.business_id
        left join auth.users u on u.id = c.user_id
        where b.approval_status = 'approved'
          and b.closed_at is null
          and p.is_active
          and p.closed_at is null
          and c.finished_at is null
          and coalesce(u.email::text, c.guest_email) is not null
    ),
    -- Whether this person has said yes to hearing from this business.
    -- A guest card has nobody to have said it, so it has no consent
    -- and gets no nudges -- only the two service messages.
    consent as (
        select
            f.business_id,
            f.user_id,
            f.unsubscribe_token
        from public.business_followers f
        left join public.account_notification_settings s on s.user_id = f.user_id
        where f.emails_enabled
          and coalesce(s.followed_business_emails_enabled, true)
    ),
    switched_on as (
        select a.business_id, a.kind, a.enabled, a.message
        from public.business_automations a
    )
    -- 1. Welcome: a card that has never had one.
    select
        'card_welcome'::text,
        c.business_id,
        c.business_name,
        c.card_id,
        c.cycle,
        c.email,
        c.first_name,
        c.stamps,
        c.stamps_required,
        greatest(c.stamps_required - c.stamps, 0),
        c.reward,
        s.message,
        null::uuid
    from cards c
    left join switched_on s on s.business_id = c.business_id and s.kind = 'card_welcome'
    where public.business_has_pro(c.business_id)
      -- No row means on, which is the kind's default. isOn() in
      -- lib/automations.ts says the same thing on the other side.
      and coalesce(s.enabled, true)
      and c.created_at > now() - interval '7 days'
      and not exists (
          select 1 from public.automation_sends x
          where x.business_id = c.business_id
            and x.kind = 'card_welcome'
            and x.card_id = c.card_id
      )

    union all

    -- 2. Nearly there: one stamp short, and they asked to hear from us.
    select
        'nearly_there'::text,
        c.business_id,
        c.business_name,
        c.card_id,
        c.cycle,
        c.email,
        c.first_name,
        c.stamps,
        c.stamps_required,
        1,
        c.reward,
        s.message,
        k.unsubscribe_token
    from cards c
    join consent k on k.business_id = c.business_id and k.user_id = c.user_id
    left join switched_on s on s.business_id = c.business_id and s.kind = 'nearly_there'
    where public.business_has_growth(c.business_id)
      -- Off until a business turns it on, so no row means no.
      and coalesce(s.enabled, false)
      and c.stamps = c.stamps_required - 1
      and not exists (
          select 1 from public.automation_sends x
          where x.business_id = c.business_id
            and x.kind = 'nearly_there'
            and x.card_id = c.card_id
            and x.cycle = c.cycle
      )

    union all

    -- 3. Reward ready: full, and not yet told this time round.
    select
        'reward_ready'::text,
        c.business_id,
        c.business_name,
        c.card_id,
        c.cycle,
        c.email,
        c.first_name,
        c.stamps,
        c.stamps_required,
        0,
        c.reward,
        s.message,
        null::uuid
    from cards c
    left join switched_on s on s.business_id = c.business_id and s.kind = 'reward_ready'
    where public.business_has_pro(c.business_id)
      and coalesce(s.enabled, true)
      and c.stamps >= c.stamps_required
      and not exists (
          select 1 from public.automation_sends x
          where x.business_id = c.business_id
            and x.kind = 'reward_ready'
            and x.card_id = c.card_id
            and x.cycle = c.cycle
      );
$$;

revoke all on function public.automation_messages_due() from anon, authenticated;
