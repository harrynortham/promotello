-- A poster remembers the size it was printed at.
--
-- Until now the size lived only in the URL of the print screen
-- (/poster/<id>?size=a4), so nothing knew what a business had actually
-- put on the wall. Mockup 99 writes "Offer poster · A4" on every row,
-- and that line cannot be written from a query parameter somebody
-- closed a week ago.
--
-- The values are the ones lib/poster-sizes.ts offers: A4, A5, two A5
-- on a landscape A4, and four A6 on a portrait A4.

alter table public.qr_codes
    add column if not exists poster_size text not null default 'a4';

alter table public.qr_codes drop constraint if exists qr_codes_poster_size_check;

alter table public.qr_codes
    add constraint qr_codes_poster_size_check
    check (poster_size in ('a4', 'a5', 'a5x2', 'a6x4'));

comment on column public.qr_codes.poster_size is
    'The paper this poster is printed on. lib/poster-sizes.ts holds the
     list and what each one is for. Written when the business prints or
     saves it; a4 until they choose otherwise.';
