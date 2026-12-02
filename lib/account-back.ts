// Where the account area's back chevron goes (mockup 139).
//
// Whatever screen they came from, if it was one of ours: an owner who
// opened their account from the business dashboard should land back
// on it, and a hardcoded /dashboard sent everybody to the customer
// area whoever they were.
//
// Opened cold -- from a link in an email, or a fresh tab -- there is
// no back to go to, so it falls to where that person belongs. That is
// the same rule landingFor() uses after signing in, and the two
// should not disagree.

export type BackShop = { id: string; role: string };

export function accountBack(
    referrer: string,
    origin: string,
    shops: BackShop[],
): { kind: "history" } | { kind: "href"; href: string } {
    if (referrer && origin && referrer.startsWith(origin)) {
        let path = "";

        try {
            path = new URL(referrer).pathname;
        } catch {
            path = "";
        }

        // Coming from inside the account area is not coming from
        // somewhere to go back to: the chevron leaves the area.
        if (path && !path.startsWith("/account")) return { kind: "history" };
    }

    const theirs = shops.filter((shop) => shop.role === "owner" || shop.role === "admin");

    if (theirs.length === 1) return { kind: "href", href: `/business/${theirs[0].id}` };
    if (theirs.length > 1) return { kind: "href", href: "/business/dashboard" };

    return { kind: "href", href: "/dashboard" };
}
