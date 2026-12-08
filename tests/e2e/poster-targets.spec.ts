import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import { STATE_PATH, BUSINESS_AUTH, CUSTOMER_AUTH } from "../global-setup";

test.use({ storageState: BUSINESS_AUTH });

// Every target a poster can point at, scanned. The dashboard says
// where each one goes; this is the only place that checks the sheet
// on the wall agrees, because a poster that opens the wrong thing
// is not found until somebody is standing in the shop holding it.

const admin = () =>
    createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );

type Made = { id: string; code: string };

async function poster(businessId: string, label: string, extra: Record<string, unknown>) {
    const { data, error } = await admin()
        .from("qr_codes")
        .insert({ business_id: businessId, label, poster_layout: "classic", ...extra })
        .select("id, code")
        .single();

    if (error) throw new Error(`${label}: ${error.message}`);

    return data as Made;
}

async function scan(request: import("@playwright/test").APIRequestContext, code: string) {
    const res = await request.get(`/q/${code}`, { maxRedirects: 0 });

    return { status: res.status(), to: res.headers()["location"] ?? "" };
}

test("every target a poster can point at opens what the dashboard says", async ({ request }) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const db = admin();

    const [{ data: offer }, { data: card }, { data: business }] = await Promise.all([
        db
            .from("offers")
            .select("id, slug")
            .eq("business_id", businessId)
            .eq("approval_status", "approved")
            .is("plan_paused_at", null)
            .limit(1)
            .maybeSingle(),
        db
            .from("stamp_card_programs")
            .select("id")
            .eq("business_id", businessId)
            .eq("is_active", true)
            .is("closed_at", null)
            .limit(1)
            .maybeSingle(),
        db.from("businesses").select("slug").eq("id", businessId).single(),
    ]);

    expect(offer, "the test business has a live offer").not.toBeNull();
    expect(business!.slug, "and a page to land on").toBeTruthy();

    // record_qr_scan writes the business path by id, not by handle.
    const page = `/businesses/${businessId}`;
    const made: Made[] = [];

    try {
        // The page: nothing set, which is what "See your page" means.
        const toPage = await poster(businessId, "E2E Target Page", {});
        made.push(toPage);
        expect((await scan(request, toPage.code)).to, "a page poster opens the page").toContain(page);

        // An offer: its own address, not the business page.
        const toOffer = await poster(businessId, "E2E Target Offer", { offer_id: offer!.id });
        made.push(toOffer);
        expect((await scan(request, toOffer.code)).to, "an offer poster opens that offer").toContain(
            `/offers/${offer!.slug}`,
        );

        // Follow: the follow screen for this business, by id.
        const toFollow = await poster(businessId, "E2E Target Follow", { follows: true });
        made.push(toFollow);
        expect((await scan(request, toFollow.code)).to, "a follow poster opens the follow page").toContain(
            `/follow/${businessId}`,
        );

        // A review poster goes through /review/<id>, which counts the
        // click and then sends them to Google. The Google address is
        // not in record_qr_scan: that returns paths on our own site.
        const toReview = await poster(businessId, "E2E Target Review", { reviews: true });
        made.push(toReview);
        const review = await scan(request, toReview.code);
        expect(review.status, "a review poster resolves").toBe(307);
        expect(review.to, "and goes by way of the review link").toContain(
            `/review/${businessId}?source=poster`,
        );

        // And that link really does reach the reviews. With one set,
        // the next hop is Google; the click is counted on the way.
        const { data: had } = await db
            .from("businesses")
            .select("google_review_url")
            .eq("id", businessId)
            .single();

        await db
            .from("businesses")
            .update({ google_review_url: "https://g.page/r/e2e-review-test/review" })
            .eq("id", businessId);

        const onward = await request.get(`/review/${businessId}?source=poster`, {
            maxRedirects: 0,
        });

        expect(onward.status()).toBe(307);
        expect(onward.headers()["location"], "the next hop is the review link").toBe(
            "https://g.page/r/e2e-review-test/review",
        );

        // And with no link set -- which is how a poster can exist at
        // all, since the picker only blocks making a new one -- the
        // scan still lands somewhere useful rather than nowhere.
        await db.from("businesses").update({ google_review_url: null }).eq("id", businessId);

        const without = await request.get(`/review/${businessId}?source=poster`, {
            maxRedirects: 0,
        });

        expect(without.status()).toBe(307);
        expect(without.headers()["location"], "it falls back to the page").toContain(page);

        await db
            .from("businesses")
            .update({ google_review_url: had?.google_review_url ?? null })
            .eq("id", businessId);

        // The stamp card, when one is being handed out: the page,
        // scrolled to the card.
        if (card) {
            const toCard = await poster(businessId, "E2E Target Card", {
                stamp_card_program_id: card.id,
            });
            made.push(toCard);
            expect((await scan(request, toCard.code)).to, "a card poster opens the card").toContain(
                `#stamp-card-${card.id}`,
            );
        }

        // Every one of them counted its scan.
        for (const one of made) {
            const { count } = await db
                .from("qr_scans")
                .select("id", { count: "exact", head: true })
                .eq("qr_code_id", one.id);

            expect(count, `${one.code} counted its scan`).toBe(1);
        }
    } finally {
        for (const one of made) await db.from("qr_codes").delete().eq("id", one.id);
    }
});

