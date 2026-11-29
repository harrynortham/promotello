import Link from "next/link";

import { TearLine } from "@/components/brand-shapes";
import { HandleLookup } from "@/components/handle-lookup";
import { Wordmark } from "@/components/wordmark";

// docs/restyle/mockups/61-404-page.html.
//
// What was here sent people to Explore, Browse offers and Meet local
// businesses -- three addresses that redirect home since the
// directory went dark. A 404 whose own suggestions are dead ends is
// worse than the 404.
//
// The handle box is the mockup's, and it earns its place: most of the
// 404s we will get are a mistyped or out-of-date shop address, and
// that is the one thing somebody standing in a shop doorway can fix
// themselves.
export default function NotFound() {
    return (
        <main className="flex min-h-dvh flex-col bg-brand-ink px-5 py-6 text-brand-paper">
            <header className="mx-auto w-full max-w-[1120px]">
                <Wordmark />
            </header>

            <div className="mx-auto flex w-full max-w-[1120px] flex-1 flex-wrap items-center gap-x-12 gap-y-12 py-10">
              <div className="min-w-0 flex-[3_1_380px]">
                <span className="inline-flex w-fit rounded-full bg-brand-accent px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[1.5px] text-brand-on-accent">
                    Wrong door
                </span>

                <h1 className="mt-6 font-heading text-6xl font-extrabold leading-[0.9] tracking-tight sm:text-7xl">
                    Nothing here.
                </h1>

                <p className="mt-5 max-w-xl text-lg leading-8 text-[#D9D4C8]">
                    We can&apos;t find that page. The link might be old, or there&apos;s a typo in
                    the address.
                </p>

                <div className="mt-8 flex flex-wrap gap-3">
                    <Link
                        href="/"
                        className="flex min-h-14 items-center rounded-full bg-brand-accent px-7 font-heading text-[17px] font-extrabold text-brand-on-accent"
                    >
                        Back to the start
                    </Link>

                    <Link
                        href="/help"
                        className="flex min-h-14 items-center rounded-full border-2 border-brand-paper/25 px-7 font-heading text-[17px] font-extrabold"
                    >
                        Get help
                    </Link>
                </div>

                <HandleLookup />
              </div>

              {/* The mockup's ticket: admit none. Built from the same
                  shapes as a real offer, which is the joke. */}
              <div aria-hidden="true" className="flex min-w-0 flex-[1_1_340px] justify-center">
                  <div
                      className="w-full max-w-[420px] rounded-[26px] bg-brand-accent px-10 pb-7 pt-8 text-brand-ink"
                      style={{ transform: "rotate(4deg)" }}
                  >
                      <span className="text-[13px] font-semibold uppercase tracking-[1.4px]">
                          Admit none
                      </span>

                      <p className="mt-3 font-heading text-[clamp(96px,13vw,168px)] font-extrabold leading-[0.82] tracking-[-6px]">
                          404
                      </p>

                      <TearLine className="mt-3.5 border-t-[3px] border-brand-ink/80" />

                      <span className="mt-3.5 flex justify-between gap-2.5 text-sm font-semibold">
                          <span>Page not found</span>
                          <span>No such address</span>
                      </span>
                  </div>
              </div>
            </div>

            <nav
                aria-label="Other places to go"
                className="mx-auto flex w-full max-w-[1120px] flex-wrap gap-x-7 gap-y-1.5 border-t border-[#3A3731] pt-3.5"
            >
                {[
                    ["How it works", "/how-it-works"],
                    ["Features", "/features"],
                    ["Pricing", "/pricing"],
                ].map(([label, href]) => (
                    <Link
                        key={href}
                        href={href}
                        className="flex min-h-11 items-center text-[15px] font-semibold text-brand-paper/70 hover:text-brand-paper"
                    >
                        {label}
                    </Link>
                ))}
            </nav>
        </main>
    );
}
