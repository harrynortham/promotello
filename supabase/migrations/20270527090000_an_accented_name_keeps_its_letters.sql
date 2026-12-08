-- An accented name keeps its letters (M12).
--
-- handle_from_name() stripped anything outside a-z0-9, so an accent
-- took the letter with it: "QA Test Café & Co" became qatestcafco, with
-- the e missing from the middle of a word, and that was offered to the
-- business as its own link.
--
-- Accents are folded to their plain letters first, then whatever is
-- left outside a-z0-9 is dropped as before. Same list as
-- normaliseHandle() in lib/reserved-handles.ts, which suggests the
-- handle while somebody types: if the two disagree, the box shows one
-- thing and the trigger saves another.
--
-- translate() for the one-to-one letters and replace() for the ones
-- that become two, which translate() cannot do.
--
-- The two strings are generated and length-checked rather than typed:
-- my first attempt had them misaligned by one partway along, so a
-- Turkish g came out as a z and a Polish l vanished. A unit test holds
-- them to the same answers normaliseHandle() gives.
--
-- Not unaccent(): it is an extension, and this needs to work on a
-- database where nobody has installed it.

create or replace function public.fold_accents(value text)
returns text
language sql
immutable
as $$
  select replace(
           replace(
             replace(
               replace(
                 translate(
                   coalesce(value, ''),
                   'àáâãäåāăąçćčĉďđèéêëēĕėęěğĝìíîïĩīĭįıłñńňņòóôõöōŏőøřśšşŝťţùúûüũūŭůűųýÿŷźžż',
                   'aaaaaaaaaccccddeeeeeeeeeggiiiiiiiiilnnnnooooooooorssssttuuuuuuuuuuyyyzzz'
                 ),
                 'æ', 'ae'
               ),
               'œ', 'oe'
             ),
             'ß', 'ss'
           ),
           'þ', 'th'
         );
$$;

comment on function public.fold_accents(text) is
  'Accented letters folded to their plain ones, so a name does not lose a letter when the rest is stripped. Mirrors normaliseHandle() in lib/reserved-handles.ts.';

create or replace function public.handle_from_name(business_name text)
returns text
language sql
immutable
as $$
  select nullif(
    btrim(
      left(
        regexp_replace(
          public.fold_accents(lower(coalesce(business_name, ''))),
          '[^a-z0-9]',
          '',
          'g'
        ),
        30
      ),
      '-'
    ),
    ''
  );
$$;