// The Free plan covers one poster, and review cards sit outside that
// one with a limit of three of their own. The trigger is what counts,
// not the page, so this asks the database directly: a business could
// otherwise be told it has room and then refused on save.
test("the Free plan allows one poster, and three review cards beside it", async () => {
    const { freeBusinessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const db = admin();

    const { data: already } = await db
        .from("qr_codes")
        .select("id")
        .eq("business_id", freeBusinessId)
        .is("archived_at", null);

    const made: string[] = [];

    try {
        // Clear the way, and put back whatever was there.
        for (const row of already ?? []) {
            await db.from("qr_codes").update({ archived_at: new Date().toISOString() }).eq("id", row.id);
        }

        const first = await poster(freeBusinessId, "E2E Free One", {});
        made.push(first.id);

        // The second is refused by the trigger, not by the page.
        const { error: second } = await db
            .from("qr_codes")
            .insert({ business_id: freeBusinessId, label: "E2E Free Two", poster_layout: "classic" });

        expect(second, "a second poster is refused on Free").not.toBeNull();
        expect(second!.message).toMatch(/Free plan includes 1 QR code/i);

        // Review cards do not count towards that one.
        for (const n of [1, 2, 3]) {
            const card = await poster(freeBusinessId, `E2E Free Review ${n}`, { reviews: true });
            made.push(card.id);
        }

        const { error: fourth } = await db.from("qr_codes").insert({
            business_id: freeBusinessId,
            label: "E2E Free Review 4",
            poster_layout: "review_quiet",
            reviews: true,
        });

        expect(fourth, "the fourth review card is refused").not.toBeNull();
        expect(fourth!.message).toMatch(/Three review posters is the limit/i);
        expect(fourth!.message, "and it does not say counter or till").not.toMatch(/counter|till/i);
    } finally {
        for (const id of made) await db.from("qr_codes").delete().eq("id", id);
        for (const row of already ?? []) {
            await db.from("qr_codes").update({ archived_at: null }).eq("id", row.id);
        }
    }
});

// Who may do what to a poster. An owner and an admin run the place;
// anybody else is on the team, and the team prints posters rather
// than changing them (docs/ACCOUNT-MENU.md). Checked on the screens
// rather than in the helper, because a helper returning the right
// answer to nobody is the bug that keeps happening.
test("the team may look and print; changing one is the owner's", async ({ browser }) => {
    const { businessId, customerUserId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const db = admin();
    const made = await poster(businessId, "E2E Role Poster", {});

    // Put them on the team, whatever they were before. An insert that
    // quietly failed because a row already existed would leave this
    // test asking an owner whether owners see owner buttons.
    await db
        .from("business_members")
        .delete()
        .eq("business_id", businessId)
        .eq("user_id", customerUserId);

    const { error: joined } = await db
        .from("business_members")
        .insert({ business_id: businessId, user_id: customerUserId, role: "member" });

    expect(joined, "the customer is on the team for this test").toBeNull();

    const page = await (
        await browser.newContext({ storageState: CUSTOMER_AUTH })
    ).newPage();

    try {
        const base = `/business/${businessId}/posters`;

        // The list is theirs to read.
        await page.goto(base);
        await expect(page.getByText("E2E Role Poster").first()).toBeVisible({ timeout: 20_000 });

        // And the print screen, because printing is what they are
        // there for.
        await page.goto(`${base}/${made.id}/print`);
        await expect(page.getByRole("heading", { name: "Print it" })).toBeVisible({ timeout: 20_000 });

        // The three that change it send them back to the list.
        for (const action of ["look", "point", "down"]) {
            await page.goto(`${base}/${made.id}/${action}`);
            await page.waitForURL(`**${base}`, { timeout: 20_000 });
        }

        // Making one is not theirs either.
        await page.goto(`${base}/new`);
        await page.waitForURL(`**${base}`, { timeout: 20_000 });

        // And none of the buttons that lead there are drawn for them.
        for (const name of ["Make a poster", "Change the look", "Take it down"]) {
            await expect(
                page.getByRole("link", { name }),
                `${name} is not offered to the team`,
            ).toHaveCount(0);
        }

        const { data: after } = await db
            .from("qr_codes")
            .select("label")
            .eq("id", made.id)
            .single();

        expect(after!.label, "and the poster is as it was").toBe("E2E Role Poster");
    } finally {
        await db.from("qr_codes").delete().eq("id", made.id);
        await db
            .from("business_members")
            .delete()
            .eq("business_id", businessId)
            .eq("user_id", customerUserId);
    }
});

// H3: a poster outlives the offer it was printed for.
//
// The code on a printed sheet never changes, so every state its offer
// can end up in has to land somewhere a customer can use. Only the
// business's own Pause was broken -- record_qr_scan read plan_paused_at
// alone, so a paused offer still resolved to /offers/<slug>, a page
// that will not render a paused offer. The scan ended on "OFFER
// UNAVAILABLE. We couldn't find that deal." with somebody standing at
// the till holding the poster.
test("a poster still lands somewhere when its offer is paused, ended or gone", async ({
    request,
}) => {
    const { businessId } = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    const db = admin();

    const { data: offer, error } = await db
        .from("offers")
        .insert({
            business_id: businessId,
            title: "H3 poster offer",
            discount: "Free coffee",
            description: "A poster outlives it.",
            terms: "Once per customer.",
            kind: "freebie",
            kind_item: "coffee",
            availability: "Any time",
            approval_status: "approved",
        })
        .select("id, slug")
        .single();

    if (error) throw new Error(`offer: ${error.message}`);

    const code = await poster(businessId, "H3 poster", { offer_id: offer!.id });

    try {
        // Live, for the comparison: it opens the offer itself.
        expect((await scan(request, code.code)).to, "live").toContain(`/offers/${offer!.slug}`);

        // The business's own Pause. The business page says "That offer
        // isn't running just now" and lists what else is on.
        await db.from("offers").update({ paused_at: new Date().toISOString() }).eq("id", offer!.id);
        const paused = await scan(request, code.code);
        expect(paused.to, "the owner's pause").toContain(`/businesses/${businessId}`);
        expect(paused.to, "the owner's pause").toContain("ended=paused");

        // The plan's pause, which already worked.
        await db
            .from("offers")
            .update({ paused_at: null, plan_paused_at: new Date().toISOString() })
            .eq("id", offer!.id);
        expect((await scan(request, code.code)).to, "the plan's pause").toContain("ended=paused");

        // Ended.
        await db
            .from("offers")
            .update({ plan_paused_at: null, expires_at: "2020-01-01" })
            .eq("id", offer!.id);
        expect((await scan(request, code.code)).to, "ended").toContain("ended=offer");

        // Deleted: the id goes with the offer, the printed sheet does
        // not, and former_target keeps the title behind.
        await db.from("offers").delete().eq("id", offer!.id);
        const gone = await scan(request, code.code);
        expect(gone.to, "deleted").toContain(`/businesses/${businessId}`);
        expect(gone.to, "deleted").toContain("ended=");

        // Never the dead end: /q/unavailable is only for a business
        // nobody can see.
        expect(gone.to, "deleted").not.toContain("/q/unavailable");
    } finally {
        await db.from("qr_codes").delete().eq("id", code.id);
        await db.from("offers").delete().eq("id", offer!.id);
    }
});
