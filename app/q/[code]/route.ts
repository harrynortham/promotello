import { NextResponse } from "next/server";

import { joinStampCardCard } from "@/lib/join-stamp-card";
import { deviceFromUserAgent } from "@/lib/qr";
import { createClient } from "@/utils/supabase/server";
import { createPublicClient } from "@/utils/supabase/public";

// A poster for a stamp card is an invitation to join it, so a scan
// should end with the card in somebody's phone rather than on a page
// describing it. record_qr_scan answers with the business and the card
// it is still handing out, in that shape.
const CARD_SCAN = /^\/businesses\/([^#?]+)#stamp-card-([0-9a-f-]+)$/i;

// Short link printed on QR posters: records the scan, then sends the visitor
// to the business or offer the code points at.
export async function GET(
    request: Request,
    { params }: { params: Promise<{ code: string }> },
) {
    const { code } = await params;

    // Not the homepage: someone who has just scanned a poster is standing
    // in a shop, and "here is our front page" answers nothing. A code only
    // resolves to null while its business is waiting for approval or after
    // it is suspended — there is no public page to send anyone to. Every
    // other code lands somewhere, even when what it pointed at has gone.
    const destination = new URL("/q/unavailable", request.url);

    if (/^[a-z0-9]{6,16}$/i.test(code)) {
        const { data: path, error } = await createPublicClient().rpc("record_qr_scan", {
            requested_code: code,
            requested_device: deviceFromUserAgent(request.headers.get("user-agent")),
        });

        if (error) {
            console.error("QR scan: failed to record scan", error);
        }

        const card = typeof path === "string" ? CARD_SCAN.exec(path) : null;

        if (card) {
            return NextResponse.redirect(await cardDestination(card[1], card[2], request.url), 307);
        }

        if (typeof path === "string" && path.startsWith("/")) {
            // A stamp card code resolves to a path with an anchor on it, and a
            // code whose target has gone resolves to one with a query on it.
            // Assigning either to pathname escapes the # or ? — a path that
            // doesn't exist rather than a place on the page. Each part is
            // set as the part it is.
            const [beforeHash, hash] = path.split("#");
            const [pathname, query] = beforeHash.split("?");

            destination.pathname = pathname;

            for (const [key, value] of new URLSearchParams(query)) {
                destination.searchParams.set(key, value);
            }

            destination.searchParams.set("ref", "qr");

            if (hash) {
                destination.hash = hash;
            }
        }
    }

    // Only when nothing resolved, and set here rather than up with the
    // fallback URL because the block above rewrites this same object on
    // its way to a real page — a code set earlier would ride along onto
    // the business's page. It lets /q/unavailable name the business whose
    // page we have not finished reading; it is the code printed on the
    // poster in their hand, not anything they did not already have.
    if (destination.pathname === "/q/unavailable") {
        destination.searchParams.set("code", code);
    }

    // 307 so browsers don't cache the redirect and skip counting later scans.
    return NextResponse.redirect(destination, 307);
}

// Where a scanned card poster lands.
//
// Signed out, that is the sign-up page — it takes an address, emails a
// code and lets somebody who already has an account in through the same
// door — carrying ?join=1 so the card is theirs the moment they are.
// Signed in, there is nothing to ask: the card is added here and they
// land on it.
async function cardDestination(business: string, programId: string, requestUrl: string) {
    const joining = `/businesses/${business}?join=1`;

    try {
        const supabase = await createClient();

        const {
            data: { user },
        } = await supabase.auth.getUser();

        if (user) {
            const { joined } = await joinStampCardCard(supabase, business, user);

            if (joined) {
                return new URL(`/stamp-card/${programId}?ref=qr`, requestUrl);
            }

            // The card has gone since the poster went up: the business
            // page says so, which is where a scan used to land anyway.
            return new URL(`/businesses/${business}?ref=qr#stamp-card-${programId}`, requestUrl);
        }
    } catch (error) {
        // Reading the session is not worth failing a scan over: the
        // sign-up page is where somebody signed out was going anyway.
        console.error("QR scan: could not tell who scanned", error);
    }

    // Signed out, and the card may not be taking anybody. Asking for an
    // email address first and explaining afterwards is the wrong way
    // round: somebody at a till scanned a poster, was asked to make an
    // account, made one, and the reward for it was being told no. The
    // business page says the same thing without the account, and has
    // what is on underneath it.
    //
    // business_has_pro answers this from an anonymous client
    // (20270126090000), and a failure fails open: a scan that cannot
    // reach the database is better sent to sign up than turned away
    // from a card that is probably open.
    const open = await (async () => {
        try {
            const { data, error } = await createPublicClient().rpc("business_has_pro", {
                requested_business_id: business,
            });

            return error ? true : data !== false;
        } catch (failure) {
            console.error("QR scan: could not tell whether the card is open", failure);
            return true;
        }
    })();

    if (!open) {
        return new URL(`/businesses/${business}?ref=qr#stamp-card-${programId}`, requestUrl);
    }

    const destination = new URL("/signup", requestUrl);
    destination.searchParams.set("next", joining);
    destination.searchParams.set("ref", "qr");

    return destination;
}
