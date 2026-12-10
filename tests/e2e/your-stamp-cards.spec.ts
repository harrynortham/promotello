import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { signInWithCode } from "../sign-in";

// The stamp cards list (76, 221), the two nothing-here states (159,
// 160) and a card's own page (224, 225, 226).
//
// Each test signs in a customer of its own. The suite shares one
// customer whose cards other specs stamp and scan, so emptying that
// wallet to see an empty page is how this spec would break them.

const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
        auth: { autoRefreshToken: false, persistSession: false },
    });

type Holding = "nothing" | "only finished" | "one full, one going";

async function aCustomerWho(holds: Holding, page: Parameters<typeof signInWithCode>[0]) {
    const held: { programId: string; full: boolean }[] = [];
    const email = `cards-${holds.replace(/[ ,]+/g, "-")}@example.test`;
    const { data: list } = await admin().auth.admin.listUsers({ perPage: 1000 });
    const found = list.users.find((one) => one.email === email);
    const user =
        found ?? (await admin().auth.admin.createUser({ email, email_confirm: true })).data.user!;

    await admin().from("stamp_cards").delete().eq("user_id", user.id);

    if (holds !== "nothing") {
        const { data: programs } = await admin()
            .from("stamp_card_programs")
            .select("id, stamps_required")
            .eq("is_active", true)
            .is("closed_at", null)
            .limit(2);

        const finished = holds === "only finished";

        for (const [index, program] of (programs ?? []).entries()) {
            // The full one was stamped longest ago, so sorting by the
            // most recent stamp alone would put it last.
            const full = index === 0;

            held.push({ programId: program.id, full: full || finished });

            await admin().from("stamp_cards").insert({
                program_id: program.id,
                user_id: user.id,
                stamps: full || finished ? program.stamps_required : 1,
                last_stamped_at: new Date(Date.now() - (full ? 5 : 1) * 86400000).toISOString(),
                ...(finished
                    ? { finished_at: new Date().toISOString(), rewards_redeemed: 1 }
                    : {}),
            });
        }
    }

    await signInWithCode(page, email, "/dashboard/stamp-cards");

    // The list subscribes and refreshes itself once the session
    // lands, which detaches whatever was on screen. Waiting for the
    // page to settle here keeps that out of every test below.
    await expect(page.getByRole("heading", { name: "Stamp cards", exact: true })).toBeVisible();
    await page.waitForLoadState("networkidle");

    return { user, held };
}

test("a full card sorts first, and asks to be shown", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    await aCustomerWho("one full, one going", page);

    const cards = page.locator("main li");
    await expect(cards).toHaveCount(2);

    // 76: the reward waiting is the top card, whatever its last stamp.
    await expect(cards.first()).toContainText("Reward ready");
    await expect(cards.first().getByRole("link", { name: /^Show your .* card$/ })).toBeVisible();
    await expect(cards.first()).toContainText("Card full. Show this when you pay.");

    // The one still going says how far along, and opens.
    await expect(cards.nth(1)).toContainText(/\d+ of \d+/);
    await expect(cards.nth(1).getByRole("link", { name: /^Open your .* card$/ })).toBeVisible();
    await expect(cards.nth(1)).toContainText("Show your card when you pay.");
});

test("both buttons open the card's own page", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    await aCustomerWho("one full, one going", page);

    // The list refreshes itself as stamps land, which can detach the
    // link between resolving it and clicking it.
    const open = async (which: number, name: RegExp) => {
        await expect(async () => {
            await page.locator("main li").nth(which).getByRole("link", { name }).click({ timeout: 5000 });
            await expect(page).toHaveURL(/\/stamp-card\/[0-9a-f-]{36}$/, { timeout: 5000 });
        }).toPass({ timeout: 30000 });
    };

    await open(0, /^Show your .* card$/);

    await page.goBack();
    await open(1, /^Open your .* card$/);
});

test("a customer with no cards sees 159", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    await aCustomerWho("nothing", page);

    await expect(page.getByRole("heading", { name: "No stamp cards yet" })).toBeVisible();
    await expect(page.getByText("Spotted a poster?")).toBeVisible();
    await expect(page.getByRole("link", { name: "See places you follow" })).toHaveAttribute(
        "href",
        "/dashboard/places",
    );
    await expect(page.locator("main li")).toHaveCount(0);
});

