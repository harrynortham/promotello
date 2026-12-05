import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { createClient } from "@/utils/supabase/server";

import { AreaPage } from "./area-page";

export const metadata: Metadata = { title: "Area" };

// One area (mockup 195).
//
// A server component for the reads, because three of them go together
// and a page that draws half an area is worse than one that waits.
// Everything that changes anything is in area-page.tsx, which is where
// the buttons live.

export default async function Page({
    params,
}: {
    params: Promise<{ slug: string; areaSlug: string }>;
}) {
    await connection();

    const { slug, areaSlug } = await params;
    const supabase = await createClient();

    const { data: areas } = await supabase.rpc("area_for_admin", {
        in_city_slug: slug,
        in_area_slug: areaSlug,
    });

    const area = (areas ?? [])[0];

    if (!area) notFound();

    const [
        { data: routes },
        { data: businesses },
        { data: cities },
        { data: siblings },
        { data: moves },
    ] = await Promise.all([
        supabase.rpc("area_routes", { for_area_id: area.id }),
        supabase.rpc("businesses_in_area", { for_area_id: area.id }),
        supabase.from("cities").select("id, name").order("name"),
        supabase.rpc("areas_for_admin", { for_city_id: area.city_id }),
        supabase.rpc("recent_moves", { for_area_id: area.id, how_many: 10 }),
    ]);

    return (
        <AreaPage
            area={area}
            routes={routes ?? []}
            businesses={businesses ?? []}
            cities={cities ?? []}
            siblings={(siblings ?? []).filter((one: { id: string }) => one.id !== area.id)}
            moves={moves ?? []}
        />
    );
}
