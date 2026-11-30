import { NextResponse } from "next/server";

import { londonDay, rangeFor, scanLogCsv, whatFrom, whenFrom, type ScanRow } from "@/lib/scan-log";
import { createClient } from "@/utils/supabase/server";

// The log as a file, for whatever the filters are showing.
//
// Built from the same function the page reads, so the file cannot
// hold a column the page does not: no email, no phone, no id.
// Owners and admins only, checked here because business_scan_log
// itself is open to the whole team.

const MOST = 5000;

export async function GET(
    request: Request,
    { params }: { params: Promise<{ businessId: string }> },
) {
    const { businessId } = await params;
    const url = new URL(request.url);
    const when = whenFrom(url.searchParams.get("when") ?? undefined);
    const what = whatFrom(url.searchParams.get("what") ?? undefined);

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        return NextResponse.redirect(new URL("/login", request.url));
    }

    const { data: membership } = await supabase
        .from("business_members")
        .select("role")
        .eq("business_id", businessId)
        .eq("user_id", user.id)
        .maybeSingle();

    // The log is the team's to read. The file is the owner's.
    if (!membership || !["owner", "admin"].includes(membership.role)) {
        return new NextResponse("Not found", { status: 404 });
    }

    const range = rangeFor(when, londonDay(new Date()));

    const { data, error } = await supabase.rpc("business_scan_log", {
        requested_business_id: businessId,
        from_day: range.from,
        to_day: range.to,
        what,
        page_size: MOST,
        page_offset: 0,
    });

    if (error) {
        return new NextResponse("Not found", { status: 404 });
    }

    const { data: business } = await supabase
        .from("businesses")
        .select("name")
        .eq("id", businessId)
        .single();

    const named = (business?.name ?? "used-and-stamped")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

    // The BOM is for Excel, which otherwise reads an accented name
    // as mojibake.
    return new NextResponse(`﻿${scanLogCsv((data?.rows ?? []) as ScanRow[])}`, {
        headers: {
            "content-type": "text/csv; charset=utf-8",
            "content-disposition": `attachment; filename="${named}-used-and-stamped.csv"`,
            "cache-control": "no-store",
        },
    });
}
