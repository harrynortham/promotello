-- The admin could see every business, but only the addresses of
-- approved ones.
--
-- businesses_platform_admin_select (20261012120000) lets a platform
-- admin read every row of businesses. business_locations never got the
-- same policy: it is readable by the business's own members
-- (20261012090000), or by anybody once the business is approved
-- (20261022090000). Nothing covered an admin looking at a business
-- that is not approved yet.
--
-- That did not matter until To sort (docs/UK-WIDE-SORTING.md), which
-- is a list of the towns businesses have typed. Read as the admin, it
-- silently left out every business that was not approved -- the ones
-- that have just typed their address and are most likely to have typed
-- a name nobody has sorted. The name would never appear, so the
-- business would never be filed, and nothing would say so.
--
-- The address is not published by this: the policy is a select for a
-- platform admin, the same reach they already have over the business
-- row itself.

drop policy if exists business_locations_platform_admin_select
on public.business_locations;

create policy business_locations_platform_admin_select
on public.business_locations
for select
to authenticated
using (
  public.is_platform_admin()
);

comment on policy business_locations_platform_admin_select on public.business_locations is
  'A platform admin reads every address, approved or not: To sort is a '
  'list of what businesses typed, and a business waiting to be approved '
  'is the likeliest to have typed a name nobody has sorted yet.';
