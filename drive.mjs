// A visible browser of its own, with a profile that survives between
// calls so the sign-in holds. One command per call, so each step is
// interruptible.
import { chromium } from "playwright";

const [, , action, ...rest] = process.argv;

const browser = await chromium.connectOverCDP("http://localhost:9333");
const ctx = browser.contexts()[0];

// The tab the run is using: the one already on the app, else the first.
const page =
    ctx.pages().find((p) => p.url().includes("localhost:3000")) ?? ctx.pages()[0] ?? (await ctx.newPage());

await page.bringToFront();

async function look() {
    const text = (await page.locator("body").innerText().catch(() => ""))
        .split("\n").map((l) => l.trim()).filter(Boolean);

    console.log(JSON.stringify({
        url: page.url(),
        h1: await page.locator("h1").first().innerText().catch(() => "(none)"),
        text: text.slice(0, 70).join(" | ").slice(0, 2400),
    }, null, 1));
}

// What the script says to check on every screen, measured rather than
// eyeballed: 44px, overflow, broken images, "loyalty", contrast.
async function audit() {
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
            const r = el.getBoundingClientRect();
            const label = (el.textContent || "").trim().slice(0, 32);
            if (r.height > 0 && r.height < 44 && label) small.push(`${label} (${Math.round(r.height)}px)`);
        }

        const faint = [];
        for (const el of document.querySelectorAll("p, a, span, h1, h2, h3, label, li, td, th, div")) {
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

    console.log(JSON.stringify(found, null, 1));
}

// A whole sequence in one process: a filled field does not survive
// between calls, though the sign-in does.
async function run(steps) {
    for (const step of steps) {
        const [what, a, b] = step;

        if (what === "goto") {
            await page.goto(`http://localhost:3000${a}`, { waitUntil: "domcontentloaded" });
            await page.waitForTimeout(Number(b) || 1600);
        } else if (what === "fill") {
            await page.locator(a).fill("");
            await page.locator(a).fill(b);
        } else if (what === "click") {
            await page.getByRole("button", { name: new RegExp(a) }).first().click();
            await page.waitForTimeout(Number(b) || 1800);
        } else if (what === "clickLink") {
            await page.getByRole("link", { name: new RegExp(a) }).first().click();
            await page.waitForTimeout(Number(b) || 1800);
        } else if (what === "clickText") {
            await page.getByText(new RegExp(a)).first().click();
            await page.waitForTimeout(Number(b) || 1800);
        } else if (what === "code") {
            const res = await fetch("http://localhost:55324/api/v1/messages?limit=1");
            const inbox = await res.json();
            const code = (inbox.messages?.[0]?.Subject ?? "").split(" ")[0];
            await page.locator(a).fill(code);
            console.log("code:", code);
        } else if (what === "wait") {
            await page.waitForTimeout(Number(a) || 1000);
        } else if (what === "look") {
            await look();
        } else if (what === "audit") {
            await audit();
        }
    }
}

switch (action) {
    case "steps":
        await run(JSON.parse(rest.join(" ")));
        await look();
        break;
    case "goto":
        await page.goto(`http://localhost:3000${rest[0]}`, { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(1600);
        await look();
        break;
    case "look": await look(); break;
    case "audit": await audit(); break;
    case "fill":
        await page.locator(rest[0]).fill(rest[1]);
        console.log("filled", rest[0]);
        break;
    case "click":
        await page.getByRole(rest[0], { name: new RegExp(rest[1]) }).first().click();
        await page.waitForTimeout(1800);
        await look();
        break;
    case "console": {
        const seen = [];
        page.on("console", (m) => { if (m.type() === "error") seen.push(m.text().slice(0, 120)); });
        await page.reload({ waitUntil: "domcontentloaded" });
        await page.waitForTimeout(2200);
        console.log(JSON.stringify(seen.slice(0, 6), null, 1));
        break;
    }
}

// Detach, never close: the window stays up so Harry can see it.
await browser.close();
