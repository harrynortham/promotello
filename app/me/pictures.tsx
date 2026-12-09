// The two pictures on /me (mockups 196 to 199, which draw them
// identically): a stamp card part-way through, and an offer waiting to
// be shown.
//
// The mockups' own markup, converted rather than retyped, for the
// reason app/(marketing)/home-product-pictures.tsx gives at its own
// top: these are pictures of designs that live elsewhere in the
// product, and matching the mockup is the call. The real StampCard
// needs a program, a code and a QR behind it; this is a drawing of one,
// with nobody's card in it.
//
// Both are built the same way and sized in container query units, so
// one drawing fits whatever column it is given and the pair scale
// together: a coloured band with the logo, the place's name and what
// the thing is, then an off-white body. The offer adds a torn-off
// stub.
//
// The pair stop growing at 400px, which is the width the desktop
// mockup gives them. The mockups draw 390 and 1280 only, and between
// them the column has no cap of its own: at 1023px the cards were
// drawing 994px wide, with 75px type, and snapping back to 397 one
// pixel later. On a phone the cap never binds -- 358px of page is
// narrower than it.
//
// Each leans a couple of degrees, opposite ways, on a wrapper of its
// own rather than on the card -- the card is what the container query
// measures, and a rotated box measures wrong. The padding round the
// pair is what keeps the leaning corners off the edge of the screen
// (docs/restyle/DESIGN.md, Tilts).
//
// Decoration: aria-hidden, nothing focusable, out of the tab order.

const INTER = "Inter, system-ui, sans-serif";
const DISPLAY = "'Bricolage Grotesque', sans-serif";
const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";

// Mint for the stamp card, Tangerine for the offer: the colours the
// mockup gives them (lib/stamp-card-design.ts has the same hexes).
const MINT = "#7CE0D3";
const TANGERINE = "#FF9A3D";

// The page the notches are cut out of. They are half outside the card,
// and the card clips them, which is what makes them read as bites
// rather than circles.
const PAPER = "#F4F0E6";
const CARD = "#FBF8F1";

const card = {
    borderRadius: "7.14cqw",
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
    color: "#151412",
    fontFamily: INTER,
    lineHeight: "normal",
} as const;

const band = {
    padding: "3.93cqw 5.71cqw",
    display: "flex",
    alignItems: "center",
    gap: "3.21cqw",
} as const;

const logo = {
    flex: "none",
    width: "9.29cqw",
    height: "9.29cqw",
    borderRadius: "50%",
    background: "#151412",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontFamily: DISPLAY,
    fontWeight: 800,
    fontSize: "calc(9.29cqw * 0.4)",
} as const;

const placeName = {
    flex: 1,
    minWidth: 0,
    fontFamily: DISPLAY,
    fontWeight: 800,
    fontSize: "5.36cqw",
    letterSpacing: "-0.02em",
    lineHeight: 1.05,
} as const;

const kind = {
    fontSize: "3.39cqw",
    fontWeight: 600,
    letterSpacing: "0.1em",
    textTransform: "uppercase",
} as const;

const headline = {
    fontFamily: DISPLAY,
    fontWeight: 800,
    fontSize: "7.50cqw",
    lineHeight: 1,
    letterSpacing: "-0.025em",
} as const;

const small = { fontSize: "4.46cqw", fontWeight: 500, color: "#3B3833" } as const;

export function MePictures() {
    return (
        <div
            aria-hidden="true"
            className="box-border flex w-full max-w-[400px] flex-col mx-auto gap-[18px] px-[10px] py-[6px] min-[850px]:max-lg:max-w-[818px] min-[850px]:max-lg:flex-row lg:px-[6px] lg:py-[8px]"
        >
            <div className="min-w-0 min-[850px]:max-lg:flex-1" style={{ transform: "rotate(-2deg)" }}>
                <StampCard />
            </div>

            <div className="min-w-0 min-[850px]:max-lg:flex-1" style={{ transform: "rotate(2deg)" }}>
                <Offer />
            </div>
        </div>
    );
}

