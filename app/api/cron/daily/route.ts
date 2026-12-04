import { runAutomations } from "@/lib/automations";
import { reconcileBusinessPlans } from "@/lib/plan-reconcile";
import { runCardMessages } from "@/lib/card-messages";
import { sendBusinessSignupReminders, sendLifecycleEmails } from "@/lib/business-lifecycle";
import { sendDailySummaries } from "@/lib/business-notifications";
import {
    flagPostersPointingNowhere,
    remindAboutExpiringOffers,
    remindAboutExpiringVouchers,
    tellUsWhatIsWaiting,
} from "@/lib/daily-notices";
import { submitRecentPosts } from "@/lib/indexnow";
import { sendMonthlyReports } from "@/lib/monthly-report";
import { retryOfferAnnouncements } from "@/lib/new-offer-email";
import { flagLeadsDueToday } from "@/lib/sales-due";
import { catchUpOnPostcodes } from "@/lib/places/catch-up";
import { createAdminClient } from "@/utils/supabase/admin";
import { deleteOldNotifications } from "@/lib/notify";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

// Daily job (see vercel.json). Vercel sends CRON_SECRET as a bearer token.
export async function GET(request: Request) {
    const secret = process.env.CRON_SECRET;

    if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
        return new Response("Unauthorized", { status: 401 });
    }

    // The plan, for anybody the webhook missed. Logged rather than
    // thrown, like the rest of this run.
    const plans = await reconcileBusinessPlans().catch((error) => {
        console.error("Daily job: could not reconcile plans", error);
        return null;
    });

    const automations = await runAutomations();

    // The three stamp card messages. Logged rather than thrown, like
    // the rest of this run: one failing job must not stop the others.
    const cardMessages = await runCardMessages().catch((error) => {
        console.error("Daily job: stamp card messages failed", error);
        return null;
    });
    const lifecycle = await sendLifecycleEmails();
    // Logged, not thrown, so one failing job doesn't stop the rest.
    const signupReminders = await sendBusinessSignupReminders().catch((error) => {
        console.error("Daily job: business sign-up reminders failed", error);
        return null;
    });
    const dailySummaries = await sendDailySummaries();
    // After the day's own sends: if a quota was what stopped an
    // announcement, today's quota shouldn't go on it before today's email.
    const announcements = await retryOfferAnnouncements().catch((error) => {
        console.error("Daily job: offer announcement retry failed", error);
        return null;
    });
    // The things nobody does, that happen anyway: an offer running
    // out, a voucher expiring in a pocket, a poster advertising last
    // month. Each one is logged rather than thrown, for the same reason
    // as the rest — one quiet failure must not take the job with it.
    const expiringOffers = await remindAboutExpiringOffers().catch((error) => {
        console.error("Daily job: expiring offer notices failed", error);
        return null;
    });
    const expiringVouchers = await remindAboutExpiringVouchers().catch((error) => {
        console.error("Daily job: expiring voucher notices failed", error);
        return null;
    });
    const stalePosters = await flagPostersPointingNowhere().catch((error) => {
        console.error("Daily job: poster notices failed", error);
        return null;
    });
    const ourQueues = await tellUsWhatIsWaiting().catch((error) => {
        console.error("Daily job: the admin queue notice failed", error);
        return null;
    });

    // Who is due the next touch in the sales pipeline. Flags only: the
    // sending is approved by a person (docs/SALES-PIPELINE.md).
    const salesDue = await flagLeadsDueToday().catch((error) => {
        console.error("Daily job: the sales pipeline check failed", error);
        return null;
    });

    const { data: expiredPreviews } = await createAdminClient().rpc("delete_expired_business_previews");
    const oldNotifications = await deleteOldNotifications();

    // Google-derived names and addresses, thirty days on. The place_id
    // stays — it is the one field the Places policies exempt, and the
    // one that stops a later sweep offering the same business again.
    const { data: clearedFromGoogle } = await createAdminClient().rpc(
        "clear_expired_candidate_cache",
    );
    const indexNow = await submitRecentPosts().catch(() => ({ submitted: 0 }));

    // The locations and leads still waiting on a postcode lookup, because
    // the service was down when they saved or their postcode was too new
    // for it. Logged rather than thrown, like the rest of this run.
    const postcodes = await catchUpOnPostcodes().catch((error) => {
        console.error("Catching up on postcodes failed", error);
        return null;
    });

    // Monthly value reports go out on the 1st (UK date).
    const ukDay = Number(new Intl.DateTimeFormat("en-GB", { day: "numeric", timeZone: DEFAULT_TIME_ZONE }).format(new Date()));
    const reports = ukDay === 1 ? await sendMonthlyReports() : null;

    return Response.json({
        salesDue,
        plans,
        automations,
        cardMessages,
        lifecycle,
        signupReminders,
        dailySummaries,
        announcements,
        expiringOffers,
        expiringVouchers,
        stalePosters,
        ourQueues,
        expiredPreviews,
        oldNotifications,
        clearedFromGoogle,
        indexNow,
        postcodes,
        reports,
    });
}
