-- The line across the top of a place's page, in the place's own words:
-- "Good coffee, mismatched mugs." (mockups 212 and 213).
--
-- It is the biggest thing on the page after the cover, and until now
-- there was nothing to put there -- the mockups had drawn it since 144
-- and the page had only the description, which is a paragraph and reads
-- like one. A business needs a line, not a paragraph: the description
-- says what they sell, this says what they are like.
--
-- Short on purpose. 60 characters is two lines at 34px on a phone, and
-- a line that wraps to three stops being a line.

alter table public.businesses
  add column if not exists bio_tagline text;

alter table public.businesses
  drop constraint if exists businesses_bio_tagline_length;

alter table public.businesses
  add constraint businesses_bio_tagline_length
  check (bio_tagline is null or char_length(bio_tagline) <= 60);

comment on column public.businesses.bio_tagline is
  'The one line across the top of the place''s page, above the description.';
