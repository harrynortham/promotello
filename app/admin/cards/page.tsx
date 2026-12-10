import type { Metadata } from "next";
import QRCode from "qrcode";

import { OfferCard } from "@/components/cards/offer-card";
import { StampCard } from "@/components/cards/stamp-card";
import { Button } from "@/components/ui/button";
import { BRAND_INK } from "@/lib/brand";
import { CARD_COLOUR_NAMES, CARD_PALETTE } from "@/lib/card-design";

// Every size, use and state of both cards, in all eight colours, laid
// out like docs/restyle/mockups/214-offer-and-stamp-card-the-one-design.html.
//
// A page for whoever is changing the cards, not for anybody else: it
// is inside the admin area, which signs you in and checks you are a
// platform admin, nothing links to it, and the admin layout already
// tells search engines to keep out. It is here rather than in a test
// because the thing being checked is what it looks like.

export const metadata: Metadata = {
    title: "The cards",
    robots: { index: false, follow: false },
};

const PLACE = { name: "Odd Sock Coffee", initials: "OS" };
const BARBER = { name: "Sharp Barbers", initials: "S" };

async function qr(code: string) {
    const svg = await QRCode.toString(`https://promotello.com/redeem/${code}`, {
        type: "svg",
        errorCorrectionLevel: "H",
        margin: 0,
        color: { dark: BRAND_INK, light: "#FFFFFF" },
    });

    return <span className="contents" dangerouslySetInnerHTML={{ __html: svg }} />;
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
    return (
        <section className="flex flex-col gap-[22px]">
            <div className="flex max-w-[820px] flex-col gap-1.5">
                <h2 className="font-heading text-[30px] font-extrabold tracking-[-0.8px]">{title}</h2>
                {note && <p className="text-[15px] leading-[1.5] text-[#4F4A42]">{note}</p>}
            </div>
            <div className="flex flex-wrap items-start gap-8">{children}</div>
        </section>
    );
}

function Slot({ label, width = 304, note, children }: { label: string; width?: number; note?: string; children: React.ReactNode }) {
    return (
        <div className="flex flex-none flex-col gap-3" style={{ width }}>
            <span className="text-[12px] font-semibold uppercase tracking-[1px] text-[#6B665D]">{label}</span>
            {children}
            {note && <p className="text-[14px] leading-[1.45] text-[#4F4A42]">{note}</p>}
        </div>
    );
}

