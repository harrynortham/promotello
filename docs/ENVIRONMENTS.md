# Two copies of the database, and which one you are touching

## The whole idea, in one picture

Right now there is **one** database. The live site reads it, and so does
everything you do while building — including the tests, which create
fake businesses and then delete them. Mostly that works. Occasionally a
test crashes before it tidies up, and a fake business is left sitting in
the real directory. That has happened: nine of them, one approved and
publicly visible, which I cleared out yesterday.

The fix is a second copy:

```
   YOUR LAPTOP                                 THE INTERNET
   ───────────                                 ────────────

   local database          ships to  ───────▶  live database
   a throwaway copy                            what customers see
   nobody can see it                           only two commands reach it
   rebuilds in seconds
```

You build against the copy. When a change is ready, you send it to the
live one on purpose, with a command that asks you to confirm.

That is the whole thing. Everything below is detail.

## What you can actually break

Worth saying plainly, because this is the bit that feels frightening.

**On your laptop: nothing.** The local database is a throwaway. Delete
every row, drop every table, pull the plug mid-write — `npm run db:reset`
rebuilds it from scratch in seconds. There is nothing in it worth
keeping and nobody else can see it. **You cannot do damage there.** Be
as careless as you like; that is what it is for.

**On the live one:** only three commands reach it, and none of them can
happen by accident.

