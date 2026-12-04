import "server-only";

import { createStripeClient } from "@/utils/stripe/server";
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone";

// The two things the app does not keep: the card and the receipts.
//
// subscriptions holds has_payment_method, a boolean -- enough to know
// whether a trial will charge, and nothing a person can recognise. The
// brand, the last four and the expiry live at Stripe and are read here
// per request and never written down. Card details are not ours to
// store, and storing them would put this app somewhere it has no
// business being.
//
// Receipts are the same: Stripe has them, hosts the PDFs, and is the
// only honest source for what was actually charged.

export type CardOnFile = {
    brand: string;
    last4: string;
    expiryMonth: number;
    expiryYear: number;
};

export type Receipt = {
    id: string;
    date: string;
    description: string;
    amount: string;
    status: string;
    pdf: string | null;
};

export type BillingFromStripe = {
    card: CardOnFile | null;
    receipts: Receipt[];
    // Distinct from "no card" and "no receipts": Stripe did not answer,
    // so the page must say it could not look rather than say there is
    // nothing (docs/VOICE.md -- a page that guesses about money is
    // worse than one that admits it does not know).
    unavailable: boolean;
};

const NOTHING: BillingFromStripe = { card: null, receipts: [], unavailable: true };

// Stripe is a third party on the render path of a page that must load.
// If it is slow, the plan still has to appear, so the whole read is
// raced against a clock and gives up rather than holding the page.
const PATIENCE = 4000;

function money(amount: number, currency: string) {
    return new Intl.NumberFormat("en-GB", {
        style: "currency",
        currency: currency.toUpperCase(),
    }).format(amount / 100);
}

function day(seconds: number) {
    return new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: DEFAULT_TIME_ZONE,
    }).format(new Date(seconds * 1000));
}

export async function billingFromStripe(
    customerId: string | null,
    limit = 6,
): Promise<BillingFromStripe> {
    if (!customerId) {
        // Nobody has ever paid, so there is nothing to fail at: an
        // empty answer, not an unavailable one.
        return { card: null, receipts: [], unavailable: false };
    }

    const stripe = createStripeClient();

    const read = (async (): Promise<BillingFromStripe> => {
        const [customer, invoices] = await Promise.all([
            stripe.customers.retrieve(customerId, {
                expand: ["invoice_settings.default_payment_method"],
            }),
            stripe.invoices.list({ customer: customerId, limit }),
        ]);

        let card: CardOnFile | null = null;

        if (!("deleted" in customer && customer.deleted)) {
            const method = customer.invoice_settings?.default_payment_method;

            if (method && typeof method !== "string" && method.card) {
                card = {
                    brand: method.card.brand,
                    last4: method.card.last4,
                    expiryMonth: method.card.exp_month,
                    expiryYear: method.card.exp_year,
                };
            }
        }

        return {
            card,
            receipts: invoices.data
                // A draft has not been charged and has no PDF. Listing
                // it as a receipt would be inventing a payment.
                .filter((invoice) => invoice.status && invoice.status !== "draft")
                .map((invoice) => ({
                    id: invoice.id ?? "",
                    date: day(invoice.created),
                    description:
                        invoice.lines.data[0]?.description ?? invoice.number ?? "Promotello",
                    // What Stripe says was charged, in Stripe's own
                    // currency and pence. Nothing is recalculated here.
                    amount: money(invoice.amount_paid || invoice.amount_due, invoice.currency),
                    status: invoice.status ?? "unknown",
                    pdf: invoice.invoice_pdf ?? invoice.hosted_invoice_url ?? null,
                })),
            unavailable: false,
        };
    })();

    const clock = new Promise<BillingFromStripe>((resolve) =>
        setTimeout(() => resolve(NOTHING), PATIENCE),
    );

    try {
        return await Promise.race([read, clock]);
    } catch (failure) {
        console.error("Billing: Stripe would not answer", failure);
        return NOTHING;
    }
}

// "Visa ending 4242". Stripe's brand is a lowercase slug.
export function cardLine(card: CardOnFile) {
    const brand = card.brand === "amex" ? "Amex" : card.brand.charAt(0).toUpperCase() + card.brand.slice(1);

    return `${brand} ending ${card.last4}`;
}

export function expiryLine(card: CardOnFile) {
    return `Expires ${String(card.expiryMonth).padStart(2, "0")}/${String(card.expiryYear).slice(-2)}`;
}
