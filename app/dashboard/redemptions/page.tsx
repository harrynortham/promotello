import { permanentRedirect } from "next/navigation";

// /dashboard/redemptions is /dashboard/offers (mockup 77, which calls
// the page "Your offers"). The old address is in sent email, so it
// keeps working rather than being deleted -- the exception the
// no-redirects-when-renaming rule allows for.
export default function Moved() {
    permanentRedirect("/dashboard/offers");
}
