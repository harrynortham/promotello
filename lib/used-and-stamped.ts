// Where an old /redemptions link should land.
//
// The address was in sent email, in notifications already written
// and in people's muscle memory, so it still answers. Where it goes
// depends on what the link was for, and that decision is here rather
// than in the route so it can be tested without a browser.

export function whereRedemptionsWent(
    businessId: string,
    query: Record<string, string | undefined>,
): string {
    const base = `/business/${businessId}`;

    // A code in hand means somebody is serving a customer, and that
    // is Today now.
    if (query.code || query.used) {
        const carried = new URLSearchParams();
        if (query.code) carried.set("code", query.code);
        if (query.used) carried.set("used", query.used);
        carried.set("scan", "1");

        return `${base}?${carried.toString()}`;
    }

    // What has not been used yet was never this page's job: it is the
    // count beside each offer.
    if (query.show === "to-use") return `${base}/offers`;

    const kept = new URLSearchParams();
    for (const key of ["offer", "page"] as const) {
        if (query[key]) kept.set(key, query[key] as string);
    }

    const text = kept.toString();

    return `${base}/used-and-stamped${text ? `?${text}` : ""}`;
}
