import { BRAND_ACCENT, BRAND_FAINT, BRAND_INK, BRAND_MUTED } from "@/lib/brand";
import { EMAIL_WIDTH, emailShell, escapeHtml, sendEmails, type Email } from "@/lib/email";
import { companyDisclosure } from "@/lib/legal";
import { absoluteUrl } from "@/lib/site";
import { releaseClaims } from "@/lib/email-claims";
import { fillIn } from "@/lib/automation-message";
import { isOn } from "@/lib/automations";
import { createAdminClient } from "@/utils/supabase/admin";
import { newOfferFromFollowed } from "@/lib/notifications";
import { notifyUsers } from "@/lib/notify";

type OfferForEmail = {
    title: string;
    slug: string;
    discount: string;
    description: string;
    expires_at: string | null;
    businesses: { name: string } | null;
};

function expiryLabel(expiresAt: string | null) {
    if (!expiresAt) return null;
    return new Date(`${expiresAt.slice(0, 10)}T00:00:00`).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
    });
}

import { stillRunning } from "@/lib/offers";

export function newOfferEmail(
    offer: OfferForEmail,
    to: string,
    unsubscribeToken: string,
    // The business's own line, or null for the offer's description.
    // Escaped with everything else: they write a sentence, not HTML.
    theirWords?: string | null,
): Email {
    const business = offer.businesses?.name ?? "A business you follow";
    const offerUrl = absoluteUrl(`/offers/${offer.slug}`);
    const unsubscribeUrl = absoluteUrl(`/unsubscribe/${unsubscribeToken}`);
    const oneClickUrl = absoluteUrl(`/api/unsubscribe/${unsubscribeToken}`);
    const settingsUrl = absoluteUrl("/account/notifications");
    const until = expiryLabel(offer.expires_at);
    const e = escapeHtml;

    // Their sentence with the real values in it, if they wrote one.
    const theirLine = theirWords
        ? fillIn(theirWords, { business, offer: offer.title })
        : null;

    const html = emailShell({
        rows: `<tr><td style="padding:16px 0 8px">
<p style="margin:0;font-size:13px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:${BRAND_ACCENT}">New from ${e(business)}</p>
<h1 style="margin:12px 0 0;font-size:24px;line-height:1.25">${e(offer.title)}</h1>
<p style="margin:12px 0 0;display:inline-block;background:${BRAND_ACCENT};color:${BRAND_INK};font-weight:700;font-size:15px;padding:6px 12px;border-radius:999px">${e(offer.discount)}</p>
<p style="margin:16px 0 0;font-size:15px;line-height:1.6;color:${BRAND_MUTED}">${e(theirLine ?? offer.description)}</p>
${until ? `<p style="margin:12px 0 0;font-size:13px;color:${BRAND_FAINT}">Available until ${e(until)}.</p>` : ""}
</td></tr>
<tr><td style="padding:16px 0 8px">
<a href="${offerUrl}" style="display:inline-block;background:${BRAND_ACCENT};color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:10px">Claim this offer</a>
</td></tr>`,
        footer: `<p style="max-width:${EMAIL_WIDTH}px;margin:20px auto 0;font-size:12px;line-height:1.6;color:${BRAND_FAINT}">
You're getting this because you follow ${e(business)} on Promotello.<br>
<a href="${unsubscribeUrl}" style="color:${BRAND_FAINT}">Unsubscribe from ${e(business)}</a> · <a href="${settingsUrl}" style="color:${BRAND_FAINT}">Email settings</a>
</p>`,
    });

    const text = [
        `New from ${business}: ${offer.title}`,
        offer.discount,
        "",
        theirLine ?? offer.description,
        until ? `Available until ${until}.` : "",
        "",
        `Claim it: ${offerUrl}`,
        "",
        `You're getting this because you follow ${business} on Promotello.`,
        `Unsubscribe: ${unsubscribeUrl}`,
        "",
        companyDisclosure(),
    ]
        .filter((line, index, lines) => line !== "" || lines[index - 1] !== "")
        .join("\n");

    return {
        to,
        // A business often titles an offer exactly what offer-kinds.ts
        // builds from it, and "Free late checkout: Free late checkout" is
        // what that reads as in an inbox.
        // The guard used to be exact equality, which let through
        // "Free pastry: Free pastry with any hot drink" -- the headline
        // and the offer built from the same words, which docs/VOICE.md
        // names as the thing that is invisible in source and obvious in
        // an inbox. A title that already contains the discount says it
        // once.
        subject: offer.title.toLowerCase().includes(offer.discount.toLowerCase())
            ? offer.title
            : `${offer.discount}: ${offer.title}`,
        senderName: offer.businesses?.name,
        html,
        text,
        headers: {
            "List-Unsubscribe": `<${oneClickUrl}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
    };
}

// Everybody who follows the business, whether or not they take its
// emails. One per offer, which the dedupe key sees to.
async function notifyFollowersAboutOffer(offerId: string) {
    const admin = createAdminClient();

    const { data: offer } = await admin
        .from("offers")
        .select("id, title, slug, discount, business_id, businesses ( name )")
        .eq("id", offerId)
        .maybeSingle();

    const business = Array.isArray(offer?.businesses) ? offer.businesses[0] : offer?.businesses;

    if (!offer || !business) return;

    const { data: followers } = await admin
        .from("business_followers")
        .select("user_id")
        .eq("business_id", offer.business_id);

    await notifyUsers(
        (followers ?? []).map((follower) => follower.user_id),
        newOfferFromFollowed({
            id: offer.id,
            title: offer.title,
            slug: offer.slug,
            discount: offer.discount,
            businessName: business.name,
        }),
    );
}

// Emails a newly approved offer to the business's followers. Each follower
// is emailed at most once per offer. Call only after checking the caller may
// approve offers.
export async function emailFollowersAboutOffer(offerId: string) {
    const admin = createAdminClient();
    let theirWords: string | null = null;

    // Before the email, and on its own list. claim_new_offer_email_recipients
    // returns only followers whose emails are on, and claims them so the
    // send can't repeat; a notification goes to everybody who follows,
    // which is the point of having one. It also has to happen before the
    // early return below, or a business whose followers all turned emails
    // off would tell nobody anything.
    await notifyFollowersAboutOffer(offerId);

    // Whether this business sends it at all. Asked before the claim,
    // not after: claiming marks the followers emailed, so a switch
    // read a line later would burn the send and tell nobody.
    //
    // No row means on, which is this kind's default -- a migration
    // cannot write rows for businesses that do not exist yet, and
    // this has been going out since before it was a switch
    // (isOn() in lib/automations.ts).
    const { data: whose } = await admin
        .from("offers")
        .select("business_id")
        .eq("id", offerId)
        .maybeSingle<{ business_id: string }>();

    if (whose?.business_id) {
        const { data: setting } = await admin
            .from("business_automations")
            .select("enabled, message")
            .eq("business_id", whose.business_id)
            .eq("kind", "new_offer")
            .maybeSingle<{ enabled: boolean; message: string | null }>();

        if (!isOn("new_offer", setting)) {
            return { sent: 0, failed: 0, skipped: 0 };
        }

        theirWords = setting?.message?.trim() || null;
    }

    const { data: recipients, error } = await admin.rpc("claim_new_offer_email_recipients", {
        requested_offer_id: offerId,
    });

    if (error) {
        console.error("New offer email: failed to load followers", error);
        return { sent: 0, failed: 0, skipped: 0 };
    }

    const rows = (recipients ?? []) as { user_id: string; email: string; unsubscribe_token: string }[];

    if (rows.length === 0) {
        return { sent: 0, failed: 0, skipped: 0 };
    }

    const { data: offer } = await admin
        .from("offers")
        .select("title, slug, discount, description, expires_at, businesses ( name )")
        .eq("id", offerId)
        .single<OfferForEmail>();

    if (!offer) {
        return { sent: 0, failed: 0, skipped: 0 };
    }

    const result = await sendEmails(
        rows.map((row) => newOfferEmail(offer, row.email, row.unsubscribe_token, theirWords)),
    );

    if (result.failedTo.length > 0) {
        const lost = new Set(result.failedTo);
        const ids = rows.filter((row) => lost.has(row.email)).map((row) => row.user_id);

        await releaseClaims("New offer email", () =>
            admin.from("offer_email_sends").delete().eq("offer_id", offerId).in("user_id", ids),
        );
    }

    return result;
}

// Every other scheduled email has a next run to pick a released claim back
// up; this one didn't. An announcement is sent once, when the offer is
// approved, so a batch Resend rejects — over the daily cap, say — released
// its claims into nothing and the offer was never announced at all.
//
// This is that next run. The claim function only returns followers who
// haven't been claimed for this offer, so nobody is told twice, and it
// checks the offer is still live and the business still on a paid plan
// before sending.
//
// One thing it changes: someone who follows a business within the window
// gets an offer announced a day or two before they followed. That is a
// live offer from a business they have just chosen to follow, and the
// window keeps it recent.
const RETRY_DAYS = 2;

export async function retryOfferAnnouncements({ onlyOffer, limit = 20 }: { onlyOffer?: string; limit?: number } = {}) {
    const admin = createAdminClient();
    const since = new Date(Date.now() - RETRY_DAYS * 86_400_000).toISOString();
    const today = new Date().toISOString().slice(0, 10);

    // `onlyOffer` is for tests, so a run can't reach a real follower.
    const query = admin
        .from("offers")
        .select("id, business_id")
        .eq("approval_status", "approved")
        .is("plan_paused_at", null)
        .or(stillRunning(today))
        .gte("updated_at", since)
        .limit(limit);

    const { data: offers, error } = await (onlyOffer ? query.eq("id", onlyOffer) : query);

    if (error) {
        console.error("Offer announcements: failed to look for unsent ones", error);
        return { offers: 0, sent: 0 };
    }

    let announced = 0;
    let sent = 0;

    for (const offer of offers ?? []) {
        const [followers, emailed] = await Promise.all([
            admin
                .from("business_followers")
                .select("user_id", { count: "exact", head: true })
                .eq("business_id", offer.business_id)
                .eq("emails_enabled", true),
            admin
                .from("offer_email_sends")
                .select("user_id", { count: "exact", head: true })
                .eq("offer_id", offer.id),
        ]);

        // Everyone who could be told has been: the usual case, and cheap.
        if ((followers.count ?? 0) <= (emailed.count ?? 0)) {
            continue;
        }

        const result = await emailFollowersAboutOffer(offer.id);

        // Counted as picked up whether or not anything left the building:
        // an address can be skipped (a test address, a suppression) and the
        // offer has still had its second run.
        announced += 1;
        sent += result.sent;

        console.warn(
            `Offer announcements: ${offer.id} had ${(followers.count ?? 0) - (emailed.count ?? 0)} follower(s) an earlier run missed, sent ${result.sent}`,
        );
    }

    return { offers: announced, sent };
}
