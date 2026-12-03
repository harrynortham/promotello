-- The terms a customer gets when nobody wrote any.
--
-- offers.terms is not null, and the sentence that fills it when the
-- business leaves the box empty -- "Each customer can grab it once."
-- -- has only ever lived in TypeScript, in offerRow(). So the rule
-- is real but the default is not: anything writing an offer by any
-- other route has to know that sentence and repeat it, and a row
-- written without it fails on a not-null rather than on anything a
-- reader would recognise.
--
-- Putting the default on the column means one less thing every
-- writer has to know. Nothing is weakened: the column is still not
-- null, the length check still applies, and offerRow() still sends
-- the same sentence, so the app is unchanged either way. This is
-- only the floor under it.
alter table public.offers
  alter column terms set default 'Each customer can grab it once.';