function StampCard() {
    return (
        <div
            role="img"
            aria-label="Stamp card: One more and your next cut is half price, 4 of 5 stamps"
            style={{ width: "100%", boxSizing: "border-box", containerType: "inline-size" }}
        >
            <div style={card}>
                <div style={{ ...band, background: MINT }}>
                    <span aria-hidden="true" style={{ ...logo, color: MINT }}>
                        S
                    </span>
                    <span style={placeName}>Sharp Barbers</span>
                    <span style={kind}>Stamp card</span>
                </div>

                <div
                    style={{
                        background: CARD,
                        padding: "5.00cqw 5.71cqw 5.71cqw",
                        display: "flex",
                        flexDirection: "column",
                        gap: "3.57cqw",
                    }}
                >
                    <span style={headline}>One more and your next cut is half price</span>

                    <span
                        style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
                            gap: "4%",
                        }}
                    >
                        {[0, 1, 2, 3, 4].map((stamp) => (
                            <span
                                key={stamp}
                                style={{
                                    aspectRatio: 1,
                                    borderRadius: "50%",
                                    boxSizing: "border-box",
                                    // Four stamped, one to go, which is what
                                    // "One more" above it is about.
                                    ...(stamp < 4
                                        ? { background: MINT }
                                        : { border: "1.5px solid #CFC8B8" }),
                                }}
                            />
                        ))}
                    </span>

                    <span style={small}>4 of 5 stamps</span>
                </div>
            </div>
        </div>
    );
}

function Offer() {
    return (
        <div
            role="img"
            aria-label="Offer: free flat white with any breakfast, from Odd Sock Coffee"
            style={{ width: "100%", boxSizing: "border-box", containerType: "inline-size" }}
        >
            <div style={card}>
                <div style={{ ...band, background: TANGERINE }}>
                    <span aria-hidden="true" style={{ ...logo, color: TANGERINE }}>
                        OS
                    </span>
                    <span style={placeName}>Odd Sock Coffee</span>
                    <span style={kind}>Offer</span>
                </div>

                <div
                    style={{
                        background: CARD,
                        padding: "5.00cqw 5.71cqw 2.86cqw",
                        display: "flex",
                        flexDirection: "column",
                        gap: "2.14cqw",
                    }}
                >
                    <span style={headline}>Free flat white with any breakfast</span>
                    <span style={small}>Pop in before 11, weekdays.</span>
                </div>

                {/* Where it would tear: a bite out of each side and a
                    dotted line between them. */}
                <div
                    aria-hidden="true"
                    style={{ position: "relative", background: CARD, height: "6.43cqw" }}
                >
                    {(["left", "right"] as const).map((side) => (
                        <span
                            key={side}
                            aria-hidden="true"
                            style={{
                                position: "absolute",
                                [side]: "-3.21cqw",
                                top: "50%",
                                width: "6.43cqw",
                                height: "6.43cqw",
                                marginTop: "-3.21cqw",
                                borderRadius: "50%",
                                background: PAPER,
                            }}
                        />
                    ))}

                    <span
                        style={{
                            position: "absolute",
                            left: "5.71cqw",
                            right: "5.71cqw",
                            top: "50%",
                            borderTop: "2px dotted #B9B2A3",
                        }}
                    />
                </div>

                {/* The stub. Not a button: this is a picture of an
                    offer, and there is nothing here to press. */}
                <div
                    style={{
                        background: CARD,
                        padding: "2.86cqw 5.71cqw 5.00cqw",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "3.57cqw",
                    }}
                >
                    <span style={{ fontSize: "4.46cqw", fontWeight: 600 }}>Show it when you pay</span>
                    <span
                        style={{
                            fontFamily: MONO,
                            fontSize: "4.46cqw",
                            fontWeight: 700,
                            letterSpacing: "0.08em",
                            color: "#3B3833",
                        }}
                    >
                        P5WV6U
                    </span>
                </div>
            </div>
        </div>
    );
}
