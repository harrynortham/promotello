-- The names ALTER TABLE RENAME leaves behind.
--
-- Renaming a table does not rename its indexes, constraints,
-- triggers or policies, so fifty-one objects still read
-- loyalty_cards_pkey and loyalty_programs_one_open_idx. Nobody sees
-- them until something fails and the error names one, which is
-- exactly when the old word is most confusing.
--
-- Constraints come first on purpose: renaming a primary key or a
-- unique constraint renames the index underneath it, so doing the
-- indexes first makes the constraint rename fail on a name that is
-- already gone. Only the indexes no constraint owns are listed.
--
-- Nothing here touches data.

-- Constraints, and the indexes that come with them.
alter table public.stamp_card_events rename constraint loyalty_events_card_id_fkey to stamp_card_events_card_id_fkey;
alter table public.stamp_card_events rename constraint loyalty_events_created_by_fkey to stamp_card_events_created_by_fkey;
alter table public.stamp_card_events rename constraint loyalty_events_kind_check to stamp_card_events_kind_check;
alter table public.stamp_card_events rename constraint loyalty_events_pkey to stamp_card_events_pkey;
alter table public.stamp_card_events rename constraint loyalty_events_taken_back_by_fkey to stamp_card_events_taken_back_by_fkey;
alter table public.stamp_card_programs rename constraint loyalty_programs_business_id_fkey to stamp_card_programs_business_id_fkey;
alter table public.stamp_card_programs rename constraint loyalty_programs_card_accent_check to stamp_card_programs_card_accent_check;
alter table public.stamp_card_programs rename constraint loyalty_programs_card_colour_check to stamp_card_programs_card_colour_check;
alter table public.stamp_card_programs rename constraint loyalty_programs_card_custom_check to stamp_card_programs_card_custom_check;
alter table public.stamp_card_programs rename constraint loyalty_programs_card_header_check to stamp_card_programs_card_header_check;
alter table public.stamp_card_programs rename constraint loyalty_programs_name_check to stamp_card_programs_name_check;
alter table public.stamp_card_programs rename constraint loyalty_programs_pkey to stamp_card_programs_pkey;
alter table public.stamp_card_programs rename constraint loyalty_programs_reward_check to stamp_card_programs_reward_check;
alter table public.stamp_card_programs rename constraint loyalty_programs_stamp_icon_check to stamp_card_programs_stamp_icon_check;
alter table public.stamp_card_programs rename constraint loyalty_programs_stamps_required_check to stamp_card_programs_stamps_required_check;
alter table public.stamp_card_programs rename constraint loyalty_programs_terms_check to stamp_card_programs_terms_check;
alter table public.stamp_cards rename constraint loyalty_cards_card_code_key to stamp_cards_card_code_key;
alter table public.stamp_cards rename constraint loyalty_cards_owner_check to stamp_cards_owner_check;
alter table public.stamp_cards rename constraint loyalty_cards_pkey to stamp_cards_pkey;
alter table public.stamp_cards rename constraint loyalty_cards_program_id_fkey to stamp_cards_program_id_fkey;
alter table public.stamp_cards rename constraint loyalty_cards_program_id_user_id_key to stamp_cards_program_id_user_id_key;
alter table public.stamp_cards rename constraint loyalty_cards_rewards_redeemed_check to stamp_cards_rewards_redeemed_check;
alter table public.stamp_cards rename constraint loyalty_cards_stamps_check to stamp_cards_stamps_check;
alter table public.stamp_cards rename constraint loyalty_cards_user_id_fkey to stamp_cards_user_id_fkey;

-- The indexes no constraint owns.
alter index public.loyalty_cards_guest_token_key rename to stamp_cards_guest_token_key;
alter index public.loyalty_cards_program_guest_email_key rename to stamp_cards_program_guest_email_key;
alter index public.loyalty_cards_updated_at_idx rename to stamp_cards_updated_at_idx;
alter index public.loyalty_cards_user_id_idx rename to stamp_cards_user_id_idx;
alter index public.loyalty_events_card_created_idx rename to stamp_card_events_card_created_idx;
alter index public.loyalty_programs_name_per_business_idx rename to stamp_card_programs_name_per_business_idx;
alter index public.loyalty_programs_one_open_idx rename to stamp_card_programs_one_open_idx;

-- Triggers.
alter trigger loyalty_cards_refuse_closed_business on public.stamp_cards rename to stamp_cards_refuse_closed_business;
alter trigger loyalty_cards_set_updated_at on public.stamp_cards rename to stamp_cards_set_updated_at;
alter trigger loyalty_programs_card_ceiling on public.stamp_card_programs rename to stamp_card_programs_card_ceiling;
alter trigger loyalty_programs_enforce_plan on public.stamp_card_programs rename to stamp_card_programs_enforce_plan;
alter trigger loyalty_programs_freeze_issued on public.stamp_card_programs rename to stamp_card_programs_freeze_issued;
alter trigger loyalty_programs_revive_cards on public.stamp_card_programs rename to stamp_card_programs_revive_cards;
alter trigger loyalty_programs_set_updated_at on public.stamp_card_programs rename to stamp_card_programs_set_updated_at;

-- Policies.
alter policy loyalty_cards_select_members on public.stamp_cards rename to stamp_cards_select_members;
alter policy loyalty_cards_select_own on public.stamp_cards rename to stamp_cards_select_own;
alter policy loyalty_events_select_members on public.stamp_card_events rename to stamp_card_events_select_members;
alter policy loyalty_events_select_own on public.stamp_card_events rename to stamp_card_events_select_own;
alter policy loyalty_programs_insert_admins on public.stamp_card_programs rename to stamp_card_programs_insert_admins;
alter policy loyalty_programs_public_select on public.stamp_card_programs rename to stamp_card_programs_public_select;
alter policy loyalty_programs_select_members on public.stamp_card_programs rename to stamp_card_programs_select_members;
alter policy loyalty_programs_update_admins on public.stamp_card_programs rename to stamp_card_programs_update_admins;

-- And the card's colour starts as the place's.
--
-- Mockup 97 says "Starts as your place colour", and nothing seeded
-- it: a new card began at whatever the picker defaulted to, which
-- made the words on the screen untrue. businesses.bio_accent is the
-- place's own colour, a hex with null meaning coral.
create or replace function public.place_colour(requested_business_id uuid)
returns text
language sql
stable
as $$
  select coalesce(
    (select bio_accent from public.businesses where id = requested_business_id),
    '#FF593F'
  );
$$;

grant execute on function public.place_colour(uuid) to anon, authenticated;
