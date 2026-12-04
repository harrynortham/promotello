import type { Metadata } from "next";
import { connection } from "next/server";

import { countToSort } from "@/lib/to-sort.server";
import { createClient } from "@/utils/supabase/server";

import { CitiesList } from "./cities-list";

export const metadata: Metadata = { title: "Towns and cities" };

// Towns and cities (mockup 188). The list itself reads its rows in the
// browser, as it always has; this is here for one number.
//
// "Names to sort" comes from the same read as the nav badge and the
// line on Today (lib/to-sort.server.ts), rather than a count of its
// own in SQL. The rules for what counts as a name waiting are in
// TypeScript, and a second implementation could disagree with the
// first -- which is the one thing a count beside a link must never do.

export default async function CitiesPage() {
    await connection();

    const supabase = await createClient();
    const toSort = await countToSort(supabase);

    return <CitiesList toSort={toSort.count} />;
}
