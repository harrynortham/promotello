import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import {
  PhonePicture,
  PosterPicture,
  StampCardPicture,
  VoucherPicture,
} from "./product-pictures";

import { FREE_LIVE_OFFER_LIMIT } from "@/lib/billing";
import { Button } from "@/components/ui/button";

// How it works (docs/restyle/mockups/126 desktop, 127 phone).
//
// The two mockups carry identical markup and copy. Diffing them line
// by line, the only differences are the page's own padding and gap
// and the hero's top padding, so the four parts reflow on flex-wrap
// alone and there is no separate phone layout to build.
//
// Four parts, alternating dark and paper, each saying what you do and
// what they do. Every value here is the mockup's own: nothing is
// rounded to the nearest token, and where a token is close but not
// equal the mockup's number wins.
//
// The drawings are decorative and marked aria-hidden, as the mockup
// marks them. The QR is the mockup's fixed pattern rather than
// lib/qr.ts, which generates a real scannable code for a real
// business: this one is a picture of a poster, and a working code on
// a marketing page would go somewhere nobody chose.

export const metadata: Metadata = {
  title: "How it works",
  description:
    "One link for your Instagram bio, offers people show when they pay, QR posters for your window and a stamp card that brings regulars back.",
  alternates: { canonical: "/how-it-works" },
};

type Tone = "dark" | "paper";

// The two palettes the four parts alternate between. Written out once
// rather than guessed at each use.
const TONES = {
  dark: {
    section: "bg-[#24221F] text-brand-paper",
    quiet: "text-[#A8A39A]",
    pill: "bg-brand-paper text-brand-ink",
    body: "text-[#D9D4C8]",
    rule: "border-[#3A3731]",
    item: "text-brand-paper",
    bullet: "bg-brand-accent text-brand-ink",
    well: "bg-brand-ink",
  },
  paper: {
    section: "bg-brand-paper text-brand-ink",
    quiet: "text-[#4F4A42]",
    pill: "bg-brand-ink text-brand-accent",
    body: "text-[#2E2B26]",
    rule: "border-[#CFC8B8]",
    item: "text-brand-ink",
    bullet: "bg-brand-ink text-brand-paper",
    well: "bg-[#E8E2D3]",
  },
} as const;

function Eyebrow({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`text-[12px] font-semibold uppercase tracking-[1.5px] ${className}`}
    >
      {children}
    </span>
  );
}

// One of the two columns under a part: a heading and two numbered
// things, each on its own rule.
function Column({
  tone,
  title,
  items,
}: {
  tone: Tone;
  title: string;
  items: string[];
}) {
  const t = TONES[tone];

  return (
    <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-1">
      <Eyebrow className={t.quiet}>{title}</Eyebrow>

      <ul className="list-none p-0">
        {items.map((item, index) => (
          <li
            key={item}
            className={`flex items-start gap-2.5 border-t py-2.5 text-[16px] leading-[1.4] ${t.rule} ${t.item}`}
          >
            <span
              aria-hidden="true"
              className={`flex size-6 flex-none items-center justify-center rounded-full text-[12px] font-semibold ${t.bullet}`}
            >
              {index + 1}
            </span>

            {item}
          </li>
        ))}

        <li className={`border-t ${t.rule}`} />
      </ul>
    </div>
  );
}

function Part({
  tone,
  number,
  eyebrow,
  pill,
  title,
  body,
  youDo,
  theyDo,
  art,
}: {
  tone: Tone;
  number: string;
  eyebrow: string;
  pill: string;
  title: string;
  // A node, not a string: the first part names the address and
  // wants it set apart from the sentence around it.
  body: React.ReactNode;
  youDo: string[];
  theyDo: string[];
  art: React.ReactNode;
}) {
  const t = TONES[tone];

  return (
    <section
      className={`mx-auto box-border flex w-full max-w-[1280px] flex-wrap items-stretch gap-7 rounded-[30px] p-[clamp(20px,3vw,36px)] ${t.section}`}
    >
      <div className="flex min-w-0 flex-[1.5_1_380px] flex-col gap-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`font-heading text-[15px] font-extrabold ${t.quiet}`}
          >
            {number}
          </span>

          <Eyebrow className={t.quiet}>{eyebrow}</Eyebrow>

          <span
            className={`rounded-full px-[9px] py-[3px] text-[11px] font-semibold uppercase tracking-[1px] ${t.pill}`}
          >
            {pill}
          </span>
        </div>

        <h2 className="font-heading text-[clamp(32px,4.4vw,48px)] font-extrabold leading-[0.96] tracking-[-1.4px]">
          {title}
        </h2>

        <p className={`max-w-[520px] text-[18px] leading-[1.5] ${t.body}`}>
          {body}
        </p>

        <div className="mt-1.5 flex flex-wrap gap-5">
          <Column tone={tone} title="What you do" items={youDo} />
          <Column tone={tone} title="What they do" items={theyDo} />
        </div>
      </div>

      {art}
    </section>
  );
}

