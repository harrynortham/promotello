import { NextResponse } from "next/server";

import { customersCsv, filterFrom, type Person } from "@/lib/customers";
import { createClient } from "@/utils/supabase/server";

// The same people the list shows, as a file.
//
// Built on the server from the same function, so the file cannot
// contain a column the page does not: no email, no phone, no user
// id. The function's own guard decides who may ask.

// Everybody, not the page the screen is on. More than this is a list
// nobody reads, and a query that holds the database open.
const MOST = 2000;

export async function GET(
    request: Request,
    { params }: { params: Promise<{ businessId: string }> },
) {
    const { businessId } = await params;
    const url = new URL(request.url);
    const filter = filterFrom(url.searchParams.get("show") ?? undefined);
    const search = (url.searchParams.get("find") ?? "").trim();

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        return NextResponse.redirect(new URL("/login", request.url));
    }

    const { data, error } = await supabase.rpc("business_customers", {
        requested_business_id: businessId,
        filter,
        search: search || null,
        page_size: MOST,
        page_offset: 0,
    });

    // The guard raises for anybody who is not an owner or an admin of
    // this business, which is the same answer as not being allowed.
    if (error) {
        return new NextResponse("Not found", { status: 404 });
    }

    const { data: business } = await supabase
        .from("businesses")
        .select("name")
        .eq("id", businessId)
        .single();

    const csv = customersCsv((data?.people ?? []) as Person[]);
    const named = (business?.name ?? "customers")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

    return new NextResponse(`﻿${csv}`, {
        headers: {
            // The BOM is for Excel, which otherwise reads an accented
            // name as mojibake.
            "content-type": "text/csv; charset=utf-8",
            "content-disposition": `attachment; filename="${named}-customers.csv"`,
            "cache-control": "no-store",
        },
    });
}
