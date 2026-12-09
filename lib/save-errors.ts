// What to show somebody when the database refuses a save (H8).
//
// An offer with From 18:00 and Until 09:00 passed the form and failed
// on insert, and what the business read was
//
//   new row for relation "offers" violates check constraint
//   "offers_availability_check"
//
// which names a table and a constraint and says nothing a person can
// act on. Postgres messages are written for whoever wrote the schema.
//
// So nothing goes on screen straight from the driver. Known refusals
// get words that say what to change; anything else gets a line that
// admits we do not know, and the original goes to the log where it is
// useful.

type DatabaseError = {
    code?: string | null;
    message?: string | null;
    details?: string | null;
    hint?: string | null;
};

// Constraint names are the clearest thing Postgres gives us: a check
// constraint failure names the constraint, so each one that a person
// can actually hit is answered here.
const BY_CONSTRAINT: Record<string, string> = {
    offers_availability_check:
        "Check the days and times on the offer. The start and end can't be the same time.",
    offers_schedule_check:
        "Check the days and times the offer is enforced on. The start and end can't be the same time.",
    business_hours_times_valid:
        "Check your opening hours. A day's opening and closing times can't be the same.",
    business_hours_day_unique: "That day already has hours. Change the ones there instead.",
    offers_max_redemptions_check: "The limit has to be a number greater than zero.",
};

// Postgres classes, for the refusals that are not a named check.
const BY_CODE: Record<string, string> = {
    // Not null.
    "23502": "Something needed is missing. Check the form and try again.",
    // Foreign key.
    "23503": "Something this points at has gone. Reload the page and try again.",
    // Unique.
    "23505": "That already exists.",
    // Check.
    "23514": "Something on the form isn't allowed. Check what you've entered.",
    // Our own triggers raise these.
    P0004: "That's part of the Growth plan.",
    // Permission.
    "42501": "You don't have permission to do that.",
};

export function whatWentWrong(error: DatabaseError | null | undefined, whileDoing: string) {
    if (!error) return "";

    // The original, in full, where somebody debugging can find it. Never
    // on screen: it names tables and constraints.
    console.error(`${whileDoing}: the database refused it`, {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
    });

    const named = Object.keys(BY_CONSTRAINT).find((constraint) =>
        (error.message ?? "").includes(constraint),
    );

    if (named) return BY_CONSTRAINT[named];

    if (error.code && BY_CODE[error.code]) return BY_CODE[error.code];

    // Nothing recognised. Says so plainly rather than pasting the
    // driver's words, and says the save did not happen, which is the
    // one thing they need to know.
    return "That didn't save. Nothing has changed — try again in a moment.";
}
