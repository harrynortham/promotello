import { defineConfig, devices } from "@playwright/test";
import { config } from "dotenv";

// Load .env.local so NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY
// are available in globalSetup, which runs outside the Next.js server process.
config({ path: ".env.local" });

export default defineConfig({
    testDir: "./tests",
    // tests/unit holds plain Node tests with no browser and no database:
    // `npm run test:unit`.
    testIgnore: "**/unit/**",
    fullyParallel: false,
    // One retry everywhere, not only on CI. The suite runs against
    // `npm run dev`, which compiles a route the first time something
    // asks for it, and late in a 13-minute run that can take longer
    // than a test's 30 seconds -- growth.spec.ts and mobile-menu.spec.ts
    // have each timed out once that way and passed on their own
    // straight after. A retry absorbs the compile; a test that is
    // actually broken still fails twice.
    //
    // Playwright reports a test that needed its retry as flaky rather
    // than passing it silently, so this hides nothing: a growing flaky
    // count is the signal that something real is wrong.
    retries: 1,
    workers: 1,
    reporter: [["html", { open: "never" }]],
    use: {
        baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000",
        trace: "on-first-retry",
        // Retries are off locally, so "on-first-retry" means nothing
        // is ever kept from a local failure -- not a trace, not a
        // picture. A failing assertion left only its own text, and
        // what the page actually showed had to be guessed at.
        screenshot: "only-on-failure",
    },
    projects: [
        { name: "setup", testMatch: /auth\.setup\.ts/ },
        {
            name: "chromium",
            use: { ...devices["Desktop Chrome"] },
            dependencies: ["setup"],
        },
    ],
    globalSetup: "./tests/global-setup.ts",
    globalTeardown: "./tests/global-teardown.ts",
    webServer: {
        command: "npm run dev",
        url: "http://localhost:3000",
        reuseExistingServer: true,
        timeout: 60_000,
    },
});
