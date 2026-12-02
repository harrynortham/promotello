-- The default name a stamp card is given when nobody types one.
--
-- 20270423090000 renamed the table, the columns and the functions,
-- and left this behind: the column default still said 'Loyalty card',
-- so every card created without a name was called the one word the
-- product does not use. Three of them are sitting in the sample data
-- right now.
--
-- The rows as well as the default, because the ones already named
-- that way are the ones a person reads.

alter table public.stamp_card_programs
  alter column name set default 'Stamp card';

update public.stamp_card_programs
set name = 'Stamp card'
where name = 'Loyalty card';
