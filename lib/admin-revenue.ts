import { getPlanPriceIds, plans, type PlanKey } from "@/lib/billing";

// What the paying subscriptions come to in a month.
//
// The prices come from lib/billing.ts rather than being typed here.
// They used to be a second list inside the admin overview -- five
// numbers that a change to Pro would have left behind, with nothing
// to say so.
//
// A yearly plan is spread over twelve months, so the figure answers
// "what does a month look like" rather than "what landed this month".
export const monthlyValue = Object.fromEntries(
    Object.entries(plans).map(([key, plan]) => {
        const amount = Number(plan.price.replace(/[^0-9.]/g, ""));

        return [key, plan.interval === "year" ? amount / 12 : amount];
    }),
) as Record<PlanKey, number>;

// Null when Stripe cannot be reached: the pages draw a dash rather
// than a wrong number, which a zero would be.
export async function monthlyRecurringRevenue(priceIds: (string | null)[]) {
    if (priceIds.length === 0) return 0;

    try {
        const planByPrice = Object.fromEntries(
            Object.entries(await getPlanPriceIds()).map(([plan, priceId]) => [
                priceId,
                plan as PlanKey,
            ]),
        );

        return priceIds.reduce((total, priceId) => {
            const plan = priceId ? planByPrice[priceId] : undefined;

            return total + (plan ? monthlyValue[plan] : monthlyValue.pro_monthly);
        }, 0);
    } catch {
        return null;
    }
}