// The four drawings, at the sizes the mockup gives them. They are not
// shared with the home page's versions: those are smaller, and a
// component that is nearly right in two places is worse than two that
// are each exactly right.

function Section({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`mx-auto box-border w-full max-w-[1280px] ${className}`}
    >
      {children}
    </section>
  );
}

export default function HowItWorksPage() {
  // The pill on Offers. One live offer at a time on Free, from the
  // code: the mockup writes "1 live at a time" and that stops being
  // true the moment the limit moves.
  const offersPill = `Free · ${FREE_LIVE_OFFER_LIMIT} live at a time`;

  const week = [
    { label: "Found you", value: "86", width: "100%" },
    { label: "Grabbed an offer", value: "15", width: "17%" },
    { label: "Walked in", value: "12", width: "14%" },
    { label: "Came back", value: "5", width: "8%" },
  ];

  const without = [
    {
      title: "No app",
      body: "Customers tap or scan and it opens in their browser.",
    },
    {
      title: "No new hardware",
      body: "Staff scan with the phone they already have.",
    },
    {
      title: "No designer",
      body: "Your page and posters are made in your colour.",
    },
    {
      title: "No spare afternoon",
      body: "Your page is live as soon as you pick a handle. The rest can wait until you have a minute.",
    },
  ];

  return (
    <main className="flex flex-col gap-7 bg-brand-ink px-6 pb-10 pt-4 text-brand-paper sm:gap-9 sm:pb-14 sm:pt-5">
      {/* Hero */}
      {/* Mockup 166: the heading block moves into a left
                column with a photograph beside it. Measured off the
                mockup -- 1.4/420 against 1/280, 32px between them,
                44px of padding over 12. */}
      <Section className="flex flex-wrap items-center gap-8 pb-3 pt-11">
        <div className="flex min-w-0 flex-[1.4_1_420px] flex-col gap-5">
          <Eyebrow className="text-[13px] text-[#A8A39A]">How it works</Eyebrow>

          <h1 className="font-heading text-[clamp(48px,8vw,96px)] font-extrabold leading-[0.9] tracking-[-3px]">
            From a scroll to{" "}
            <span className="text-brand-accent">a regular.</span>
          </h1>

          <p className="max-w-[620px] text-[19px] leading-[1.5] text-[#D9D4C8]">
            Four parts that work together. Your page and your posters bring
            people to you, an offer gets them through the door, and a stamp card
            brings them back.
          </p>

          <ul className="flex list-none flex-wrap gap-2 p-0">
            {[
              { label: "1 Your page", href: "#your-page" },
              { label: "2 Offers", href: "#offers" },
              { label: "3 QR posters", href: "#qr-posters" },
              { label: "4 Stamp card", href: "#stamp-card" },
            ].map((pill) => (
              <li key={pill.href}>
                <Button variant="chipOnInk" size="sm" render={<Link href={pill.href} />} nativeButton={false}>
                  {pill.label}
                </Button>
              </li>
            ))}
          </ul>
        </div>

        {/* 4:5 beside the words, 4:3 under them on a phone
                    (mockup 167), which object-fit does without a
                    second file. It is in the first view, so it loads
                    with priority. */}
        <div className="min-w-0 flex-[1_1_280px]">
          <Image
            src="/images/home/02-cafe.jpg"
            alt="A cafe owner handing a coffee to a customer"
            width={640}
            height={800}
            priority
            sizes="(min-width: 640px) 420px, 100vw"
            className="block aspect-[4/3] w-full rounded-[28px] object-cover sm:aspect-[4/5]"
          />
        </div>
      </Section>

      <div id="your-page" className="scroll-mt-24">
        <Part
          tone="dark"
          number="01"
          eyebrow="For your followers"
          pill="Free"
          title="Your page"
          body={
            <>
              One address, <strong className="font-semibold">promotello.com/@yourplace</strong>,
              with everything people ask you for. Change it once and it changes everywhere.
            </>
          }
          youDo={[
            "Claim your handle and pick your colour.",
            "Paste the link into your Instagram bio.",
          ]}
          theyDo={[
            "Tap the link in your bio.",
            "See your offer, menu, hours and how to find you.",
          ]}
          art={<PhonePicture />}
        />
      </div>

      <div id="offers" className="scroll-mt-24">
        <Part
          tone="paper"
          number="02"
          eyebrow="The reason to come in"
          pill={offersPill}
          title="Offers"
          body="Something small is plenty: a free side, a second coffee, money off on a quiet day. You choose the days, the hours and how many."
          youDo={[
            "Drop an offer in a minute.",
            "Scan the code on their phone when they pay.",
          ]}
          theyDo={[
            "Tap Grab it. Nothing to download or print.",
            "Show it when they pay.",
          ]}
          art={<VoucherPicture />}
        />
      </div>

      <div id="qr-posters" className="scroll-mt-24">
        <Part
          tone="dark"
          number="03"
          eyebrow="For people walking past"
          pill="Free"
          title="QR posters"
          body="Print-ready posters for your window, your counter and your tables. The code never changes, so the poster outlives the offer."
          youDo={[
            "Pick a poster and print it on your own printer.",
            "Point it at a new offer whenever you like.",
          ]}
          theyDo={[
            "Scan it with their phone camera.",
            "Land on your offer, your stamp card or your page.",
          ]}
          art={<PosterPicture />}
        />
      </div>

      <div id="stamp-card" className="scroll-mt-24">
        <Part
          tone="paper"
          number="04"
          eyebrow="For your regulars"
          pill="On Pro"
          title="Stamp card"
          body="A stamp card that lives in their phone, not a coat pocket. You choose the reward and how many stamps it takes."
          youDo={[
            "Set the reward and the number of stamps.",
            "Scan their card when they pay. One tap gives a stamp.",
          ]}
          theyDo={[
            "Join in one tap from your page or a poster.",
            "Watch the stamps fill up and come back for the reward.",
          ]}
          art={<StampCardPicture />}
        />
      </div>

      {/* And you see the whole way through */}
      <Section className="mt-7 flex flex-wrap gap-4">
        <div className="flex min-w-0 flex-[1_1_340px] flex-col justify-center gap-3">
          <h2 className="font-heading text-[clamp(34px,5vw,56px)] font-extrabold leading-[0.96] tracking-[-1.6px]">
            And you see the whole way through.
          </h2>

          <p className="max-w-[440px] text-[18px] leading-[1.5] text-[#D9D4C8]">
            Every tap, scan and stamp is counted, so you know which part is
            bringing people in.
          </p>
        </div>

        <div className="flex min-w-0 flex-[1.2_1_436px] flex-col gap-1.5 rounded-[28px] bg-[#24221F] p-7">
          <span className="self-start rounded-full bg-brand-paper px-[9px] py-[3px] text-[11px] font-semibold uppercase tracking-[1px] text-brand-ink">
            An example week
          </span>

          <ul className="mt-2 list-none p-0">
            {week.map((row) => (
              <li
                key={row.label}
                className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 py-2"
              >
                <span className="flex-[0_0_150px] text-[16px] font-semibold">
                  {row.label}
                </span>

                <span className="flex min-w-0 flex-[1_1_200px] items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="h-[18px] rounded-r-[4px] bg-brand-accent"
                    style={{ width: row.width }}
                  />

                  <span className="font-heading text-[22px] font-extrabold">
                    {row.value}
                  </span>
                </span>
              </li>
            ))}
          </ul>

          <span className="text-[13px] text-[#A8A39A]">
            Your real numbers are on your dashboard.
          </span>
        </div>
      </Section>

      {/* What you don't need */}
      <Section className="mt-7 flex flex-col gap-5">
        <h2 className="font-heading text-[clamp(34px,5vw,56px)] font-extrabold leading-[0.96] tracking-[-1.6px]">
          What you don&apos;t need.
        </h2>

        <ul className="flex list-none flex-wrap gap-3 p-0">
          {without.map((one) => (
            <li
              key={one.title}
              className="flex min-w-0 flex-[1_1_250px] flex-col gap-1.5 rounded-[20px] border-2 border-[#3A3731] p-[18px]"
            >
              <span className="font-heading text-[20px] font-extrabold">
                {one.title}
              </span>

              <span className="text-[15px] leading-[1.45] text-[#D9D4C8]">
                {one.body}
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section>
        <h2 className="font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
          Everything in the box.
        </h2>

        <p className="mt-4 max-w-2xl text-lg leading-8 text-[#D9D4C8]">
          Start on Free with your page and{" "}
          {FREE_LIVE_OFFER_LIMIT === 1
            ? "one live offer"
            : `${FREE_LIVE_OFFER_LIMIT} live offers`}
          . Go Pro when you want regulars, not just visitors.
        </p>

        {/* Each plan label is from app/llms.txt/route.ts,
                        which is where the plans are described once.
                        The mockup marks only the stamp card. */}
        <ul className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              title: "Your page",
              body: "One address, promotello.com/@yourplace, with your offer, hours, menu, booking and socials. Put things in the order you want and see what gets tapped.",
            },
            {
              title: "Offers",
              body: "A freebie, money off or two for one. You choose the days, the hours, how many can be grabbed and when it ends.",
            },
            {
              // No plan label. It said "Scan counts on Pro", and they
              // are not: poster-list.tsx draws the count with no plan
              // check, and lib/plan-features.ts gives Free "One QR
              // poster, with its scans counted" (Phase 4).
              title: "QR posters",
              body: "Print-ready posters for the window, the counter and the tables. Every scan is counted, so you know which one earns its spot.",
            },
            {
              title: "Stamp card",
              body: "A card on their phone that never gets lost in a coat pocket. You pick the reward and how many stamps it takes.",
              plan: "Pro",
            },
            {
              title: "Followers",
              body: "Customers follow your place and hear when a new offer goes live. Your own list, not an algorithm's.",
              plan: "Pro",
            },
            {
              // No plan label either. It said "Pro"; the Features
              // table has always said Free, and nothing in the
              // invitation path is gated on a plan -- which is why the
              // QA business could add staff (Phase 4).
              title: "Team",
              body: "Add your staff so anyone on your team can scan a code. There's a one-page staff guide to print for the back room.",
            },
            {
              // The mockup said "a thank-you after a
              // visit, a prompt to leave a review, a
              // treat on their birthday". Two of
              // those are wrong: the welcome reward
              // goes out on a follow, not a visit,
              // and review prompts are a Pro feature
              // rather than an automation. These are
              // the four in lib/automations.ts.
              title: "Automations",
              body: "A reward sent for you at the right moment: when somebody follows you, on their birthday, or when they have not been in for a while.",
              plan: "Pro, more on Growth",
            },
            {
              title: "Bring a friend",
              body: "A customer who brings somebody new gets a reward, once that friend has been in and you have scanned them.",
              plan: "Pro",
            },
            {
              title: "Reports",
              body: "Who found you, who came in and who came back, in plain words. A daily summary by email if you want one, and a monthly report on Growth.",
            },
          ].map((feature) => (
            <li key={feature.title} className="rounded-[22px] bg-[#24221F] p-7">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="font-heading text-xl font-extrabold tracking-tight">
                  {feature.title}
                </h3>

                {feature.plan && (
                  <span className="rounded-full border border-brand-accent/40 px-2.5 py-0.5 text-xs font-semibold text-brand-accent">
                    {feature.plan}
                  </span>
                )}
              </div>

              <p className="mt-2.5 leading-7 text-[#D9D4C8]">{feature.body}</p>
            </li>
          ))}
        </ul>
      </Section>

      {/* The last word */}
      <Section className="mt-3 flex flex-wrap items-center justify-between gap-5 rounded-[28px] bg-brand-accent p-9 text-brand-ink">
        <h2 className="font-heading text-[clamp(34px,5vw,56px)] font-extrabold leading-[0.96] tracking-[-1.6px]">
          Your street is already walking past.
        </h2>

        <div className="flex flex-wrap gap-2.5">
          <Button variant="ink" className="box-border" render={<Link href="/business/register" />} nativeButton={false}>
            Claim your free page
          </Button>

          <Button variant="outline" className="box-border" render={<Link href="/pricing" />} nativeButton={false}>
            See pricing
          </Button>
        </div>
      </Section>
    </main>
  );
}
