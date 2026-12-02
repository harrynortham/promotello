import { permanentRedirect } from "next/navigation";
import { connection } from "next/server";

// Mockup 76 draws one list with no filters: full cards first, then
// the rest nearest to full. So this address has nothing of its own
// to show -- what it used to list is the top of that list now.
//
// Nothing points here from an email, a Wallet pass or anything
// printed; checked before removing the page.
export default async function Moved() {
    // This page sits under a layout that needs the signed-in
    // person, so there is nothing here to prerender; saying so
    // keeps it out of the static export, which the build fails
    // on otherwise.
    await connection();

    permanentRedirect("/dashboard/stamp-cards");
}
