-- Hours and offer times that run past midnight (H8).
--
-- Both constraints demanded the closing time be later in the day than
-- the opening one, so a pub open 18:00 to 01:00 could not save its
-- hours, and an offer from 18:00 until 09:00 passed the form and then
-- failed on insert with the raw text
--
--   new row for relation "offers" violates check constraint
--   "offers_availability_check"
--
-- shown to the business as-is. A product sold to pubs and bars could
-- not take a pub's hours.
--
-- Nothing else needed teaching: openingLabel() in lib/business-hours.ts
-- has always read a closing time earlier than the opening one as the
-- next morning -- "a bar open until 1am is open at half past midnight
-- rather than shut all day" -- and it was the only thing deciding open
-- or shut. The constraints were the whole of the problem.
--
-- Equal times stay refused. A window of no length is a typo, and it is
-- the one case that cannot be read as "past midnight".

alter table public.business_hours
  drop constraint if exists business_hours_times_valid;

alter table public.business_hours
  add constraint business_hours_times_valid
    check (
      is_closed = true
      or (
        opens_at is not null
        and closes_at is not null
        -- Earlier than the opening time means the next morning.
        and opens_at <> closes_at
      )
    );

alter table public.offers
  drop constraint if exists offers_availability_check;

alter table public.offers
  add constraint offers_availability_check check (
    (
      available_days is null
      or (
        cardinality(available_days) between 1 and 7
        and available_days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]
      )
    )
    and (
      available_from is null
      or available_until is null
      -- One open end is still fine: "until 10am" and "from 5pm" are
      -- both real answers. Two ends that are the same time are not.
      or available_from <> available_until
    )
  );

-- And the third one, which is the same rule in the columns the counter
-- enforces. An offer whose window the business asked us to enforce
-- writes schedule_days/start/end as well, so an overnight happy hour
-- would have passed the form, passed the availability check and then
-- failed on this.
--
-- offer_available_now() already reads it the right way round
-- (20270511090000):
--
--   when ends > starts then local::time >= starts and local::time < ends
--   else local::time >= starts or local::time < ends
--
-- That else branch is the overnight case, and it has been there all
-- along. Nothing could reach it, because nothing could be saved.

alter table public.offers drop constraint if exists offers_schedule_check;

alter table public.offers
  add constraint offers_schedule_check
  check (
    (schedule_days is null and schedule_start is null and schedule_end is null)
    or (
      cardinality(schedule_days) between 1 and 7
      and schedule_days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]
      -- Earlier than the start means the next morning.
      and schedule_start <> schedule_end
    )
  );
