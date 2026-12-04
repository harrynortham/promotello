import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { readToSort } from "@/lib/to-sort.server";
import { createClient } from "@/utils/supabase/server";

import { SortList } from "./sort-list";

export const metadata: Metadata = { title: "Names to sort" };

// To sort (mockup 194): the towns businesses have typed that nobody
// has placed yet.
//
// Nothing here is a queue and nothing waits on it. An unsorted
// business has a working page in its own words from the moment it
// saves; sorting only decides which listing it joins. That is why the
// blurb says so, and why the empty state is a flat "nothing to do"
// rather than a congratulation.
//
// A choice is made once per name and council, and every business that
// types the same name in the same council files itself from then on.

export default async function ToSortPage() {
    await connection();

    const supabase = await createClient();
    const cards = await readToSort(supabase);

    const { data: cities } = await supabase
        .from("cities")
        .select("id, name")
        .order("name");

    return (
        <div className="flex flex-col gap-6">
            <Link
                href="/admin/cities"
                className="text-[15px] font-semibold text-brand-ink underline-offset-4 hover:underline"
            >
                ← Towns and cities
            </Link>

            <header>
                <h1 className="font-heading text-[44px] font-extrabold leading-none tracking-[-1px]">
                    {cards.length === 1 ? "1 name to sort" : `${cards.length} names to sort`}
                </h1>

                <p className="mt-2.5 max-w-[680px] text-[16px] text-[#5F5A51]">
                    Towns businesses have typed that you haven&rsquo;t placed yet. Choose once and
                    every business that types the same name nearby files itself. Their pages
                    already work in the meantime.
                </p>
            </header>

            {cards.length === 0 ? (
                // info: nothing is wrong, nothing is blocked and there
                // is nothing to fix. It is worth saying only because an
                // empty page with no words looks like a page that
                // failed to load.
                <Alert kind="info">
                    <AlertTitle>Nothing to sort</AlertTitle>
                    <AlertDescription>Every business is in its town or city.</AlertDescription>
                </Alert>
            ) : (
                <SortList cards={cards} cities={cities ?? []} />
            )}

            <p className="text-[14px] text-[#5F5A51]">
                Every choice can be changed later from the town or city&rsquo;s page, under
                &ldquo;Names that go here&rdquo;.
            </p>
        </div>
    );
}
