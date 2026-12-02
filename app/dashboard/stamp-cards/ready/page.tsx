import { permanentRedirect } from "next/navigation";

// Mockup 76 draws one list with no filters: full cards first, then
// the rest nearest to full. So this address has nothing of its own
// to show -- what it used to list is the top of that list now.
//
// Nothing points here from an email, a Wallet pass or anything
// printed; checked before removing the page.
export default function Moved() {
    permanentRedirect("/dashboard/stamp-cards");
}
