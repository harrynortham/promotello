"use client";

import { createContext, useContext } from "react";
import Link from "next/link";

// The frame every setup step sits in (mockups 172 to 177 on a desktop,
// 180 to 185 on a phone).
//
// Dark, full screen, no dashboard chrome: no rail, no tabs, no footer,
// until the final screen. The form is on the left and the page they
// are building on the right, filling in as they type; on a phone the
// preview folds behind "See your page so far" and the main button is
// pinned to the bottom.
//
// Every value here is the mockups': 36/48 of padding, 48 between the
// columns, a 560 form against a 380 aside, 6px of progress bar with
// 6px between the five.

export const SETUP_STEPS = 5;

// The preview, handed down so StepActions can fold it in above the
// button -- which is where mockups 180 to 184 put it. Passing it
// through five step components instead would be five call sites
// repeating the same thing.
const Preview = createContext<React.ReactNode>(null);

export function SetupFrame({
  step,
  children,
  aside,
  finishLater,
}: {
  // Which of the five, for the counter and the bar.
  step: number;
  children: React.ReactNode;
  aside: React.ReactNode;
  // Where "Finish later" goes. Mockups 172 to 176 draw no way out
  // of the flow, and the shell this replaces had one in its
  // header: somebody halfway through should be able to leave and
  // come back to the step they stopped at, which the flow already
  // supports. A drawing that leaves it out is a drawing, not a
  // decision to trap them.
  finishLater?: string;
}) {
  return (
    <Preview.Provider value={aside}>
      <div className="flex min-h-dvh flex-wrap items-start justify-center gap-12 bg-[#151412] px-6 py-9 text-[#F4F0E6] lg:px-12">
        {/* The column of questions is the page's main landmark.
            The frame was a stack of divs, so a screen reader had
            no way to skip the chrome to the form. */}
        <main className="flex min-w-0 max-w-[560px] flex-[1_1_480px] flex-col gap-[26px]">
          <header className="flex items-center justify-between gap-4">
            <span className="font-heading text-[24px] font-extrabold tracking-[-0.5px]">
              promotello<span className="text-[#C8F53C]">.</span>
            </span>

            <span className="flex items-center gap-4">
              <span className="text-[14px] font-semibold text-[#A8A39A]">
                Step {step} of {SETUP_STEPS}
              </span>

              {finishLater && (
                <Link
                  href={finishLater}
                  className="inline-flex min-h-11 items-center text-[14px] font-semibold text-[#A8A39A] underline underline-offset-4"
                >
                  Finish later
                </Link>
              )}
            </span>
          </header>

          <ProgressBar step={step} />

          {children}
        </main>

        <aside className="hidden min-w-0 flex-[1_1_380px] flex-col items-center justify-center gap-4 self-stretch rounded-[32px] bg-[#24221F] p-8 lg:flex">
          {aside}
        </aside>
      </div>
    </Preview.Provider>
  );
}

function ProgressBar({ step }: { step: number }) {
  return (
    <div
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={SETUP_STEPS}
      aria-valuenow={step}
      aria-label={`Step ${step} of ${SETUP_STEPS}`}
      className="flex gap-1.5"
    >
      {Array.from({ length: SETUP_STEPS }, (_, index) => (
        <span
          key={index}
          className={`h-1.5 flex-1 rounded-full ${
            index < step ? "bg-[#C8F53C]" : "bg-[#3A3731]"
          }`}
        />
      ))}
    </div>
  );
}

// The words over the preview, and the line under it, which are the
// same on every step.
export function PreviewFrame({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* The phone's fold says this on its own summary, so the
          label only belongs beside the desktop column. */}
      <span className="hidden text-[12px] font-semibold uppercase tracking-[1.5px] text-[#A8A39A] lg:block">
        Your page so far
      </span>

      {children}

      <span className="max-w-[280px] text-center text-[14px] leading-[1.45] text-[#A8A39A]">
        It fills in as you go. Nothing here is fixed; you can change all of it
        later.
      </span>
    </>
  );
}

// The main button, and what sits under it. On a phone it is pinned to
// the bottom of the screen, clear of the home indicator and above the
// keyboard; on a desktop it sits in the flow.
export function StepActions({
  label,
  href,
  onNext,
  pending = false,
  back,
  skip,
}: {
  label: string;
  // When the next thing is a page rather than a save -- step 5
  // hands over to the offer editor -- the main action is a link,
  // so it opens in a tab and shows its address like any other.
  href?: string;
  onNext?: () => void;
  pending?: boolean;
  back?: string;
  skip?: { label: string; onSkip: () => void };
}) {
  const preview = useContext(Preview);

  return (
    <>
      {/* The page they are building, folded away above the
                button on a phone (mockups 180 to 184). A details
                rather than a button: it opens without anything of
                ours running, and a screen reader announces it as
                what it is. */}
      {preview && (
        <details className="rounded-[20px] bg-[#24221F] px-4 py-1 lg:hidden">
          <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-2.5 text-[15px] font-semibold [&::-webkit-details-marker]:hidden">
            See your page so far
            <span aria-hidden="true" className="text-[#C8F53C]">
              Show
            </span>
          </summary>

          <div className="flex flex-col items-center gap-4 pb-4 pt-2">
            {preview}
          </div>
        </details>
      )}

      <div
        className="sticky bottom-0 -mx-6 flex flex-col items-center gap-3 bg-[#151412] px-6 pt-3 lg:static lg:mx-0 lg:items-start lg:bg-transparent lg:px-0"
        style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}
      >
        {href ? (
          <Link
            href={href}
            className="inline-flex min-h-[54px] w-full items-center justify-center rounded-full bg-[#C8F53C] px-7 font-heading text-[18px] font-extrabold text-[#151412] lg:w-auto"
          >
            {label}
          </Link>
        ) : (
          <button
            type={onNext ? "button" : "submit"}
            onClick={onNext}
            disabled={pending}
            className="inline-flex min-h-[54px] w-full items-center justify-center rounded-full bg-[#C8F53C] px-7 font-heading text-[18px] font-extrabold text-[#151412] disabled:opacity-60 lg:w-auto"
          >
            {pending ? "Saving…" : label}
          </button>
        )}

        {(back || skip) && (
          <div className="flex items-center gap-5">
            {back && (
              <Link
                href={back}
                className="inline-flex min-h-11 items-center text-[15px] font-semibold text-[#A8A39A]"
              >
                Back
              </Link>
            )}

            {skip && (
              <button
                type="button"
                onClick={skip.onSkip}
                className="inline-flex min-h-11 items-center text-[15px] font-semibold text-[#A8A39A] underline underline-offset-4"
              >
                {skip.label}
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}
