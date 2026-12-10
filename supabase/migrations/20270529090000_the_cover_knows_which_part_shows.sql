-- Which part of a photo shows when it is cropped to the wide strip at
-- the top of a place's page (mockups 212 and 213).
--
-- The cover is the first photo (20270415090000), and the strip is far
-- wider than the photo: 1040 by 320 against whatever they uploaded.
-- Something has to say which band of it to keep, or every cover is
-- cropped through the middle and a shopfront loses its sign.
--
-- A percentage, which is object-position's own unit: 0 is the top of
-- the photo, 100 the bottom, 50 the middle. The horizontal stays
-- centred -- a wide strip out of a wide photo rarely needs moving
-- sideways, and one control is easier to explain than two.
--
-- On the photo rather than the business, so it follows the photo when
-- the order changes and a business that reorders its gallery does not
-- find the second photo wearing the first one's crop.

alter table public.business_photos
  add column if not exists cover_position smallint not null default 50;

alter table public.business_photos
  drop constraint if exists business_photos_cover_position_check;

alter table public.business_photos
  add constraint business_photos_cover_position_check
  check (cover_position between 0 and 100);

comment on column public.business_photos.cover_position is
  'Vertical percent for object-position when this photo is the cover: 0 top, 100 bottom.';
