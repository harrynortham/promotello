import { redirect } from "next/navigation";

// notifications moved. The brief asks for a redirect here rather than a
// deleted path, because these addresses are in sent emails and in
// help articles -- which is the exception docs/VOICE.md and the
// no-redirects rule both allow for.
export default function Moved() {
    redirect("/account/emails");
}