export default async function TheCardsPage() {
    const voucher = await qr("P5WV6U");
    const card = await qr("4F8A2C91");

    return (
        <div className="flex flex-col gap-14 rounded-[24px] bg-brand-paper p-14 font-sans text-brand-ink">
            <div className="flex max-w-[900px] flex-col gap-2.5">
                <h1 className="font-heading text-[44px] font-extrabold leading-[0.96] tracking-[-1.4px]">
                    The offer and the stamp card: the one design
                </h1>
                <p className="text-[17px] leading-[1.5] text-[#4F4A42]">
                    Built from mockup 214. Every size, use and state of both cards, in all eight
                    colours. If something here is wrong, it is wrong everywhere.
                </p>
            </div>

            <Section title="Light and full" note="Light has no QR. Full adds the QR and code, then Terms and View page. Nothing else differs.">
                <Slot label="Offer · light" note="A picture or a row in a list. No QR.">
                    <OfferCard
                        colour="tangerine"
                        place={PLACE}
                        headline="Free flat white with any breakfast"
                        line="Pop in before 11, weekdays."
                        code="P5WV6U"
                    />
                </Slot>

                <Slot label="Offer · full" note="The one a customer opens to use. Mockups 200–205.">
                    <OfferCard
                        size="full"
                        use="list"
                        state="grabbed"
                        status="Ready to use"
                        colour="tangerine"
                        place={PLACE}
                        headline="Free flat white with any breakfast"
                        line="Pop in before 11, weekdays."
                        code="P5WV6U"
                        qr={voucher}
                        facts={[
                            { label: "When", value: "Weekdays" },
                            { label: "Ends", value: "Sunday" },
                        ]}
                        terms={<span className="underline underline-offset-[3px]">Terms</span>}
                        viewPage={<span className="underline underline-offset-[3px]">View page</span>}
                    />
                </Slot>

                <Slot label="Stamp card · light" note="A picture or a row in a list. No QR.">
                    <StampCard
                        colour="mint"
                        place={BARBER}
                        icon="scissors"
                        headline="Your 5th cut is half price"
                        line="2 more and it's yours."
                        stamps={3}
                        required={5}
                    />
                </Slot>

                <Slot label="Stamp card · full" note="The one a customer opens to use. Mockups 132–134.">
                    <StampCard
                        size="full"
                        use="list"
                        colour="mint"
                        place={BARBER}
                        icon="scissors"
                        headline="Your 5th cut is half price"
                        line="2 more and it's yours."
                        stamps={3}
                        required={5}
                        code="4F8A2C91"
                        qr={card}
                        terms={<span className="underline underline-offset-[3px]">Terms</span>}
                        viewPage={<span className="underline underline-offset-[3px]">View page</span>}
                    />
                </Slot>
            </Section>

            <Section
                title="The small row"
                note="A third size (light, full, small), for a place's own page only. Fixed px, not cqw: a row is as wide as its column and never scaled. 230 to 232."
            >
                <Slot width={492} label="An offer" note="Words, a tear stood on its end, and a stub holding the one button. The stub is the place's colour while there is something to press.">
                    <div className="flex flex-col gap-2.5">
                        <OfferCard
                            size="small"
                            use="place"
                            colour="lime"
                            place={PLACE}
                            status="Ends Sunday"
                            headline="Free flat white with any breakfast"
                            line="Weekdays before 11am. One each."
                            action={<Button variant="ink" size="sm" block>Grab it</Button>}
                        />
                        <OfferCard
                            size="small"
                            use="place"
                            state="grabbed"
                            colour="lime"
                            place={PLACE}
                            status="Ready to use"
                            headline="Free flat white with any breakfast"
                            line="Show it when you pay. Ends Sunday."
                            action={<Button variant="ink" size="sm" block>Open it</Button>}
                        />
                        <OfferCard
                            size="small"
                            use="place"
                            state="used"
                            colour="lime"
                            place={PLACE}
                            status="Used"
                            headline="Free flat white with any breakfast"
                            line="Used on 14 November."
                        />
                        {/* Nothing to press, so no button at all and a
                            cream stub (232). */}
                        <OfferCard
                            size="small"
                            use="place"
                            state="ended"
                            colour="lime"
                            place={PLACE}
                            status="All gone"
                            headline="Free cookie with any hot drink"
                            line="The last one went this morning."
                        />
                    </div>
                </Slot>

                <Slot width={492} label="A stamp card" note="No tear line. The stamps sit in the stub, above the button, five to a row.">
                    <div className="flex flex-col gap-2.5">
                        <StampCard
                            size="small"
                            use="place"
                            state="new"
                            colour="lime"
                            place={PLACE}
                            icon="coffee"
                            status="0 of 10 stamps"
                            headline="Your 10th coffee's free"
                            line="A stamp every visit. No app to download."
                            stamps={0}
                            required={10}
                            action={<Button variant="ink" size="sm" block>Start my card</Button>}
                        />
                        <StampCard
                            size="small"
                            use="place"
                            state="going"
                            colour="lime"
                            place={PLACE}
                            icon="coffee"
                            status="3 of 10 stamps"
                            headline="Your 10th coffee's free"
                            line="7 more and it's yours."
                            stamps={3}
                            required={10}
                            action={<Button variant="ink" size="sm" block>Open my card</Button>}
                        />
                        <StampCard
                            size="small"
                            use="place"
                            state="full"
                            colour="lime"
                            place={PLACE}
                            icon="coffee"
                            status="Reward ready"
                            headline="Your free coffee is ready"
                            line="Show it when you pay."
                            stamps={10}
                            required={10}
                            action={<Button variant="ink" size="sm" block>Open my card</Button>}
                        />
                    </div>
                </Slot>
            </Section>

            <Section title="Three uses of the light card" note="The card is the same. Only the band's words and the last row change.">
                <Slot width={358} label="1 · As a picture (/me, marketing)" note="Logo and name in the band. Nothing to press: the stub is words. May lean 2 degrees.">
                    <div className="flex flex-col gap-3.5">
                        <StampCard
                            colour="mint"
                            place={BARBER}
                            icon="scissors"
                            headline="One more and your next cut is half price"
                            line="4 of 5 stamps"
                            stamps={4}
                            required={5}
                        />
                        <OfferCard
                            colour="tangerine"
                            place={PLACE}
                            headline="Free flat white with any breakfast"
                            line="Pop in before 11, weekdays."
                            code="P5WV6U"
                        />
                    </div>
                </Slot>

                <Slot width={358} label="2 · On a place's own page (/@handle)" note="The page already says whose it is, so the band says what it is. One ink button. Never tilted.">
                    <div className="flex flex-col gap-3.5">
                        <OfferCard
                            use="place"
                            colour="lime"
                            place={PLACE}
                            status="Ends Sunday"
                            headline="Free flat white with any breakfast"
                            line="Weekdays before 11am. One each."
                            action={<Button variant="ink" size="md" block>Grab it</Button>}
                        />
                        <StampCard
                            use="place"
                            state="new"
                            colour="lime"
                            place={PLACE}
                            icon="coffee"
                            status="0 of 10"
                            headline="Your 10th coffee's free"
                            line="Collect a stamp every visit. No app to download."
                            stamps={0}
                            required={10}
                            action={<Button variant="ink" size="md" block>Start my card</Button>}
                        />
                    </div>
                </Slot>

                <Slot width={358} label="3 · In the customer's lists (/dashboard)" note="Logo and name again, because the list mixes places. The button opens the full card.">
                    <div className="flex flex-col gap-3.5">
                        <OfferCard
                            use="list"
                            state="grabbed"
                            colour="tangerine"
                            place={PLACE}
                            status="Ready to use"
                            headline="Free flat white with any breakfast"
                            line="Use it by Sunday."
                            action={<Button variant="ink" size="md" block>Show it when you pay</Button>}
                        />
                        <StampCard
                            use="list"
                            colour="mint"
                            place={BARBER}
                            icon="scissors"
                            status="4 of 5"
                            headline="One more and your next cut is half price"
                            line="Show your card when you pay."
                            stamps={4}
                            required={5}
                            action={<Button variant="ink" size="md" block>Open my card</Button>}
                        />
                    </div>
                </Slot>
            </Section>

            <Section title="An offer's states">
                {[
                    { label: "On now", state: "on" as const, status: "On now", line: "Pop in before 11, weekdays.", action: true },
                    { label: "Grabbed", state: "grabbed" as const, status: "Ready to use", line: "Use it by Sunday." },
                    { label: "Used", state: "used" as const, status: "Used", line: "Used on 14 November." },
                    { label: "Ended", state: "ended" as const, status: "Ended", line: "Ended on 30 November." },
                ].map((one) => (
                    <Slot key={one.label} label={one.label} width={250}>
                        <OfferCard
                            use="place"
                            state={one.state}
                            colour="lime"
                            place={PLACE}
                            status={one.status}
                            headline="Free flat white with any breakfast"
                            line={one.line}
                            code="P5WV6U"
                            action={one.action ? <Button variant="ink" size="md" block>Grab it</Button> : undefined}
                        />
                    </Slot>
                ))}
            </Section>

            <Section title="A stamp card's states">
                {[
                    { label: "New", state: "new" as const, status: "0 of 5", stamps: 0, headline: "Your 5th cut is half price", line: "Collect a stamp every visit.", action: "Start my card" },
                    { label: "On the go", state: "going" as const, status: "3 of 5", stamps: 3, headline: "Your 5th cut is half price", line: "2 more and it's yours." },
                    { label: "Full", state: "full" as const, status: "Reward ready", stamps: 5, headline: "Your next cut is half price", line: "Show this when you pay.", action: "Show it when you pay" },
                    { label: "Closed", state: "closed" as const, status: "Closed", stamps: 3, headline: "Your 5th cut is half price", line: "This card has closed." },
                ].map((one) => (
                    <Slot key={one.label} label={one.label} width={250}>
                        <StampCard
                            use="place"
                            state={one.state}
                            colour="mint"
                            place={BARBER}
                            icon="scissors"
                            status={one.status}
                            headline={one.headline}
                            line={one.line}
                            stamps={one.stamps}
                            required={5}
                            action={one.action ? <Button variant="ink" size="md" block>{one.action}</Button> : undefined}
                        />
                    </Slot>
                ))}
            </Section>

            <Section title="The eight colours" note="The band, the filled stamps and the status label's words take the place's colour. Nothing else on the card does.">
                {CARD_COLOUR_NAMES.map((name) => (
                    <Slot key={name} label={`${name} ${CARD_PALETTE[name]}`} width={250}>
                        <OfferCard
                            use="place"
                            colour={name}
                            place={PLACE}
                            status="On now"
                            headline="Two for one on flat whites"
                            line="Before 11."
                            code="P5WV6U"
                        />
                    </Slot>
                ))}
            </Section>
        </div>
    );
}
