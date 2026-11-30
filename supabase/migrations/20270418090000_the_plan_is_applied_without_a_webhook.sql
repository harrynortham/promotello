-- The plan gets applied even when nothing tells us to.
--
-- apply_business_plan() is what keeps a Free business to one live
-- offer and puts everything back when they pay. It is correct, and
-- it only ever runs from the Stripe webhook
-- (app/api/stripe/webhook/route.ts). So a business whose event never
-- arrived -- a delivery that failed every retry, a plan changed by
-- hand in the Stripe dashboard, a deploy that was down when the
-- event fired -- sits on Free with a paid plan's offers live, and
-- nothing ever notices.
--
-- This is the sweep that notices. It calls the same function rather
-- than repeating its rule, because a second copy of "which offer
-- survives on Free" is a second answer waiting to disagree with the
-- first.
--
-- It reports only what it actually corrected. A business already in
-- the right state costs two counts and no writes -- apply_business_plan
-- guards both its updates on the column already being wrong -- so a
-- quiet day is a quiet return, and anything it does report is a
-- webhook that did not arrive.
create or replace function public.reconcile_business_plans()
returns table (business_id uuid, offers_changed bigint, photos_changed bigint)
language plpgsql
security definer
set search_path = public
as $$
declare
    one record;
    offers_before bigint;
    offers_after bigint;
    photos_before bigint;
    photos_after bigint;
begin
    for one in
        select b.id from public.businesses b where b.closed_at is null
    loop
        select count(*) into offers_before
        from public.offers o
        where o.business_id = one.id and o.plan_paused_at is not null;

        select count(*) into photos_before
        from public.business_photos p
        where p.business_id = one.id and p.plan_paused_at is not null;

        perform public.apply_business_plan(one.id);

        select count(*) into offers_after
        from public.offers o
        where o.business_id = one.id and o.plan_paused_at is not null;

        select count(*) into photos_after
        from public.business_photos p
        where p.business_id = one.id and p.plan_paused_at is not null;

        if offers_before <> offers_after or photos_before <> photos_after then
            business_id := one.id;
            offers_changed := offers_after - offers_before;
            photos_changed := photos_after - photos_before;
            return next;
        end if;
    end loop;
end;
$$;

-- The daily job runs it with the service role. Nobody else needs it:
-- a business cannot fix its own plan by asking.
revoke all on function public.reconcile_business_plans() from anon, authenticated;
