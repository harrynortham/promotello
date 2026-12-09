// Every screen, measured: buttons under 44px, text under 4.5:1 against
// its real background, the word we do not use, broken images, sideways
// overflow.
//
//   npm run audit:screens
//
// It signs in as the sample owner with a code from the local inbox
// (http://localhost:55324), walks the dashboard, the customer side and
// the account pages, and exits non-zero if anything is wrong -- so it
// can go in front of a launch rather than being remembered.
//
// Two traps it is built around, both of which produced confident
// nonsense before they were fixed:
//
//   A dashboard draws its nav twice, once for the rail and once for the
//   phone. The hidden copy measures 1.14:1. checkVisibility walks the
//   ancestors; display and visibility on the element alone do not.
//
//   Tailwind returns oklab(... / 0.6) for an alpha blend, and the
//   nearest background may itself be a 5% tint over something else.
//   Parsing the string gives oklab components read as RGB. Painting
//   the whole stack onto a 1x1 canvas and reading the pixel lets the
//   browser do both the conversion and the compositing.
import { chromium } from "playwright";

const APP = process.env.AUDIT_APP ?? "http://localhost:3000";
const INBOX = process.env.AUDIT_INBOX ?? "http://localhost:55324";
const OWNER = process.env.AUDIT_OWNER ?? "sample-owner@example.com";

