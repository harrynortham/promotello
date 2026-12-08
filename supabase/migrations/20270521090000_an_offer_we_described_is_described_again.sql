-- Whether the description on an offer is one we wrote (H7).
--
-- The editor's Description box is optional. Left empty, offerRow writes
-- the offer as a sentence so the card is never bare -- and Edit then
-- loaded that sentence back into the box, which made it theirs. From
-- that moment it was frozen: change the headline to "Free cookie or
-- brownie with any latte" and the poster's line underneath, the public
-- page's "About this offer" and the staff redeem screen's "WHAT THEY
-- GET" all still said "free cookie with any latte". The customer and
-- the person serving them were reading two different offers.
--
-- Recorded rather than guessed, so a business that writes its own words
-- keeps them for good and one that never wrote any gets a description
-- that follows the offer.
--
-- Existing rows stay false, which is the safe way round: nothing a
-- business may have typed is rewritten on the strength of a default.
-- lib/offer-schema.ts checks those the only other way there is -- an
-- offer whose description is exactly the sentence its own columns
-- produce was not typed by anybody.

alter table public.offers
  add column if not exists description_generated boolean not null default false;

comment on column public.offers.description_generated is
  'True when the description was written from the offer''s own parts rather than typed by the business. Set by offerRow(); read when the offer is edited so a description we wrote follows the offer and one they wrote never changes.';