| | What it does |
| --- | --- |
| `npm run db:ship` | Shows you what it would do, then asks you to type **ship** before doing it |
| `npm run places:fill-live` | Looks up the postcodes live already holds and files every location by council. Says what is waiting, then asks you to type **fill** |
| `supabase migration repair` | Writes one bookkeeping table. Cannot change a single table, column or function — see [the one-off job](#the-one-off-job-telling-the-live-database-what-it-has) |

`places:fill-live` is there because one migration cannot finish its own
job: filing a location needs its postcode looked up over the network, and
a migration has no network (`20270508090000`). So it ships, every location
sits as the business typed it with no city, and this is the command that
fills them in. It is safe to run again — it only asks about postcodes it
has no answer for — and after the first run the daily cron keeps up with
whatever arrives.

Nothing else you run day to day can touch it. Not `npm run dev`, not the
tests, not `db:reset`.

**The one command to know and avoid** is `supabase db reset --remote`.
Plain `db reset` rebuilds your laptop's copy, which is safe and what the
npm script does. Adding `--remote` rebuilds *the project in the cloud* —
which would wipe it. You would have to type that flag deliberately, and
there is no reason to. Use `npm run db:reset` and the question never
comes up.

(The CLI was upgraded to v3 on 16 November. It renamed how a remote is
chosen: the old `--linked` and `--db-url` became one `--remote` flag,
and every database command is local unless it is given. Older notes
elsewhere may still say `--linked`.)

## The five commands you will use

```bash
npm run db:start      # start the local database (needs Docker running)
npm run db:reset      # rebuild it from scratch — do this freely
npm run dev           # the app, pointed at your local copy
npm run test:e2e      # the tests, now safe to run whenever
npm run db:ship       # send migrations to the live database, with a confirmation
```

And once, after shipping a migration that files locations by postcode:

```bash
npm run places:fill-live   # look up live's postcodes and file every location
```

That is the day-to-day. The rest of this document is setting it up once,
and the detail behind the commands.

### One thing to know about `test:e2e`

The suite signs in once, in global setup, and saves the session to
`tests/.auth/*.json`. Every spec loads that one file, and nothing ever
writes a rotated token back to it — so the whole run has to finish
inside the lifetime of that session.

It did not, for a while. At `jwt_expiry = 3600` a full run outlived its
own login: the first context to refresh rotated the token, every
context after it presented the old one, and 142 `Invalid Refresh
Token: Already Used` errors later fifty-one tests had failed for
reasons that had nothing to do with the code. Each failure sat until
its own timeout — 120s and 300s in places — which pushed the rest of
the run further past the expiry, and one run took nine hours.

`supabase/config.toml` sets `jwt_expiry = 28800` for that reason. It is
local only: `db:ship` runs `supabase db push`, which sends migrations
and not config, so the live project keeps the one hour it should have.
It is also **not** how long a business stays signed in — the browser
client refreshes in the background and the middleware writes the new
cookies back, so a real session has never been an hour.

If a run ever starts failing in clusters across unrelated specs, check
for that error before believing any of it.

---

## Setting it up

### 1 · Start Docker

Docker Desktop is already installed on this machine. Open it and wait
for the whale icon to settle. The local database runs inside it.

### 2 · Start the local database

```bash
npm run db:start      # first run pulls containers and is slow; later runs are seconds
npm run db:reset      # builds the database from the migration files, then seeds it
```

(`supabase init` has already been run — `supabase/config.toml` is
committed. There is no need to run it again, and `--force` would
overwrite the ports below.)

This project's local stack runs on **553xx**, not the usual 543xx,
because another Supabase project on this machine already holds those
ports. Both can run at once. The database is on 55322, Studio on
<http://127.0.0.1:55323>, and the local inbox on
<http://127.0.0.1:55324>.

`db:reset` ends by putting the sample Bristol businesses back, so you
never look at an empty directory. It takes about a minute, most of it
downloading the offer photographs. A photograph Unsplash has since made
paid is skipped with a warning rather than failing the run.

`db:reset` replays every migration file into an empty database. That
is worth understanding, because it is the quiet benefit of working this
way: **every reset re-proves that your migration files can build a
working database from nothing.** Nobody has ever checked that — the live
database was built by pasting migrations in one at a time over two
months.

If a reset fails, the migration it stops on is genuinely broken, and the
live database just never noticed. Fix the **file**, not the database,
and reset again.

#### What a reset does not prove

**From nothing** is the whole of it. The seed runs *after* the
migrations, so every table is empty while they apply: a migration that
rewrites existing rows touches none of them here, and a constraint that
existing rows would fail has no rows to fail it. A green reset says
nothing about either.

`20270325090000_the_new_colours.sql` shipped that way. It moved every
stored card and poster colour onto the new palette and it had the two
steps the wrong way round — the data first, then the constraints —
which is fine against empty tables and rejected on the first row of a
database that has cards in it. Resets had passed it dozens of times.
`npm run db:ship` found it, on the live database, which is the worst
place to find anything.

So when a migration transforms rows rather than only adding to the
schema, prove it against rows before shipping it:

- **Read what is actually there.** The live values, and how many of
  each. A `select` that applies the migration's own `case` expression
  and checks the result against the new constraint costs nothing and
  changes nothing.
- **Then rehearse it.** Put the local database into the shape the live
  one is in — the old constraint, rows wearing the old values — and run
  the migration file against it. That is the step a reset cannot do for
  you, because a reset always starts empty.

Adding a nullable column needs none of this. Rewriting a column's
values, or tightening a check, needs all of it.

Your storage buckets come with it, since
`20261022090000_sync_remote_schema.sql` creates all three.

### 3 · Point the app at it

```bash
npm run db:env
```

That prints the whole local environment. **Three of those lines are the
ones that matter** — `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SERVICE_ROLE_KEY`,
named to match what the app already reads. Put those in `.env.local`,
replacing the ones that are there — and first move the current ones into
`.env.production.local`, which is gitignored, so the live values are
kept somewhere rather than lost.

Two more changes while you are in `.env.local`:

- **Delete the `RESEND_API_KEY` line.** Without it, `sendEmails` quietly
  skips everything, so nothing you do while building can email a real
  person. Sign-in emails still work: they go to a local inbox, whose
  address `npm run db:status` prints. Put the key back for an afternoon
  if you want to see a real email, then take it out.
- **Stripe is already in test mode** (`sk_test_`), so nothing to do.

The keys it prints are the standard local demo keys. Every Supabase
local stack has the same ones, so they are not secret and it does not
matter that they appear on screen.

`npm run db:reset` already leaves you with sample data. To put it back
without rebuilding:

```bash
npm run db:seed
```

Both read `.env.local`, and refuse to run against anything that is not
on this machine — the seeder takes a `--local-only` flag that checks the
host before it writes a thing. Nineteen fake Bristol businesses arriving in
the real directory is exactly the accident this whole document exists to
prevent.

**This step is the one that matters.** Until `.env.local` points at the
local copy, the tests still write to the live site, exactly as they do
today.

### 4 · Sign-in, while you are getting used to it

Email sign-in works immediately and the code arrives in the local inbox.
Google sign-in needs its own setup pointing at the local address, which
is the one genuinely fiddly thing — leave it off locally for now via
`NEXT_PUBLIC_AUTH_PROVIDERS`, and use email.

---

## The one-off job: telling the live database what it has

**This was done on 16 November 2026.** The live database now has all 111
migrations in its history, both sides of `supabase migration list
--remote` match, and a push reports "Remote database is up to date". It
is written up here because it is worth understanding what happened, and
because the check it describes is the one to repeat before any future
repair.

It also found something, which is the point of doing it in that order:
prod's grants on two tables were tighter than these files described, and
nothing recorded why. That is now
`20270118090000_the_grants_prod_already_has.sql`. Had the history been
written without checking first, the difference would still be sitting
there unrecorded, and a rebuild would have quietly loosened both tables.

### Why it was needed

Supabase keeps a list of which migrations a database has had. The live
database **had no such list** — not an empty one, no such table at all.
Every one of the 110 migrations that built it was pasted in by hand, so
as far as the tooling was concerned none of them had ever run.

That matters for one reason: `npm run db:ship` compares your files
against that list. With no list, it would have tried to send all 111
from the beginning. Most would have failed on things that already
exist, and the failure would have been confusing.

### Checking before changing anything

The fix is to write the list. But writing it claims that all 111 files
really have been applied — and nobody has checked. If one never was,
the list would say it had, and it would be skipped forever afterwards.

So check first. This reads the live database and writes nothing:

```bash
supabase link --project-ref owdxoarqivpoplpqiylt
supabase db diff --remote
```

It replays your files into a temporary database and compares the result
with the live one.

- **No output** — they match. Good. Carry on.
- **Output** — they disagree, and that is worth knowing. Stop and read
  it; it is the difference between what is committed and what is
  actually live. Come back to this when you have decided which is right.

### Writing the list

Only if the check was clean:

```bash
supabase migration list --remote      # everything on the left, nothing on the right

supabase migration repair --remote --status applied \
  $(ls supabase/migrations/*.sql | xargs -n1 basename | cut -d_ -f1)

supabase migration list --remote      # both sides should match now
```

The middle command reads as: take every migration file, keep the number
from the front of each filename — `20270117090000` out of
`20270117090000_their_logo_and_their_name.sql` — and hand all of them to
`repair` in one go. That number *is* the version; the words after it are
only for people. (An earlier draft did this as a shell loop, one call
per file. v3 takes them all at once, so it does not need one.)

`migration repair` only writes that bookkeeping table. It runs none of
your SQL and **cannot change a table, a column, a function or a policy**
— the documented behaviour is to mark a migration as applied _without
re-running it_. That is why doing all 111 at once is fine. Proved rather
than assumed, on the local copy: a row deleted, repaired back, and the
table, function and policy counts identical either side. The live
database's counts were taken before and after too, and did not move.

Two guards showed up while doing it, both worth knowing about. v3 would
not make the change while driven by an agent — it stopped with
"Confirmation required … this run can't ask because it is running in
agent mode. Nothing was changed", and wanted `--yes` from a person. And
the new migration got today's real date from `migration new`, which
sorts *before* every file here, because this project's names have run
ahead into 2027. Rename a new one to follow the sequence.

One of the 111 deserves a note, because marking it applied says
something slightly different. `20270118090000_the_grants_prod_already_has.sql`
was never run on the live database — it was written *from* it, after the
check above found the live grants were tighter than these files
described. Marking it applied is still true in substance: the live
database is already in exactly the state that file describes, so running
it there would change nothing. It exists so a database built from these
files ends up the same way.

Afterwards the live database is safer than it is today: a stray push
finds nothing pending instead of trying to replay everything.

Don't use `supabase db pull` as a shortcut. It also writes to the live
database, and the documentation warns the file it produces can contain
statements you did not expect.

---

## Sending a change to the live site

```bash
npm run db:ship
```

It prints what it would do, waits for you to type `ship`, and only then
sends it. If the list is not what you meant, press anything else and
nothing happens.

It needs `PROD_DB_URL` — the connection string from the live project's
dashboard, under Settings → Database → Connection string. Put it in
`.env.production.local` and it will find it.

**Take the Session pooler one, not Direct connection.** The direct
host, `db.<ref>.supabase.co`, has no IPv4 address at all, and this
machine has no IPv6 route — so that string cannot connect from here
whatever the password is. It fails like this, which reads like a
firewall problem and is not one:

```
failed to connect to `host=db.<ref>.supabase.co user=postgres`:
dial error (connect ECONNREFUSED 2a05:d018:...)
Make sure your local IP is allowed in Network Restrictions
```

The pooler hosts are IPv4. Three things about that string catch people
out:

- **Session pooler, port 5432** — not the Transaction pooler on 6543.
  Migrations need session state that transaction pooling does not keep.
- The username becomes `postgres.<ref>`, not plain `postgres`.
- The password still has to be percent-encoded.

### If it will not connect at all

Pasting the migration into the dashboard's SQL editor still works, and
is how every migration before 16 November 2026 was applied. One thing
is different now: the live database has a migration history, and a
paste does not write to it. So `db:ship` would later try to replay what
you pasted and fail on things that already exist — the confusing
failure the history was created to prevent.

Paste the migration, then tell the history it ran:

```sql
insert into supabase_migrations.schema_migrations (version, name)
values ('20270120090000', 'a_card_on_free_takes_no_new_members');
```

Only `version` is required; `statements` and `name` are both nullable,
and nothing reads `statements` to decide what has been applied.

**Then, in this order:**

1. Ship the migration.
2. Check the thing exists — the new column, the new function.
3. Merge the pull request, which deploys the code.

The code needs the database to be ready first. That is what every
"⚠️ run the migration before merging" note in a pull request has meant.

## The short version of the rules

- **Build against your laptop's copy.** Break it as often as you like.
- **`npm run db:reset` is always safe.** Use it whenever anything looks odd.
- **Only `npm run db:ship` sends things live**, and it asks first.
- **Never type `--remote` on a reset.**
- **Never edit a migration that has already gone live.** Write a new one.
- **Creating a function opens it, twice over.** `revoke all ... from
  public, anon` after every `create function` or `create view`, and
  check the grants with a query rather than by reading the migration.
- **If a push fails, fix the file, not the database.**

## For later

### A cloud dev project

A second Supabase project in the cloud, as well as the local one. Worth
it when something is genuinely awkward locally — real Google sign-in,
real email deliverability, a URL to show someone. Not needed now.

If you do create one: same region as live, and **leave "automatic RLS"
off**. It stops new tables being readable by default, and 27 of this
project's 29 table-creating migrations rely on that default with RLS
doing the real access control. Turning it on would give you a project
where most tables exist but cannot be read.

### Replacing a database function

When changing an existing function, take its current definition from the
live database with `pg_get_functiondef` and check the md5 before
editing, rather than trusting the file. The file has differed from live
more than once — eleven characters in `claim_monthly_reports`, and five
behaviours in `claim_business_lifecycle_emails`.

**Write down who could execute it before you drop it, and check again
after.** Changing a return type means `drop` and `create`, and Postgres
grants `execute` to `PUBLIC` on every function it creates. The grants
you then write do not replace that default, they add to it — so a
function that was `service_role` only comes back callable by `anon`,
and the migration reads as though it set the permissions.

`revoke all ... from public` is the line that does the work:

```sql
drop function if exists public.thing(uuid);
create function public.thing(...) ...;

revoke all on function public.thing(uuid) from public, anon;
grant execute on function public.thing(uuid) to service_role;
```

**Revoking from `public` is not revoking from `anon`.** There are two
separate ways a new function ends up callable by everybody, and closing
one leaves the other open. Postgres grants `execute` to the **`PUBLIC`
pseudo-role** on every function it creates; and Supabase keeps an
`alter default privileges in schema public grant execute on functions
to anon, authenticated, service_role`, so the same function is **also
granted to `anon` by name** the moment it is created. Revoking from
`PUBLIC` does not touch a grant a role holds in its own right.

The same default privileges reach **views**, so a new view is readable
by `anon` too. And all of it fires on `create`, not on `drop`: a
brand-new function needs the revoke just as much as a replaced one.

This has happened here twice. First to `issue_automation_vouchers` — which is
`security definer`, inserts rows, and with no arguments runs the whole
automation batch and sends real email. It reached the live database
before anyone noticed, because a `db:reset` rebuilds grants too and
nobody had looked at them. The schema was checked; the permissions were
not.

Then, hours after the rule above was first written down, to
`businesses_with_growth`: that migration revoked from `public` exactly
as the rule then said, and the function still went live callable by
`anon`, because the rule only covered half of it. The line was there,
it looked right, and it was not.

So the check is a query, not a reading of the file:

```sql
select p.proname, r.rolname, has_function_privilege(r.rolname, p.oid, 'EXECUTE')
from pg_proc p
cross join (values ('anon'),('authenticated'),('service_role')) as r(rolname)
where p.proname in ('the_function');
```

And for a view:

```sql
select has_table_privilege('anon', 'public.the_view', 'SELECT');
```

`anon` is the one to look at. It means anybody on the internet, holding
nothing — and a `security definer` function reads past RLS, so `anon`
on one of those is the whole table.

### Things only the live site can test

A real Stripe webhook, real email deliverability, the actual directory.
Short list, and it should get shorter. When something genuinely needs
the live site, say so in the pull request rather than waving it through.
