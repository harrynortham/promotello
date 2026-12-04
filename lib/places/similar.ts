// Names that are probably the same place, and names that answer to each
// other.
//
// Areas are typed by businesses now (20270508090000), which is the right
// way round -- they are the ones who know what their neighbourhood is
// called -- and it means a city picks up "Larkhal" next to "Larkhall"
// sooner or later. Nothing here merges anything: it puts a pair in front
// of somebody on the cities page, who can see at a glance what no rule
// can tell.
//
// No Next.js, no Supabase and no network, so the cities page and the unit
// tests use the same code.

// A name with everything that varies taken out of it. This is the
// `name_key` docs/UK-WIDE-SORTING.md names: the one rule for deciding
// that two typed names are the same place, used for town names and for
// areas alike.
//
// Lower case, trimmed, spaces collapsed, punctuation dropped, "&" as
// "and", accents folded, a leading "the" dropped, and "saint" read as
// "st" -- "St. Ives" and "Saint Ives" are one place typed two ways.
//
// Must agree with public.place_key(), which the database matches with.
// tests/unit/places.test.ts holds the two together.
export function placeKey(value: string | null | undefined) {
    const words = (value ?? "")
        .toLowerCase()
        .replace(/&/g, " and ")
        .replace(/['’]/g, "")
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .replace(/[^a-z0-9]+/g, " ")
        .trim()
        .split(" ")
        .filter(Boolean)
        .map((word) => (word === "saint" ? "st" : word));

    // Only a leading one, and only when there is a name left after it:
    // "The Mall" is the Mall, but "The" on its own is all somebody
    // typed.
    if (words[0] === "the" && words.length > 1) words.shift();

    return words.join("") || null;
}

// Whether a typed name is one this place answers to: its own name, or a
// name it used to have. The same question the database asks, so a form
// and a page never disagree about whether a name is known.
export function answersTo(place: { name: string; aliases?: string[] | null }, typed: string) {
    const key = placeKey(typed);

    if (!key) return false;

    return [place.name, ...(place.aliases ?? [])].some((name) => placeKey(name) === key);
}

// Whether a slug is this place's, now or before it was renamed.
export function slugWasEver(place: { slug: string; slugHistory?: string[] | null }, slug: string) {
    return place.slug === slug || (place.slugHistory ?? []).includes(slug);
}

// How many single-character edits turn one string into the other, giving
// up once it passes `most`. Giving up early is the whole point: this runs
// over every pair of areas in a city, and the answer is only interesting
// when it is small.
export function editsApart(a: string, b: string, most: number) {
    if (Math.abs(a.length - b.length) > most) return most + 1;

    let previous = Array.from({ length: b.length + 1 }, (_, i) => i);

    for (let i = 1; i <= a.length; i += 1) {
        const row = [i];
        let best = i;

        for (let j = 1; j <= b.length; j += 1) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            const value = Math.min(row[j - 1] + 1, previous[j] + 1, previous[j - 1] + cost);

            row.push(value);
            best = Math.min(best, value);
        }

        // Nothing in this row is close enough, and a row can only grow.
        if (best > most) return most + 1;

        previous = row;
    }

    return previous[b.length];
}

// Two area names that are probably one area.
//
// Three kinds of nearly-the-same, which is what typing produces:
//
//   a letter out      "Larkhal" and "Larkhall", "Headingly" and "Headingley"
//   a letter wrong    "Bedmister" and "Bedminster"
//   one inside the other  "Clifton" and "Clifton Village"
//
// Short names are left alone: "Bow" and "Box" are two real places four
// letters apart from each other, and so are "Ely" and "Esk".
const SHORTEST = 5;
const EDITS = 1;

export function namesAreClose(a: string, b: string) {
    const left = placeKey(a);
    const right = placeKey(b);

    if (!left || !right || left === right) return false;
    if (left.length < SHORTEST || right.length < SHORTEST) return false;

    // One is the whole of the other, plus a word: "Clifton Village".
    if (left.startsWith(right) || right.startsWith(left)) return true;

    return editsApart(left, right, EDITS) <= EDITS;
}

// Every pair of areas worth looking at, each pair once, with the one that
// has more behind it second: merging goes into the name more businesses
// have already used.
export function possibleDuplicates<T extends { id: string; name: string; businesses: number; leads: number }>(
    areas: T[],
) {
    const pairs: { from: T; into: T }[] = [];

    for (let i = 0; i < areas.length; i += 1) {
        for (let j = i + 1; j < areas.length; j += 1) {
            if (!namesAreClose(areas[i].name, areas[j].name)) continue;

            const weight = (area: T) => area.businesses * 10 + area.leads;
            const [from, into] = weight(areas[i]) <= weight(areas[j])
                ? [areas[i], areas[j]]
                : [areas[j], areas[i]];

            pairs.push({ from, into });
        }
    }

    return pairs;
}
