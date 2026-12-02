import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { ShopLogo } from "@/components/shop-logo";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/utils/supabase/server";

// Places you follow (mockups 75 and 81 put it in the navigation).
//
// Following is how a person hears when somewhere they like puts an
// offer up, and until now the only screen that showed who they
// followed was a list of switches inside /account/emails -- which is
// about email, not about the places.

export const metadata = { title: "Places" };

type Followed = {
    business_id: string;
    businesses: { slug: string | null; name: string; logo_url: string | null } | null;
};

async function Places() {
    await connection();

    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) redirect("/login");

    const { data } = await supabase
        .from("business_followers")
        .select("business_id, businesses ( slug, name, logo_url )")
        .eq("user_id", user.id);

    const places = ((data ?? []) as unknown as Followed[])
        .filter((row) => row.businesses)
        .sort((a, b) => a.businesses!.name.localeCompare(b.businesses!.name));

    if (places.length === 0) {
        return (
            <div className="rounded-[22px] border-2 border-[#151412] bg-white p-6">
                <h2 className="m-0 font-heading text-[22px] font-extrabold tracking-[-0.4px]">
                    You don&apos;t follow anywhere yet
                </h2>

                <p className="m-0 mt-1.5 text-[15px] leading-[1.5] text-[#4F4A42]">
                    Follow a place and you&apos;ll hear when it puts up a new offer.
                </p>

                <Link
                    href="/explore"
                    className="mt-4 inline-flex min-h-[50px] items-center rounded-full bg-[#151412] px-6 font-heading text-[16px] font-extrabold text-[#F4F0E6]"
                >
                    Find places near you
                </Link>
            </div>
        );
    }

    return (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {places.map((row) => {
                const place = row.businesses!;

                return (
                    <li key={row.business_id}>
                        <Link
                            href={place.slug ? `/@${place.slug}` : "/explore"}
                            className="flex items-center gap-3.5 rounded-[22px] border-2 border-[#151412] bg-white p-4"
                        >
                            <ShopLogo name={place.name} logoUrl={place.logo_url} size={48} />

                            <span className="min-w-0 flex-1 truncate font-heading text-[19px] font-extrabold tracking-[-0.4px]">
                                {place.name}
                            </span>

                            <span className="shrink-0 text-[14px] font-semibold text-[#4F4A42]">
                                Open
                            </span>
                        </Link>
                    </li>
                );
            })}
        </ul>
    );
}

export default function PlacesPage() {
    return (
        <div className="flex flex-col gap-[18px]">
            <header className="flex flex-col gap-1.5">
                <h1 className="m-0 font-heading text-[40px] font-extrabold leading-[0.96] tracking-[-1.2px]">
                    Places you follow
                </h1>

                <p className="m-0 max-w-[620px] text-[17px] leading-[1.5] text-[#4F4A42]">
                    You hear when these put up a new offer.
                </p>
            </header>

            <Suspense fallback={<Skeleton className="h-40 rounded-[22px]" />}>
                <Places />
            </Suspense>
        </div>
    );
}
