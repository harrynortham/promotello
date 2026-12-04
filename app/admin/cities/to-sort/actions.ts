"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/utils/supabase/server";

// Sorting a name: the four things a card on To sort can do.
//
// Each goes through the database functions, which check that the
// person is a platform admin and write the audit log entry. Nothing
// here is trusted to have done that already.
//
// Every one of them moves businesses, so every one revalidates the
// pages that count them: the list itself, the nav badge and Today all
// read the same query.

function refresh() {
    revalidatePath("/admin/cities/to-sort");
    revalidatePath("/admin/cities");
    revalidatePath("/admin");
}

export async function putNameIn(
    nameKey: string,
    districtCode: string,
    cityId: string,
    exampleName: string,
    areaId: string | null = null,
) {
    const supabase = await createClient();

    const { error } = await supabase.rpc("sort_town_name", {
        in_country: "GB",
        in_name_key: nameKey,
        in_district_code: districtCode,
        in_city_id: cityId,
        in_area_id: areaId,
        in_example_name: exampleName,
    });

    if (error) return { error: error.message };

    refresh();

    return { error: null };
}

// "New town or city", with the name editable: "bristol" becomes
// "Bristol" before anything is made, because the name is what every
// page shows from then on.
export async function makeTownFor(nameKey: string, districtCode: string, name: string) {
    const supabase = await createClient();
    const tidy = name.trim();

    if (tidy.length < 2) return { error: "Give the town or city a name." };

    const slug = tidy
        .toLowerCase()
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

    const { data: city, error: madeIt } = await supabase
        .from("cities")
        .insert({ name: tidy, slug })
        .select("id")
        .single();

    if (madeIt) {
        // A name somebody else already made is not an error worth
        // showing as one: sort into the one that exists.
        const { data: existing } = await supabase
            .from("cities")
            .select("id")
            .ilike("name", tidy)
            .maybeSingle();

        if (!existing) return { error: madeIt.message };

        return putNameIn(nameKey, districtCode, existing.id, tidy);
    }

    return putNameIn(nameKey, districtCode, city!.id, tidy);
}

// What would move, before anything moves. Read for the confirmation on
// "Accept all suggestions" and before any single choice that would
// take more than a handful with it.
export async function wouldMove(nameKey: string, districtCode: string) {
    const supabase = await createClient();

    const { data, error } = await supabase.rpc("town_name_preview", {
        in_country: "GB",
        in_name_key: nameKey,
        in_district_code: districtCode,
    });

    if (error) return { businesses: 0, error: error.message };

    // returns table (businesses bigint), so a row rather than a
    // number -- and bigint arrives as a string.
    const row = (Array.isArray(data) ? data[0] : data) as { businesses?: number | string } | null;

    return { businesses: Number(row?.businesses ?? 0), error: null };
}

// Addition 3: several at once. Each name is sorted on its own and
// written to the audit log on its own, because "who put Fishponds in
// Bristol" is the question somebody asks later, not "who pressed the
// button that did eleven things".
export async function putManyIn(
    choices: { nameKey: string; districtCode: string; exampleName: string }[],
    cityId: string,
) {
    for (const one of choices) {
        const { error } = await putNameIn(one.nameKey, one.districtCode, cityId, one.exampleName);

        if (error) return { error };
    }

    return { error: null };
}

export async function acceptSuggestions(
    choices: {
        nameKey: string;
        districtCode: string;
        exampleName: string;
        cityId: string | null;
        areaId: string | null;
        newName: string | null;
    }[],
) {
    for (const one of choices) {
        const { error } = one.cityId
            ? await putNameIn(one.nameKey, one.districtCode, one.cityId, one.exampleName, one.areaId)
            : await makeTownFor(one.nameKey, one.districtCode, one.newName ?? one.exampleName);

        if (error) return { error };
    }

    return { error: null };
}
