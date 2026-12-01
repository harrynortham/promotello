import { permanentRedirect } from "next/navigation";

import { whereRedemptionsWent } from "@/lib/used-and-stamped";

// The page is called "Used and stamped" and lives at that address.
// This one stays because the old address is in sent email, in
// notifications already written, and in people's hands. Where it
// sends them is decided in lib/used-and-stamped.ts, where it can be
// tested.
export default async function RedemptionsMoved({
    params,
    searchParams,
}: {
    params: Promise<{ businessId: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const { businessId } = await params;
    const query = await searchParams;

    const one = (key: string) => {
        const value = query[key];
        return typeof value === "string" ? value : undefined;
    };

    permanentRedirect(
        whereRedemptionsWent(businessId, {
            code: one("code"),
            used: one("used"),
            show: one("show"),
            offer: one("offer"),
            page: one("page"),
        }),
    );
}
