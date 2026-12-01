-- The poster limit does not say "counter" either.
--
-- 20270414090000 took "till" out of this message and put "counter" in.
-- Both name the same spot, and docs/VOICE.md does not want either: a
-- business reads that sentence, and neither is a place Promotello
-- talks about. "By the door" is where a poster actually earns its
-- keep.
--
-- Restated whole from the live definition rather than patched, so what
-- is in the file is what runs.

CREATE OR REPLACE FUNCTION public.enforce_qr_plan_limit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  other_active integer;
begin
  if new.archived_at is not null then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.archived_at is null then
    return new;
  end if;

  if public.business_has_pro(new.business_id) then
    return new;
  end if;

  perform 1 from public.businesses where id = new.business_id for update;

  -- A review code is counted against review codes and nothing else, in
  -- both directions: it does not spend the Free code, and the Free code
  -- does not stop it.
  if new.reviews then
    select count(*) into other_active
    from public.qr_codes
    where business_id = new.business_id
      and id <> new.id
      and archived_at is null
      and reviews;

    if other_active >= 3 then
      raise exception using
        errcode = 'P0005',
        message = 'Three review posters is the limit on Free: one for the window, one by the door, one for a table.';
    end if;

    return new;
  end if;

  select count(*) into other_active
  from public.qr_codes
  where business_id = new.business_id
    and id <> new.id
    and archived_at is null
    and not reviews;

  if other_active >= 1 then
    raise exception using
      errcode = 'P0004',
      message = 'The Free plan includes 1 QR code. Upgrade to Pro for a code in every spot.';
  end if;

  return new;
end;
$function$

;
