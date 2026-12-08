import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

// The Stripe CLI forwarding webhooks while the tests run.
//
// tests/e2e/billing.spec.ts pays for a plan in Checkout and then
// waits for the app to know about it. Nothing tells the app unless
// something forwards the event, so without this the test does not
// fail -- it waits, times out, and says a plan never arrived, which
// is true and useless.
//
// Started here rather than by hand because the one instruction
// nobody follows is the one in the README.

const PID_FILE = path.join(process.cwd(), "tests", ".stripe-listener.pid");

// The eleven app/api/stripe/webhook/route.ts switches on. The CLI
// refuses to listen without being told which.
const EVENTS = [
    "checkout.session.completed",
    "customer.subscription.created",
    "customer.subscription.updated",
    "customer.subscription.deleted",
    "payment_method.attached",
    "customer.updated",
    "invoice.paid",
    "invoice.payment_failed",
    "charge.refunded",
    "charge.dispute.created",
    "radar.early_fraud_warning.created",
].join(",");

function cliIsThere() {
    try {
        execFileSync("stripe", ["--version"], { stdio: "ignore" });
        return true;
    } catch {
        return false;
    }
}

export function startStripeListener() {
    const key = process.env.STRIPE_SECRET_KEY ?? "";

    if (!key) {
        console.warn("[stripe] no STRIPE_SECRET_KEY: billing tests will fail waiting for a plan.");
        return;
    }

    // Never the live account. The CLI has its own idea of which mode
    // it is in, so the key is passed per run rather than trusting
    // whatever `stripe switch` last chose.
    if (!key.startsWith("sk_test_")) {
        throw new Error(
            "[stripe] STRIPE_SECRET_KEY is not a test key. Refusing to forward live webhooks into a test run.",
        );
    }

    if (!cliIsThere()) {
        console.warn(
            "[stripe] the Stripe CLI is not installed, so billing tests will fail waiting for a plan. brew install stripe/stripe-cli/stripe",
        );
        return;
    }

    // The CLI's signing secret does not change between sessions, so
    // it can live in .env.local and nothing has to read the
    // listener's output to find it. If it has drifted, say which one
    // is stale rather than letting every event fail its signature
    // check in silence.
    const expected = execFileSync("stripe", ["listen", "--print-secret"], {
        env: { ...process.env, STRIPE_API_KEY: key },
        encoding: "utf8",
    }).trim();

    if (process.env.STRIPE_WEBHOOK_SECRET !== expected) {
        // A warning, not a throw. This used to stop the whole suite:
        // one stale secret and 410 tests never ran, when the only ones
        // that need a signed event are in billing.spec.ts. Everything
        // else is told nothing and loses nothing.
        //
        // The command is printed out in full, because the alternative
        // is reading it out of CLAUDE.md every few weeks.
        console.warn(
            "\n[stripe] STRIPE_WEBHOOK_SECRET in .env.local is not the one this CLI signs with,\n"
                + "so billing.spec.ts will fail waiting for a plan. Everything else is unaffected.\n\n"
                + "  Put this in .env.local as STRIPE_WEBHOOK_SECRET:\n\n"
                + `    ${expected}\n\n`
                + "  then restart the dev server so it reads it.\n",
        );

        return;
    }

    stopStripeListener();

    const listener = spawn(
        "stripe",
        ["listen", "--forward-to", "localhost:3000/api/stripe/webhook", "--events", EVENTS],
        {
            env: { ...process.env, STRIPE_API_KEY: key },
            detached: true,
            stdio: "ignore",
        },
    );

    listener.unref();
    fs.writeFileSync(PID_FILE, String(listener.pid), "utf8");
    console.log(`[stripe] forwarding webhooks (pid ${listener.pid}).`);
}

export function stopStripeListener() {
    if (!fs.existsSync(PID_FILE)) return;

    const pid = Number(fs.readFileSync(PID_FILE, "utf8").trim());
    fs.rmSync(PID_FILE, { force: true });

    if (!Number.isFinite(pid)) return;

    try {
        process.kill(pid);
    } catch {
        // Already gone, which is the state we wanted.
    }
}