async function measure(page) {
    const found = await page.evaluate(() => {
        // Colours are resolved by the browser rather than parsed:
        // getComputedStyle returns oklab() for Tailwind's alpha blends,
        // so reading numbers out of the string gives oklab components,
        // not RGB. A 1x1 canvas paints the background and then the text
        // colour over it, and the pixel read back is exactly what a
        // reader sees -- colour space and alpha both handled.
        const pad = document.createElement("canvas").getContext("2d", { willReadFrequently: true });

        const pixelOver = (colour, under) => {
            pad.clearRect(0, 0, 1, 1);
            pad.fillStyle = under;
            pad.fillRect(0, 0, 1, 1);
            pad.fillStyle = colour;
            pad.fillRect(0, 0, 1, 1);
            const [r, g, b] = pad.getImageData(0, 0, 1, 1).data;
            return [r, g, b];
        };

        const lum = (c) => {
            const [r, g, b] = c.map((v) => {
                const s = v / 255;
                return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };

        // Whether a colour is see-through: painted over white and
        // over black it lands in two different places.
        const seeThrough = (colour) => {
            const onWhite = pixelOver(colour, "rgb(255,255,255)");
            const onBlack = pixelOver(colour, "rgb(0,0,0)");
            return onWhite.join() !== onBlack.join();
        };

        // Every background between the text and an opaque one,
        // composited. A 5% lime tint over ink is not a lime surface,
        // and treating it as one reported cream text at 1.12:1 when it
        // is nothing of the kind.
        const behind = (el) => {
            const layers = [];
            let n = el;

            while (n) {
                const bg = getComputedStyle(n).backgroundColor;

                if (bg && !/^rgba\(0, 0, 0, 0\)$|transparent/.test(bg)) {
                    layers.push(bg);
                    if (!seeThrough(bg)) break;
                }

                n = n.parentElement;
            }

            if (layers.length === 0) return "rgb(255, 255, 255)";

            // Outermost first, so each tint lands on what is under it.
            let base = seeThrough(layers[layers.length - 1]) ? "rgb(255,255,255)" : layers.pop();

            for (const layer of layers.reverse()) {
                const [r, g, b] = pixelOver(layer, base);
                base = `rgb(${r},${g},${b})`;
            }

            return base;
        };

        const shown = (el) =>
            el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
            && el.getBoundingClientRect().width >= 1;

        const small = [];
        for (const el of document.querySelectorAll("button, [role=button]")) {
            if (!shown(el)) continue;

            // A tab, a chip or a switch is allow-listed in
            // docs/restyle/DESIGN.md and draws the state it is in --
            // the Monthly/Yearly toggle on Billing, the day chips on an
            // offer. Reporting them every run teaches people to ignore
            // the output.
            if (el.matches('[role="tab"], [role="switch"], [role="radio"], [role="checkbox"]')) continue;
            if (el.hasAttribute("aria-pressed") || el.hasAttribute("aria-current")) continue;
            const r = el.getBoundingClientRect();
            const label = (el.textContent || "").trim().slice(0, 32);
            if (r.height > 0 && r.height < 44 && label) small.push(`${label} (${Math.round(r.height)}px)`);
        }

        const faint = [];
        // button included: a button whose own text is the same colour
        // as what it sits on is the worst version of this -- there,
        // pressable, and invisible. "Pause" on the offers list was
        // cream on cream, and so were both buttons on the screen
        // somebody lands on after publishing (M1). Nothing measured
        // them, because this list had every text element except the
        // one people press.
        for (const el of document.querySelectorAll(
            "p, a, span, h1, h2, h3, label, li, td, th, div, button",
        )) {
            if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
            if (!shown(el)) continue;

            // A logotype is exempt from contrast (WCAG 1.4.3), and the
            // lime full stop in "promotello." is part of the wordmark.
            // The brand colour is fixed, so flagging it every time is
            // noise.
            if (el.closest("a")?.textContent?.trim() === "promotello.") continue;

            const s = getComputedStyle(el);
            const under = behind(el);
            const [x, y] = [lum(pixelOver(s.color, under)), lum(pixelOver(under, "rgb(255,255,255)"))].sort((a, b) => b - a);
            const ratio = (x + 0.05) / (y + 0.05);
            const big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && Number(s.fontWeight) >= 700);

            if (ratio < (big ? 3 : 4.5)) {
                faint.push(`${ratio.toFixed(2)}  ${el.textContent.trim().slice(0, 34)}`);
            }
        }

        return {
            small: [...new Set(small)].slice(0, 8),
            faint: [...new Set(faint)].slice(0, 8),
            loyalty: /loyalty/i.test(document.body.innerText),
            brokenImages: [...document.querySelectorAll("img")]
                .filter((i) => i.naturalWidth === 0 && i.checkVisibility())
                .map((i) => (i.currentSrc || i.src || "?").slice(-54)),
            overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        };
    });

    return found;
}


// The screens, by where they live. A path with <id> is filled in with
// the first business the owner has.
const SCREENS = [
    ["business", ""],
    ["business", "/offers"],
    // The editor itself, not just the list. The offer photo field went
    // in with its hint at 1.1:1 -- the picker was written for the cream
    // screens -- and this walk did not visit the screen it was on, so
    // the accessibility spec caught it instead. A form is a screen.
    ["business", "/offers/new"],
    ["business", "/used-and-stamped"],
    ["business", "/customers"],
    ["business", "/stamp-card"],
    ["business", "/automations"],
    ["business", "/how-its-going"],
    ["business", "/page"],
    ["business", "/posters"],
    ["business", "/photos"],
    ["business", "/team"],
    ["business", "/billing"],
    ["business", "/settings"],
    ["business", "/address"],
    ["business", "/edit"],
    ["business", "/description"],
    ["plain", "/dashboard"],
    ["plain", "/dashboard/offers"],
    ["plain", "/dashboard/stamp-cards"],
    ["plain", "/notifications"],
    ["plain", "/account"],
    ["plain", "/account/profile"],
    ["plain", "/account/notifications"],
    ["plain", "/account/privacy"],
    ["plain", "/account/security"],
];

async function signIn(page) {
    await page.goto(`${APP}/login`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1200);

    if (page.url().includes("/business/dashboard") || page.url().includes("/dashboard")) return;

    await page.locator("#login-email").fill(OWNER);
    await page.getByRole("button", { name: /^Email me a code$/ }).first().click();
    await page.waitForTimeout(2200);

    const inbox = await (await fetch(`${INBOX}/api/v1/messages?limit=1`)).json();
    const code = (inbox.messages?.[0]?.Subject ?? "").split(" ")[0];

    if (!/^\d{6}$/.test(code)) throw new Error(`No code in the inbox at ${INBOX}`);

    await page.locator("#login-code").fill(code);
    await page.getByRole("button", { name: /^Sign in$/ }).first().click();
    await page.waitForTimeout(3000);
}

const browser = await chromium.launch({ headless: !process.env.AUDIT_WATCH });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

await signIn(page);

// The owner's first business.
await page.goto(`${APP}/business/dashboard`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);

const businessId = await page.evaluate(() => {
    const link = [...document.querySelectorAll("a")].find((el) => /^\/business\/[0-9a-f-]{36}$/.test(el.getAttribute("href") ?? ""));
    return link?.getAttribute("href")?.split("/").pop() ?? null;
});

if (!businessId) throw new Error("No business found for that owner. Has the sample data been seeded?");

let wrong = 0;

for (const [where, path] of SCREENS) {
    const url = where === "business" ? `${APP}/business/${businessId}${path}` : `${APP}${path}`;

    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1800);

    const found = await measure(page);
    const bits = [];

    if (found.small.length) bits.push(`under 44px: ${found.small.join(", ")}`);
    if (found.faint.length) bits.push(`under 4.5:1: ${found.faint.join(" / ")}`);
    if (found.loyalty) bits.push("the word we do not use is on this screen");
    if (found.brokenImages.length) bits.push(`broken images: ${found.brokenImages.join(", ")}`);
    if (found.overflow) bits.push("scrolls sideways");

    const name = (where === "business" ? `/business/<id>${path}` : path) || "/business/<id>";

    if (bits.length === 0) {
        console.log(`  ok    ${name}`);
    } else {
        wrong += bits.length;
        console.log(`  WRONG ${name}`);
        for (const bit of bits) console.log(`          ${bit}`);
    }
}

await browser.close();

console.log(`\n${SCREENS.length} screens, ${wrong === 0 ? "nothing wrong" : `${wrong} to look at`}.`);
process.exit(wrong === 0 ? 0 : 1);
