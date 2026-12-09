import { BRAND_ACCENT, BRAND_FAINT, BRAND_INK, BRAND_MUTED } from "@/lib/brand";
import { EMAIL_WIDTH, emailShell, brandedEmail, escapeHtml, sendEmails, type Email } from "@/lib/email";
import { companyDisclosure } from "@/lib/legal";
import { absoluteUrl } from "@/lib/site";
import { releaseClaims } from "@/lib/email-claims";
import { createAdminClient } from "@/utils/supabase/admin";
import { offerFullyClaimed, offerLowStock } from "@/lib/notifications";
import { notifyBusinessManagers } from "@/lib/notify";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

// Emails to a business's owners and admins about their offers, chosen in
// Settings → Notifications: a daily summary (off by default) and alerts
// when a limited offer runs low or runs out (on by default). The database
// decides what's due and records each send, so nothing is sent twice.

type DailySummary = {
    business_id: string;
    business_name: string;
    emails: string[];
    offers: { title: string; claimed: number; used: number }[];
    claimed: number;
    used: number;
};

type StockAlert = {
    kind: "offer_fully_claimed" | "low_inventory";
    business_id: string;
    business_name: string;
    offer_title: string;
    remaining: number;
    max_redemptions: number;
    emails: string[];
};

function plural(count: number, one: string, many: string) {
    return `${count} ${count === 1 ? one : many}`;
}

const settingsFooter = (businessId: string) => ({
    footer: "You're getting this because you manage this business on Promotello.",
    footerLinks: [{ label: "Notification settings", url: absoluteUrl(`/business/${businessId}/settings/notifications`) }],
});

export function dailySummaryEmail(summary: DailySummary, to: string, dayName: string): Email {
    const e = escapeHtml;
    const redemptionsUrl = absoluteUrl(`/business/${summary.business_id}/used-and-stamped`);
    const settingsUrl = absoluteUrl(`/business/${summary.business_id}/settings/notifications`);
    const headline = `${plural(summary.claimed, "voucher", "vouchers")} claimed and ${summary.used} used ${dayName}.`;

    const rows = summary.offers
        .map(
            (offer) =>
                `<tr><td style="padding:10px 0;border-bottom:1px solid #f0ebe4;font-size:14px;color:${BRAND_MUTED}">${e(offer.title)}</td><td style="padding:10px 0 10px 12px;border-bottom:1px solid #f0ebe4;font-size:15px;font-weight:600;text-align:right;white-space:nowrap">${offer.claimed}</td><td style="padding:10px 0 10px 12px;border-bottom:1px solid #f0ebe4;font-size:15px;font-weight:600;text-align:right;white-space:nowrap">${offer.used}</td></tr>`,
        )
        .join("");

    const html = emailShell({
        rows: `<tr><td style="padding:16px 0 8px">
<p style="margin:0;font-size:13px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:${BRAND_ACCENT}">${e(summary.business_name)} · Daily summary</p>
<h1 style="margin:12px 0 0;font-size:24px;line-height:1.3">${e(headline)}</h1>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px">
<tr><td style="padding:0 0 8px;font-size:12px;color:${BRAND_FAINT}">Offer</td><td style="padding:0 0 8px 12px;font-size:12px;color:${BRAND_FAINT};text-align:right">Claimed</td><td style="padding:0 0 8px 12px;font-size:12px;color:${BRAND_FAINT};text-align:right">Used</td></tr>
${rows}
</table>
<a href="${redemptionsUrl}" style="display:inline-block;margin-top:24px;background:${BRAND_ACCENT};color:${BRAND_INK};text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:10px">See redemptions</a>
</td></tr>`,
        footer: `<p style="max-width:${EMAIL_WIDTH}px;margin:20px auto 0;font-size:12px;line-height:1.6;color:${BRAND_FAINT}">You're getting this because the daily summary is on for ${e(summary.business_name)}.<br><a href="${settingsUrl}" style="color:${BRAND_FAINT}">Notification settings</a></p>`,
    });

    const text = [
        `${summary.business_name} · Daily summary`,
        headline,
        "",
        ...summary.offers.map((offer) => `${offer.title}: ${offer.claimed} claimed, ${offer.used} used`),
        "",
        `See redemptions: ${redemptionsUrl}`,
        `Notification settings: ${settingsUrl}`,
        "",
        companyDisclosure(),
    ].join("\n");

    return { to, subject: `${summary.business_name}: ${headline.replace(/\.$/, "")}`, html, text };
}

