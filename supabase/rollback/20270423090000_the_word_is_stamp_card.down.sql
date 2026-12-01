-- Undo of 20270423090000_the_word_is_stamp_card.sql.
--
-- Not a migration: it lives here so it is never applied by accident.
-- Run it by hand only if the rename has to be backed out before the
-- new code is live.
--
-- It is a rename back, so no data moves. Run it in one transaction.

begin;

-- The temporary compatibility layer goes first, or the views will
-- collide with the tables they are about to become again.
drop view if exists public.loyalty_programs;
drop view if exists public.loyalty_cards;
drop view if exists public.loyalty_events;

-- The functions, back to the names the old code calls.
alter function public.add_stamp(text) rename to add_loyalty_stamp;
alter function public.claim_guest_stamp_cards() rename to claim_guest_loyalty_cards;
alter function public.enforce_stamp_card_ceiling() rename to enforce_loyalty_card_ceiling;
alter function public.enforce_stamp_card_plan() rename to enforce_loyalty_plan;
alter function public.freeze_issued_stamp_card() rename to freeze_issued_loyalty_card;
alter function public.get_guest_stamp_card(uuid) rename to get_guest_loyalty_card;
alter function public.join_stamp_card(uuid) rename to join_loyalty_program;
alter function public.join_stamp_card_as_guest(uuid, text, text) rename to join_loyalty_program_as_guest;
alter function public.redeem_stamp_card_reward(text) rename to redeem_loyalty_reward;
alter function public.refuse_closed_business_stamp_card() rename to refuse_closed_business_loyalty;
alter function public.replace_stamp_card(uuid, text, integer, text, text, text, text, text, text) rename to replace_loyalty_card;
alter function public.staff_get_stamp_card(text) rename to staff_get_loyalty_card;

-- The stored values and the checks that list them.
alter table public.bio_sections drop constraint if exists bio_sections_kind_check;
update public.bio_sections set kind = 'loyalty' where kind = 'stamp_card';
alter table public.bio_sections add constraint bio_sections_kind_check check (
    kind = any (array['notice','offers','loyalty','links','booking','menu','hours',
                      'find_us','call','whatsapp','website','review','photos','socials'])
);

alter table public.review_link_clicks drop constraint if exists review_link_clicks_source_check;
update public.review_link_clicks set source = 'loyalty' where source = 'stamp_card';
alter table public.review_link_clicks add constraint review_link_clicks_source_check check (
    source = any (array['voucher','loyalty','profile'])
);

alter table public.business_lifecycle_sends drop constraint if exists business_lifecycle_sends_kind_check;
update public.business_lifecycle_sends set kind = 'loyalty_pitch' where kind = 'stamp_card_pitch';
alter table public.business_lifecycle_sends add constraint business_lifecycle_sends_kind_check check (
    kind = any (array['welcome','setup_nudge_1','setup_nudge_2','trial_ending','loyalty_pitch',
                      'founding_places','results','check_in','plan_ending','win_back_1','win_back_2'])
);

-- The QR target column and its checks.
alter table public.qr_codes drop constraint if exists qr_codes_one_target;
alter table public.qr_codes drop constraint if exists qr_codes_one_target_check;
alter table public.qr_codes rename column stamp_card_program_id to loyalty_program_id;

alter table public.qr_codes add constraint qr_codes_one_target check (
    (case when follows then 1 else 0 end)
  + (case when reviews then 1 else 0 end)
  + (case when offer_id is not null then 1 else 0 end)
  + (case when loyalty_program_id is not null then 1 else 0 end) <= 1
);

alter table public.qr_codes add constraint qr_codes_one_target_check check (
    offer_id is null or loyalty_program_id is null
);

-- And the tables.
alter table public.stamp_card_programs rename to loyalty_programs;
alter table public.stamp_cards rename to loyalty_cards;
alter table public.stamp_card_events rename to loyalty_events;

-- The function bodies still say stamp_card_*, which no longer
-- exists. Re-run the migration that created them before this one
-- (20270422090000 and earlier) to put the old bodies back, or
-- restore from a snapshot.

commit;
