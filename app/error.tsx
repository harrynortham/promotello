"use client";

import Link from "next/link";
import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/wordmark";

type ErrorPageProps = {
    error: Error & {
        digest?: string;
    };
    reset: () => void;
};

// docs/restyle/mockups/62-error-page.html.
//
// The digest is the mockup's "Reference". It is already on the error
// object, and it is what lets somebody who writes in be matched to
// the thing that actually broke -- so it is shown rather than
// swallowed.
export default function ErrorPage({ error, reset }: ErrorPageProps) {
    useEffect(() => {
        console.error(error);
        Sentry.captureException(error);
    }, [error]);

    return (
        // Paper, not ink. The mockup softens this one on purpose:
        // "our fault, not yours" reads better on a light page than on
        // the same black as a 404.
        <main className="flex min-h-dvh flex-col bg-brand-paper px-5 py-6 text-brand-ink">
            <header className="mx-auto w-full max-w-[1120px]">
                <Wordmark on="paper" />
            </header>

            <div className="mx-auto flex w-full max-w-[1120px] flex-1 flex-wrap items-center gap-x-12 gap-y-12 py-10">
              <div className="min-w-0 flex-[3_1_360px]">
                <span className="inline-flex w-fit rounded-full bg-brand-accent px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[1.5px] text-brand-on-accent">
                    Our fault, not yours
                </span>

                <h1 className="mt-6 font-heading text-6xl font-extrabold leading-[0.9] tracking-tight sm:text-7xl">
                    That didn&apos;t load.
                </h1>

                <p className="mt-5 max-w-xl text-lg leading-8 text-brand-ink/70">
                    Something broke on our side and we&apos;ve been told about it. Try again. If it
                    keeps happening, get in touch and we&apos;ll sort it.
                </p>

                <div className="mt-8 flex flex-wrap gap-3">
                    <Button
                        type="button"
                        onClick={reset}
                        className="min-h-14 rounded-full px-7 font-heading text-[17px] font-extrabold"
                    >
                        Try again
                    </Button>

                    <Link
                        href="/"
                        className="flex min-h-14 items-center rounded-full border-2 border-brand-ink px-7 font-heading text-[17px] font-extrabold"
                    >
                        Back to the start
                    </Link>
                </div>

                {error.digest && (
                    <div className="mt-12 w-fit rounded-[14px] bg-[#E8E2D3] px-4 py-3">
                        <p className="text-xs font-semibold uppercase tracking-[1.2px] text-[#4F4A42]">
                            Reference
                        </p>

                        <p className="font-mono text-base font-semibold">{error.digest}</p>

                        <p className="text-sm text-[#4F4A42]">
                            Quote this if you{" "}
                            <Link href="/contact" className="font-semibold text-brand-ink">
                                get in touch
                            </Link>
                            .
                        </p>
                    </div>
                )}
              </div>

              {/* The mockup's drawing: a thing that has come down off
                  its string. */}
              <div aria-hidden="true" className="flex min-w-0 flex-[1_1_320px] justify-center">
                  <div className="flex w-full max-w-[380px] flex-col items-center">
                      <span className="size-3.5 rounded-full bg-brand-ink" />

                      <svg
                          width="220"
                          height="70"
                          viewBox="0 0 220 70"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          className="-mt-1 text-brand-ink"
                      >
                          <path d="M110 2 L30 68" />
                          <path d="M110 2 L190 68" />
                      </svg>

                      <div
                          className="-mt-1.5 flex w-full flex-col items-center gap-1.5 rounded-3xl bg-brand-ink px-7 py-7 text-center text-brand-paper"
                          style={{ transform: "rotate(-3deg)" }}
                      >
                          <span className="text-[13px] font-semibold uppercase tracking-[1.4px] text-[#A8A39A]">
                              Sorry
                          </span>

                          <span className="font-heading text-[clamp(34px,5vw,52px)] font-extrabold leading-[0.95] tracking-[-1.5px]">
                              Back in a <span className="text-brand-accent">minute.</span>
                          </span>
                      </div>
                  </div>
              </div>
            </div>
        </main>
    );
}