export function stockAlertEmail(alert: StockAlert, to: string): Email {
    const offersUrl = absoluteUrl(`/business/${alert.business_id}/offers`);
    const soldOut = alert.kind === "offer_fully_claimed";

    const { html, text } = brandedEmail({
        title: soldOut
            ? `${alert.business_name}: all ${alert.max_redemptions} of "${alert.offer_title}" have been claimed`
            : `${alert.business_name}: only ${plural(alert.remaining, "claim", "claims")} left on "${alert.offer_title}"`,
        paragraphs: soldOut
            ? [
                "Nobody else can claim it now. Customers who already have a voucher can still use it until it expires.",
                "If it's going well, raise the limit or start a new offer to keep the momentum going.",
            ]
            : [
                `${alert.max_redemptions - alert.remaining} of ${alert.max_redemptions} have been claimed.`,
                "Raise the limit if you'd like more people to have it, or let it run out.",
            ],
        action: { label: "Manage offers", url: offersUrl },
        ...settingsFooter(alert.business_id),
    });

    return {
        to,
        subject: soldOut ? `Fully claimed: ${alert.offer_title}` : `Running low: ${alert.offer_title}`,
        html,
        text,
    };
}

// Daily: yesterday's summary (UK date) for businesses that turned it on.
export async function sendDailySummaries(today = new Date()) {
    const yesterday = new Date(today.getTime() - 86_400_000);
    const ukDate = new Intl.DateTimeFormat("en-CA", { timeZone: DEFAULT_TIME_ZONE }).format(yesterday);

    const { data, error } = await createAdminClient().rpc("claim_daily_summaries", { summary_date: ukDate });

    if (error) {
        console.error("Daily summaries: failed to claim", error);
        return { businesses: 0, sent: 0 };
    }

    const summaries = (data ?? []) as DailySummary[];
    const { sent, failedTo } = await sendEmails(
        summaries.flatMap((summary) => summary.emails.map((to) => dailySummaryEmail(summary, to, "yesterday"))),
    );

    if (failedTo.length > 0) {
        await releaseClaims("Daily summaries", () =>
            createAdminClient()
                .from("business_notification_deliveries")
                .delete()
                .eq("notification_type", "daily_summary")
                .eq("delivery_date", ukDate)
                .in("recipient_email", failedTo),
        );
    }

    return { businesses: summaries.length, sent };
}

// After a claim: tells the business if the offer has run low or run out.
export async function sendOfferStockAlert(offerId: string) {
    const { data, error } = await createAdminClient().rpc("claim_offer_stock_alert", { requested_offer_id: offerId });

    if (error) {
        console.error("Offer stock alert: failed to claim", error);
        return { sent: 0 };
    }

    const alerts = (data ?? []) as StockAlert[];

    // Beside the email. claim_offer_stock_alert returns nothing when the
    // business has these switched off, which is why these follow the
    // email setting for now — that function is left alone.
    for (const alert of alerts) {
        await notifyBusinessManagers(
            alert.business_id,
            alert.kind === "offer_fully_claimed"
                ? offerFullyClaimed({
                    id: offerId,
                    title: alert.offer_title,
                    businessId: alert.business_id,
                    maxRedemptions: alert.max_redemptions,
                })
                : offerLowStock({
                    id: offerId,
                    title: alert.offer_title,
                    businessId: alert.business_id,
                    remaining: alert.remaining,
                }),
        );
    }

    const result = await sendEmails(alerts.flatMap((alert) => alert.emails.map((to) => stockAlertEmail(alert, to))));

    if (result.failedTo.length > 0) {
        await releaseClaims("Offer stock alert", () =>
            createAdminClient()
                .from("business_notification_deliveries")
                .delete()
                .eq("offer_id", offerId)
                .in("notification_type", alerts.map((alert) => alert.kind))
                .in("recipient_email", result.failedTo),
        );
    }

    return result;
}
