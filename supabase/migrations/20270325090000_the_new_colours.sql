-- The new palette, in the database.
--
-- Two columns store a colour by name -- loyalty_programs.card_colour
-- and qr_codes.poster_colour -- and both list the same six dark ones.
-- The restyle replaces them with the eight bright ones every shop page
-- now offers (docs/restyle/DESIGN.md), so the name a business picked
-- for its stamp card is the name its page uses.
--
-- Every stored value moves. The decision in docs/RESTYLE-PLAN.md is
-- that nothing is kept for existing choices: no business is live, all
-- of this is demo data, and any dark accent becomes lime. Coral is the
-- one name that survives, and it means a brighter coral than it did.
--
-- 'custom' stays. It is a business choosing its own two hexes, which is
-- a feature rather than a palette entry, and removing it is not this
-- migration's job. The one demo row using it moves to lime with the
-- rest.

-- ---------------------------------------------------------------------------
-- The old constraints go first
-- ---------------------------------------------------------------------------
--
-- This said "the data first, because the new constraints would refuse
-- the old names", which has it the wrong way round: it is the OLD
-- constraints that refuse the NEW names, so an update to 'lime' with
-- them still in place is rejected. On an empty database nothing is
-- updated and nothing notices -- which is every local db:reset, where
-- the seed is loaded after the migrations run -- so this only shows on
-- a database that already has cards and posters in it.

alter table public.loyalty_programs drop constraint if exists loyalty_programs_card_colour_check;
alter table public.qr_codes drop constraint if exists qr_codes_poster_colour_check;

-- ---------------------------------------------------------------------------
-- Then the data, with nothing refusing it
-- ---------------------------------------------------------------------------

update public.loyalty_programs
set card_colour = case card_colour
        when 'coral' then 'coral'
        else 'lime'
    end,
    -- A custom pair belongs to a name that no longer exists; clearing it
    -- keeps the "custom means both are set" constraint true.
    card_header = case when card_colour = 'custom' then null else card_header end,
    card_accent = case when card_colour = 'custom' then null else card_accent end
where card_colour is not null;

update public.qr_codes
set poster_colour = case poster_colour
        when 'coral' then 'coral'
        else 'lime'
    end,
    poster_header = case when poster_colour = 'custom' then null else poster_header end,
    poster_accent = case when poster_colour = 'custom' then null else poster_accent end
where poster_colour is not null;

-- A page accent stored as one of the old dark six. Null already means
-- the house colour, which is lime now, so only the ones that named a
-- colour need moving.
update public.businesses
set bio_accent = '#C8F53C'
where bio_accent is not null
  and upper(bio_accent) in ('#17233B', '#1F4034', '#3C2342', '#13404F', '#2B2B2B', '#FF593F');

-- ---------------------------------------------------------------------------
-- And the new constraints, once every row can satisfy them
-- ---------------------------------------------------------------------------

alter table public.loyalty_programs add constraint loyalty_programs_card_colour_check
  check (card_colour in (
    'lime', 'coral', 'sunshine', 'mint', 'bubblegum', 'sky', 'lilac', 'tangerine', 'custom'
  ));

alter table public.qr_codes add constraint qr_codes_poster_colour_check
  check (poster_colour in (
    'lime', 'coral', 'sunshine', 'mint', 'bubblegum', 'sky', 'lilac', 'tangerine', 'custom'
  ));

-- The default follows the palette, so a card made from now on is lime
-- rather than a name the constraint would refuse.
alter table public.loyalty_programs alter column card_colour set default 'lime';
alter table public.qr_codes alter column poster_colour set default 'lime';