test("a customer whose cards are all finished sees 160, and its two ways on", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    await aCustomerWho("only finished", page);

    await expect(page.getByRole("heading", { name: "No cards on the go" })).toBeVisible();
    await expect(page.getByRole("link", { name: "See places you follow" })).toHaveAttribute(
        "href",
        "/dashboard/places",
    );
    await expect(page.getByRole("link", { name: "Look at the ones you've finished" })).toHaveAttribute(
        "href",
        "/dashboard/stamp-cards/finished",
    );

    // 160 draws no cards: the finished ones are a page away.
    await expect(page.locator("main li")).toHaveCount(0);
    await expect(page.getByText("How you get a stamp")).toBeVisible();
});

test("a stamp added elsewhere lands on the list without a reload", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    const { user } = await aCustomerWho("one full, one going", page);

    const going = page.locator("main li").nth(1);
    await expect(going).toContainText("1 of");

    const { data: card } = await admin()
        .from("stamp_cards")
        .select("id, stamps")
        .eq("user_id", user.id)
        .eq("stamps", 1)
        .single();

    await admin()
        .from("stamp_cards")
        .update({ stamps: card!.stamps + 1, last_stamped_at: new Date().toISOString() })
        .eq("id", card!.id);

    // No reload: the page is listening.
    await expect(page.locator("main li").filter({ hasText: "2 of" })).toBeVisible({ timeout: 20000 });
});

// ---------------------------------------------------------------------------
// A card's own page (224, 225, 226)
// ---------------------------------------------------------------------------

test("a card on the go says how far along it is, and what staff will do", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    const { held } = await aCustomerWho("one full, one going", page);
    const going = held.find((card) => !card.full)!;

    await page.goto(`/stamp-card/${going.programId}`);

    await expect(page.getByRole("link", { name: "Your stamp cards" })).toHaveAttribute(
        "href",
        "/dashboard/stamp-cards",
    );

    // The band counts, the body says what is left, and the code is
    // the thing being held out.
    await expect(page.getByText(/^\d+ of \d+$/)).toBeVisible();
    await expect(page.getByText(/more and it's yours\.|first stamp/)).toBeVisible();
    await expect(page.getByText("Show it when you pay")).toBeVisible();
    await expect(page.locator('[data-slot="card-code"]')).toBeVisible();
    await expect(page.getByText("Staff scan it and your stamp lands straight away.")).toBeVisible();

    // When they started it. A card stamped today says that too.
    await expect(page.getByText(/^Started \d+ \w+ \d{4}/)).toBeVisible();
});

test("a full card says the reward is ready, and what the scan is for now", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    const { held } = await aCustomerWho("one full, one going", page);
    const full = held.find((card) => card.full)!;

    await page.goto(`/stamp-card/${full.programId}`);

    await expect(page.getByText("Reward ready")).toBeVisible();
    await expect(page.getByText("Card full. Show this when you pay and it's yours.")).toBeVisible();
    await expect(page.getByText("Staff scan it to give you your reward.")).toBeVisible();

    // No count in the band: there is nothing left to collect.
    await expect(page.getByText(/^\d+ of \d+$/)).toHaveCount(0);
});

test("a stamp added elsewhere lands on the card's own page without a reload", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    const { user, held } = await aCustomerWho("one full, one going", page);
    const going = held.find((card) => !card.full)!;

    await page.goto(`/stamp-card/${going.programId}`);
    await expect(page.getByText("1 of")).toBeVisible();

    const { data: card } = await admin()
        .from("stamp_cards")
        .select("id, stamps")
        .eq("user_id", user.id)
        .eq("program_id", going.programId)
        .single();

    await admin()
        .from("stamp_cards")
        .update({ stamps: card!.stamps + 1, last_stamped_at: new Date().toISOString() })
        .eq("id", card!.id);

    await expect(page.getByText("2 of")).toBeVisible({ timeout: 20000 });
});

test("a card that is not yours is not found", async ({ browser }) => {
    const mine = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    const { held } = await aCustomerWho("one full, one going", mine);

    const theirs = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    await aCustomerWho("nothing", theirs);

    await theirs.goto(`/stamp-card/${held[0].programId}`);

    // The not-found page, which is what it has always given. The
    // answer carries 200 rather than 404 because the shell -- header,
    // tabs, footer -- is streamed before the card is looked up, and
    // the status has gone by the time notFound() runs.
    await expect(theirs.getByText("Nothing here.")).toBeVisible();
    await expect(theirs.locator('[data-slot="card-code"]')).toHaveCount(0);
});

test("signed out, a card asks you to sign in and comes back to it", async ({ browser }) => {
    const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    const here = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
    const { held } = await aCustomerWho("one full, one going", here);

    await page.goto(`/stamp-card/${held[0].programId}`);

    await expect(page).toHaveURL(
        `/login?next=${encodeURIComponent(`/stamp-card/${held[0].programId}`)}`,
    );
});
