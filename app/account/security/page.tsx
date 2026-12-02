import { redirect } from "next/navigation";
import { connection } from "next/server";

// security moved. The brief asks for a redirect here rather than a
// deleted path, because these addresses are in sent emails and in
// help articles -- which is the exception docs/VOICE.md and the
// no-redirects rule both allow for.
export default async function Moved() {
    // This page sits under a layout that needs the signed-in
    // person, so there is nothing here to prerender; saying so
    // keeps it out of the static export, which the build fails
    // on otherwise.
    await connection();

    redirect("/account");
}
