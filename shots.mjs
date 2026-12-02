import { chromium } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
const OUT = "/Users/harrynortham/.claude/jobs/e4b55dad/tmp/shots";
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const browser = await chromium.launch();
for (const [name, email] of [["ready", "offers-ready@example.com"], ["none", "offers-none@example.com"], ["used", "offers-used@example.com"]]) {
    for (const w of [390, 1280]) {
        const page = await (await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 1000 } })).newPage();
        await page.goto("http://localhost:3000/login", { waitUntil: "networkidle" });
        await page.locator("input[type=email]").fill(email);
        await page.getByRole("button", { name: "Email me a code" }).click();
        await page.locator("#login-code").waitFor({ timeout: 15000 });
        const { data } = await admin.auth.admin.generateLink({ type: "magiclink", email });
        await page.locator("#login-code").fill(data.properties.email_otp);
        const s = page.locator("form").filter({ has: page.locator("#login-code") }).getByRole("button");
        if (await s.count()) await s.first().click();
        await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 });
        await page.goto("http://localhost:3000/dashboard/offers", { waitUntil: "networkidle" });
        await page.waitForTimeout(1200);
        await page.screenshot({ path: `${OUT}/offers-${name}-${w}.png`, fullPage: true });
        if (w === 390) console.log(name, "h1:", await page.evaluate(() => document.querySelector("h1")?.textContent?.trim()));
        await page.context().close();
    }
}
await browser.close();
