// How a shop's name shows when it has no logo.
//
// Here rather than beside the component, because the unit tests are
// pure logic and cannot load a .tsx file.

// Two letters at most, from the first two words that have one.
//
// Not initialsFor() in lib/user-profile.ts, which takes the first
// character of the first two words whatever they are: that is right
// for a person's name and wrong for a shop's, because "Harlow & Finch"
// comes back as "H&". Words with no letter in them are skipped here,
// so it reads HF.
export function initialsOf(name: string): string {
    const letters = name
        .split(/\s+/)
        .map((word) => word.replace(/[^A-Za-z0-9]/g, "")[0])
        .filter(Boolean);

    return (letters.slice(0, 2).join("") || name.trim()[0] || "?").toUpperCase();
}
