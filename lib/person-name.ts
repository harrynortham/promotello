import type { User } from "@supabase/supabase-js";

// What to call somebody.
//
// The name is in the auth user's metadata, put there at sign-up or by
// whichever provider they came in through, which is why there are
// three keys to try: full_name is ours and Google's, name is some
// others', given_name is what is left when a provider sends the parts
// separately.
//
// A profiles row is not the place to look: plenty of accounts have
// none, and the ones that do are a copy of the same thing.
//
// First name only. A greeting is a hello, not an address label, and
// "Hello, Priya Raman." reads like a letter from a bank.
export function firstNameOf(user: Pick<User, "user_metadata"> | null | undefined) {
    const name =
        user?.user_metadata?.full_name ??
        user?.user_metadata?.name ??
        user?.user_metadata?.given_name;

    return typeof name === "string" ? name.trim().split(/\s+/)[0] || null : null;
}
