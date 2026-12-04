// Naming places in copy. No Next.js or Supabase imports, so it can be unit
// tested on its own (tests/unit/places.test.ts).

// Up to this many places are named in copy. Beyond it they are not
// summarised either: copy says where Promotello is in the only way that
// stays true (docs/UK-WIDE-PLAN.md, decision B).
const NAMED_PLACES = 5;

// What a growing count got wrong. "Bristol, Bath and 212 more places"
// reads like a database rather than a sentence, and it is stale the moment
// a business in a new council signs up -- which now happens by itself,
// without anybody adding anything.
const EVERYWHERE = "the UK";

// "Bristol", "Bristol and Bath", "Bristol, Bath and Leeds", and past five,
// "the UK". Always reads correctly after a preposition -- "offers in X",
// "across X" -- and is never possessive, because neither a list nor "the
// UK" takes an apostrophe well.
export function listPlaces(names: string[]) {
    if (names.length === 0) return "";
    if (names.length === 1) return names[0];
    if (names.length > NAMED_PLACES) return EVERYWHERE;

    return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}
