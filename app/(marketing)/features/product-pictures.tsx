// The four product pictures on Features (mockup 168).
//
// Mockup 168's own markup, converted rather than retyped, for the
// reason app/(marketing)/home-product-pictures.tsx gives at its own
// top. This is the third of these files, and none of the three can
// borrow from the others: the home page's pictures are fixed at
// 210/170/230, How it works' at 220/190/240, and these are fluid --
// width 100% with container queries, so they fill whatever the panel
// gives them, capped at the mockup's own 310/380/270/360.
//
// Each one brings its own background, padding and radius, because in
// the mockup the wrapper round it is nothing but a width and a tilt.
// The page's Card is that wrapper now.
//
// They are copies of designs that live elsewhere in the product, so
// when a place's page, the offer, the Classic poster or the stamp
// card changes, all three of these files change with it.
//
// Decoration: aria-hidden, nothing focusable, out of the tab order.
// The wrapper carries the tilt; these carry what is inside it.

// Every picture on the features page sits at a slight angle; that is
// the house style there. The demo page shows this one straight, so
// the tilt is a choice the caller makes rather than something baked
// into the picture.
export function PagePicture({ upright = false }: { upright?: boolean }) {
  return (
    <div
      aria-hidden="true"
      style={{
        width: "100%",
        maxWidth: "310px",
        transform: upright ? undefined : "rotate(3deg)",
      }}
    >
      <div
        role="img"
        aria-label="A place’s page on a phone"
        style={{
          width: "100%",
          boxSizing: "border-box",
          background: "#F4F0E6",
          color: "#151412",
          borderRadius: "29.9px",
          padding: "16.1px",
          display: "flex",
          flexDirection: "column",
          gap: "11.5px",
          fontFamily: "Inter, system-ui, sans-serif",
        }}
      >
        <span style={{ display: "flex", alignItems: "center", gap: "9.2px" }}>
          <span
            aria-hidden="true"
            style={{
              flex: "none",
              width: "32.2px",
              height: "32.2px",
              borderRadius: "50%",
              background: "#151412",
              color: "#F4F0E6",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: "'Bricolage Grotesque', sans-serif",
              fontWeight: 800,
              fontSize: "calc(32.2px * 0.4)",
            }}
          >
            OS
          </span>
          <span style={{ display: "flex", flexDirection: "column" }}>
            <span
              style={{
                fontFamily: "'Bricolage Grotesque', sans-serif",
                fontWeight: 800,
                fontSize: "17.2px",
                letterSpacing: "-0.3px",
                lineHeight: 1,
              }}
            >
              Odd Sock Coffee
            </span>
            <span
              style={{ fontSize: "10.9px", fontWeight: 600, color: "#4F4A42" }}
            >
              Open till 5 · Gloucester Road
            </span>
          </span>
        </span>
        <span
          style={{
            borderTop: "1px solid #D3CDBF",
            paddingTop: "10.3px",
            fontSize: "13.8px",
            fontWeight: 600,
          }}
        >
          Closed this Sunday for a wedding
        </span>
        <span
          style={{
            background: "#C8F53C",
            borderRadius: "16.1px",
            padding: "13.8px",
            display: "flex",
            flexDirection: "column",
            gap: "8.0px",
          }}
        >
          <span
            style={{
              fontSize: "9.2px",
              fontWeight: 600,
              letterSpacing: "1px",
              textTransform: "uppercase",
            }}
          >
            On right now
          </span>
          <span
            style={{
              fontFamily: "'Bricolage Grotesque', sans-serif",
              fontWeight: 800,
              fontSize: "19.5px",
              lineHeight: 1,
              letterSpacing: "-0.4px",
            }}
          >
            Free flat white with any breakfast
          </span>
          <span
            style={{
              background: "#151412",
              color: "#F4F0E6",
              fontFamily: "'Bricolage Grotesque', sans-serif",
              fontWeight: 800,
              fontSize: "12.6px",
              padding: "8.0px",
              borderRadius: "999px",
              textAlign: "center",
            }}
          >
            Grab it
          </span>
        </span>
        <span
          style={{
            borderRadius: "16.1px",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <span
            style={{
              background: "#C8F53C",
              padding: "5.8px 13.8px",
              fontSize: "9.2px",
              fontWeight: 600,
              letterSpacing: "1px",
              textTransform: "uppercase",
            }}
          >
            Stamp card
          </span>
          <span
            style={{
              background: "#FFFFFF",
              padding: "11.5px 13.8px",
              display: "flex",
              flexDirection: "column",
              gap: "8.0px",
            }}
          >
            <span
              style={{
                fontFamily: "'Bricolage Grotesque', sans-serif",
                fontWeight: 800,
                fontSize: "14.9px",
                lineHeight: 1,
              }}
            >
              Your 10th coffee’s free
            </span>
            <span
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(10, minmax(0, 1fr))",
                gap: "3%",
              }}
            >
              <span
                style={{
                  aspectRatio: 1,
                  borderRadius: "50%",
                  boxSizing: "border-box",
                  border: "1.5px solid #CFC8B8",
                }}
              ></span>
              <span
                style={{
                  aspectRatio: 1,
                  borderRadius: "50%",
                  boxSizing: "border-box",
                  border: "1.5px solid #CFC8B8",
                }}
              ></span>
              <span
                style={{
                  aspectRatio: 1,
                  borderRadius: "50%",
                  boxSizing: "border-box",
                  border: "1.5px solid #CFC8B8",
                }}
              ></span>
              <span
                style={{
                  aspectRatio: 1,
                  borderRadius: "50%",
                  boxSizing: "border-box",
                  border: "1.5px solid #CFC8B8",
                }}
              ></span>
              <span
                style={{
                  aspectRatio: 1,
                  borderRadius: "50%",
                  boxSizing: "border-box",
                  border: "1.5px solid #CFC8B8",
                }}
              ></span>
              <span
                style={{
                  aspectRatio: 1,
                  borderRadius: "50%",
                  boxSizing: "border-box",
                  border: "1.5px solid #CFC8B8",
                }}
              ></span>
              <span
                style={{
                  aspectRatio: 1,
                  borderRadius: "50%",
                  boxSizing: "border-box",
                  border: "1.5px solid #CFC8B8",
                }}
              ></span>
              <span
                style={{
                  aspectRatio: 1,
                  borderRadius: "50%",
                  boxSizing: "border-box",
                  border: "1.5px solid #CFC8B8",
                }}
              ></span>
              <span
                style={{
                  aspectRatio: 1,
                  borderRadius: "50%",
                  boxSizing: "border-box",
                  border: "1.5px solid #CFC8B8",
                }}
              ></span>
              <span
                style={{
                  aspectRatio: 1,
                  borderRadius: "50%",
                  boxSizing: "border-box",
                  border: "1.5px solid #CFC8B8",
                }}
              ></span>
            </span>
          </span>
        </span>
        <span style={{ display: "flex", flexDirection: "column" }}>
          <span
            style={{
              borderTop: "1px solid #D3CDBF",
              padding: "10.3px 0",
              fontSize: "14.9px",
              fontWeight: 600,
              display: "flex",
              justifyContent: "space-between",
            }}
          >
            Menu
            <span style={{ color: "#4F4A42", fontWeight: 500 }}>41 taps</span>
          </span>
          <span
            style={{
              borderTop: "1px solid #D3CDBF",
              padding: "10.3px 0",
              fontSize: "14.9px",
              fontWeight: 600,
              display: "flex",
              justifyContent: "space-between",
            }}
          >
            Book a table
            <span style={{ color: "#4F4A42", fontWeight: 500 }}>17 taps</span>
          </span>
          <span
            style={{
              borderTop: "1px solid #D3CDBF",
              padding: "10.3px 0",
              fontSize: "14.9px",
              fontWeight: 600,
              display: "flex",
              justifyContent: "space-between",
            }}
          >
            Instagram
            <span style={{ color: "#4F4A42", fontWeight: 500 }}>12 taps</span>
          </span>
        </span>
      </div>
    </div>
  );
}

export function OfferPicture() {
  return (
    <div
      aria-hidden="true"
      style={{
        width: "100%",
        maxWidth: "380px",
        display: "flex",
        flexDirection: "column",
        gap: "14px",
      }}
    >
      <div style={{ transform: "rotate(-3deg)" }}>
        <div
          role="img"
          aria-label="An offer"
          style={{
            background: "#C8F53C",
            color: "#151412",
            borderRadius: "20px",
            padding: "20px 22px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
            maxWidth: "380px",
          }}
        >
          <span
            style={{
              fontSize: "11px",
              fontWeight: 600,
              letterSpacing: "1.2px",
              textTransform: "uppercase",
            }}
          >
            On right now · ends Sunday
          </span>
          <span
            style={{
              fontFamily: "'Bricolage Grotesque', sans-serif",
              fontWeight: 800,
              fontSize: "26px",
              lineHeight: 1,
              letterSpacing: "-0.6px",
            }}
          >
            Free flat white with any breakfast
          </span>
          <span
            style={{
              alignSelf: "stretch",
              textAlign: "center",
              background: "#151412",
              color: "#F4F0E6",
              fontFamily: "'Bricolage Grotesque', sans-serif",
              fontWeight: 800,
              fontSize: "15px",
              padding: "11px",
              borderRadius: "999px",
            }}
          >
            Grab it
          </span>
        </div>
      </div>
      <div style={{ transform: "rotate(2deg)" }}>
        <div
          role="img"
          aria-label="A claimed offer with a code to scan"
          style={{
            background: "#F4F0E6",
            color: "#151412",
            borderRadius: "18px",
            padding: "16px",
            display: "flex",
            alignItems: "center",
            gap: "16px",
            maxWidth: "380px",
          }}
        >
          <span
            style={{
              flex: "none",
              background: "#FFFFFF",
              borderRadius: "10px",
              padding: "7px",
              display: "flex",
            }}
          >
            <svg
              aria-hidden="true"
              width="76"
              height="76"
              viewBox="0 0 21 21"
              fill="#151412"
              shapeRendering="crispEdges"
            >
              <path d="M0 0h7v1h-7zM8 0h5v1h-5zM14 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM10 1h1v1h-1zM12 1h1v1h-1zM14 1h1v1h-1zM20 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM9 2h2v1h-2zM12 2h1v1h-1zM14 2h1v1h-1zM16 2h3v1h-3zM20 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM12 3h1v1h-1zM14 3h1v1h-1zM16 3h3v1h-3zM20 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM10 4h3v1h-3zM14 4h1v1h-1zM16 4h3v1h-3zM20 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM10 5h1v1h-1zM14 5h1v1h-1zM20 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM11 6h2v1h-2zM14 6h7v1h-7zM8 7h1v1h-1zM10 7h1v1h-1zM0 8h2v1h-2zM8 8h1v1h-1zM10 8h5v1h-5zM17 8h1v1h-1zM0 9h5v1h-5zM8 9h1v1h-1zM11 9h1v1h-1zM16 9h2v1h-2zM19 9h1v1h-1zM1 10h2v1h-2zM5 10h3v1h-3zM10 10h1v1h-1zM14 10h1v1h-1zM16 10h2v1h-2zM1 11h1v1h-1zM4 11h4v1h-4zM9 11h3v1h-3zM13 11h2v1h-2zM17 11h1v1h-1zM1 12h4v1h-4zM6 12h2v1h-2zM10 12h1v1h-1zM14 12h1v1h-1zM16 12h2v1h-2zM9 13h1v1h-1zM14 13h1v1h-1zM18 13h3v1h-3zM0 14h7v1h-7zM9 14h1v1h-1zM12 14h1v1h-1zM14 14h1v1h-1zM18 14h2v1h-2zM0 15h1v1h-1zM6 15h1v1h-1zM8 15h1v1h-1zM11 15h1v1h-1zM15 15h3v1h-3zM19 15h2v1h-2zM0 16h1v1h-1zM2 16h3v1h-3zM6 16h1v1h-1zM8 16h2v1h-2zM11 16h2v1h-2zM16 16h1v1h-1zM18 16h1v1h-1zM20 16h1v1h-1zM0 17h1v1h-1zM2 17h3v1h-3zM6 17h1v1h-1zM8 17h5v1h-5zM14 17h1v1h-1zM16 17h5v1h-5zM0 18h1v1h-1zM2 18h3v1h-3zM6 18h1v1h-1zM10 18h1v1h-1zM14 18h1v1h-1zM18 18h3v1h-3zM0 19h1v1h-1zM6 19h1v1h-1zM9 19h7v1h-7zM19 19h1v1h-1zM0 20h7v1h-7zM8 20h8v1h-8z"></path>
            </svg>
          </span>
          <span
            style={{ display: "flex", flexDirection: "column", gap: "4px" }}
          >
            <span
              style={{
                alignSelf: "flex-start",
                transform: "rotate(-3deg)",
                background: "#C8F53C",
                fontFamily: "'Bricolage Grotesque', sans-serif",
                fontWeight: 800,
                fontSize: "12px",
                letterSpacing: "1px",
                textTransform: "uppercase",
                padding: "3px 8px",
                borderRadius: "5px",
              }}
            >
              It&apos;s yours
            </span>
            <span
              style={{
                fontFamily: "'Bricolage Grotesque', sans-serif",
                fontWeight: 800,
                fontSize: "24px",
                letterSpacing: "2px",
              }}
            >
              FA01D95245
            </span>
            <span style={{ fontSize: "13px", color: "#2E2B26" }}>
              Staff scan it on their own phone
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

export function PosterPicture() {
  return (
    <div
      aria-hidden="true"
      style={{ width: "100%", maxWidth: "270px", transform: "rotate(-4deg)" }}
    >
      <div
        role="img"
        aria-label="Poster: Free flat white. Scan to grab it."
        style={{
          width: "100%",
          aspectRatio: "210 / 297",
          containerType: "inline-size",
          background: "#FFFFFF",
          color: "#151412",
          borderRadius: "4px",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          fontFamily: "Inter, system-ui, sans-serif",
        }}
      >
        <span
          style={{
            background: "#C8F53C",
            padding: "4.4cqw 5.6cqw",
            display: "flex",
            alignItems: "center",
            gap: "2.2cqw",
          }}
        >
          <span
            aria-hidden="true"
            style={{
              flex: "none",
              width: "7cqw",
              height: "7cqw",
              borderRadius: "50%",
              background: "#151412",
              color: "#C8F53C",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: "'Bricolage Grotesque', sans-serif",
              fontWeight: 800,
              fontSize: "calc(7cqw * 0.4)",
            }}
          >
            OS
          </span>
          <span
            style={{
              fontFamily: "'Bricolage Grotesque', sans-serif",
              fontWeight: 800,
              fontSize: "4.2cqw",
              letterSpacing: "-0.02em",
            }}
          >
            Odd Sock Coffee
          </span>
        </span>
        <span
          style={{
            flex: 1,
            padding: "5.6cqw",
            display: "flex",
            flexDirection: "column",
            gap: "2.6cqw",
          }}
        >
          <span
            style={{
              fontFamily: "'Bricolage Grotesque', sans-serif",
              fontWeight: 800,
              fontSize: "14.5cqw",
              lineHeight: 0.92,
              letterSpacing: "-0.04em",
            }}
          >
            Free flat white.
          </span>
          <span style={{ fontSize: "3.6cqw", fontWeight: 600 }}>
            With any breakfast.
          </span>
          <span
            style={{
              marginTop: "auto",
              display: "flex",
              alignItems: "center",
              gap: "3.6cqw",
            }}
          >
            <svg
              aria-hidden="true"
              style={{ flex: "none", width: "36cqw", height: "36cqw" }}
              viewBox="0 0 21 21"
              fill="#151412"
              shapeRendering="crispEdges"
            >
              <rect x="0" y="0" width="1.03" height="1.03" />
              <rect x="1" y="0" width="1.03" height="1.03" />
              <rect x="2" y="0" width="1.03" height="1.03" />
              <rect x="3" y="0" width="1.03" height="1.03" />
              <rect x="4" y="0" width="1.03" height="1.03" />
              <rect x="5" y="0" width="1.03" height="1.03" />
              <rect x="6" y="0" width="1.03" height="1.03" />
              <rect x="11" y="0" width="1.03" height="1.03" />
              <rect x="12" y="0" width="1.03" height="1.03" />
              <rect x="14" y="0" width="1.03" height="1.03" />
              <rect x="15" y="0" width="1.03" height="1.03" />
              <rect x="16" y="0" width="1.03" height="1.03" />
              <rect x="17" y="0" width="1.03" height="1.03" />
              <rect x="18" y="0" width="1.03" height="1.03" />
              <rect x="19" y="0" width="1.03" height="1.03" />
              <rect x="20" y="0" width="1.03" height="1.03" />
              <rect x="0" y="1" width="1.03" height="1.03" />
              <rect x="6" y="1" width="1.03" height="1.03" />
              <rect x="10" y="1" width="1.03" height="1.03" />
              <rect x="14" y="1" width="1.03" height="1.03" />
              <rect x="20" y="1" width="1.03" height="1.03" />
              <rect x="0" y="2" width="1.03" height="1.03" />
              <rect x="2" y="2" width="1.03" height="1.03" />
              <rect x="3" y="2" width="1.03" height="1.03" />
              <rect x="4" y="2" width="1.03" height="1.03" />
              <rect x="6" y="2" width="1.03" height="1.03" />
              <rect x="8" y="2" width="1.03" height="1.03" />
              <rect x="9" y="2" width="1.03" height="1.03" />
              <rect x="11" y="2" width="1.03" height="1.03" />
              <rect x="14" y="2" width="1.03" height="1.03" />
              <rect x="16" y="2" width="1.03" height="1.03" />
              <rect x="17" y="2" width="1.03" height="1.03" />
              <rect x="18" y="2" width="1.03" height="1.03" />
              <rect x="20" y="2" width="1.03" height="1.03" />
              <rect x="0" y="3" width="1.03" height="1.03" />
              <rect x="2" y="3" width="1.03" height="1.03" />
              <rect x="3" y="3" width="1.03" height="1.03" />
              <rect x="4" y="3" width="1.03" height="1.03" />
              <rect x="6" y="3" width="1.03" height="1.03" />
              <rect x="9" y="3" width="1.03" height="1.03" />
              <rect x="12" y="3" width="1.03" height="1.03" />
              <rect x="14" y="3" width="1.03" height="1.03" />
              <rect x="16" y="3" width="1.03" height="1.03" />
              <rect x="17" y="3" width="1.03" height="1.03" />
              <rect x="18" y="3" width="1.03" height="1.03" />
              <rect x="20" y="3" width="1.03" height="1.03" />
              <rect x="0" y="4" width="1.03" height="1.03" />
              <rect x="2" y="4" width="1.03" height="1.03" />
              <rect x="3" y="4" width="1.03" height="1.03" />
              <rect x="4" y="4" width="1.03" height="1.03" />
              <rect x="6" y="4" width="1.03" height="1.03" />
              <rect x="9" y="4" width="1.03" height="1.03" />
              <rect x="14" y="4" width="1.03" height="1.03" />
              <rect x="16" y="4" width="1.03" height="1.03" />
              <rect x="17" y="4" width="1.03" height="1.03" />
              <rect x="18" y="4" width="1.03" height="1.03" />
              <rect x="20" y="4" width="1.03" height="1.03" />
              <rect x="0" y="5" width="1.03" height="1.03" />
              <rect x="6" y="5" width="1.03" height="1.03" />
              <rect x="12" y="5" width="1.03" height="1.03" />
              <rect x="14" y="5" width="1.03" height="1.03" />
              <rect x="20" y="5" width="1.03" height="1.03" />
              <rect x="0" y="6" width="1.03" height="1.03" />
              <rect x="1" y="6" width="1.03" height="1.03" />
              <rect x="2" y="6" width="1.03" height="1.03" />
              <rect x="3" y="6" width="1.03" height="1.03" />
              <rect x="4" y="6" width="1.03" height="1.03" />
              <rect x="5" y="6" width="1.03" height="1.03" />
              <rect x="6" y="6" width="1.03" height="1.03" />
              <rect x="11" y="6" width="1.03" height="1.03" />
              <rect x="14" y="6" width="1.03" height="1.03" />
              <rect x="15" y="6" width="1.03" height="1.03" />
              <rect x="16" y="6" width="1.03" height="1.03" />
              <rect x="17" y="6" width="1.03" height="1.03" />
              <rect x="18" y="6" width="1.03" height="1.03" />
              <rect x="19" y="6" width="1.03" height="1.03" />
              <rect x="20" y="6" width="1.03" height="1.03" />
              <rect x="11" y="7" width="1.03" height="1.03" />
              <rect x="1" y="8" width="1.03" height="1.03" />
              <rect x="2" y="8" width="1.03" height="1.03" />
              <rect x="7" y="8" width="1.03" height="1.03" />
              <rect x="8" y="8" width="1.03" height="1.03" />
              <rect x="10" y="8" width="1.03" height="1.03" />
              <rect x="11" y="8" width="1.03" height="1.03" />
              <rect x="14" y="8" width="1.03" height="1.03" />
              <rect x="15" y="8" width="1.03" height="1.03" />
              <rect x="16" y="8" width="1.03" height="1.03" />
              <rect x="17" y="8" width="1.03" height="1.03" />
              <rect x="19" y="8" width="1.03" height="1.03" />
              <rect x="1" y="9" width="1.03" height="1.03" />
              <rect x="3" y="9" width="1.03" height="1.03" />
              <rect x="5" y="9" width="1.03" height="1.03" />
              <rect x="6" y="9" width="1.03" height="1.03" />
              <rect x="7" y="9" width="1.03" height="1.03" />
              <rect x="8" y="9" width="1.03" height="1.03" />
              <rect x="9" y="9" width="1.03" height="1.03" />
              <rect x="10" y="9" width="1.03" height="1.03" />
              <rect x="11" y="9" width="1.03" height="1.03" />
              <rect x="13" y="9" width="1.03" height="1.03" />
              <rect x="19" y="9" width="1.03" height="1.03" />
              <rect x="0" y="10" width="1.03" height="1.03" />
              <rect x="4" y="10" width="1.03" height="1.03" />
              <rect x="5" y="10" width="1.03" height="1.03" />
              <rect x="13" y="10" width="1.03" height="1.03" />
              <rect x="14" y="10" width="1.03" height="1.03" />
              <rect x="20" y="10" width="1.03" height="1.03" />
              <rect x="0" y="11" width="1.03" height="1.03" />
              <rect x="2" y="11" width="1.03" height="1.03" />
              <rect x="3" y="11" width="1.03" height="1.03" />
              <rect x="6" y="11" width="1.03" height="1.03" />
              <rect x="7" y="11" width="1.03" height="1.03" />
              <rect x="8" y="11" width="1.03" height="1.03" />
              <rect x="9" y="11" width="1.03" height="1.03" />
              <rect x="10" y="11" width="1.03" height="1.03" />
              <rect x="14" y="11" width="1.03" height="1.03" />
              <rect x="16" y="11" width="1.03" height="1.03" />
              <rect x="18" y="11" width="1.03" height="1.03" />
              <rect x="20" y="11" width="1.03" height="1.03" />
              <rect x="2" y="12" width="1.03" height="1.03" />
              <rect x="8" y="12" width="1.03" height="1.03" />
              <rect x="10" y="12" width="1.03" height="1.03" />
              <rect x="11" y="12" width="1.03" height="1.03" />
              <rect x="12" y="12" width="1.03" height="1.03" />
              <rect x="14" y="12" width="1.03" height="1.03" />
              <rect x="18" y="12" width="1.03" height="1.03" />
              <rect x="19" y="12" width="1.03" height="1.03" />
              <rect x="9" y="13" width="1.03" height="1.03" />
              <rect x="12" y="13" width="1.03" height="1.03" />
              <rect x="13" y="13" width="1.03" height="1.03" />
              <rect x="14" y="13" width="1.03" height="1.03" />
              <rect x="15" y="13" width="1.03" height="1.03" />
              <rect x="17" y="13" width="1.03" height="1.03" />
              <rect x="20" y="13" width="1.03" height="1.03" />
              <rect x="0" y="14" width="1.03" height="1.03" />
              <rect x="1" y="14" width="1.03" height="1.03" />
              <rect x="2" y="14" width="1.03" height="1.03" />
              <rect x="3" y="14" width="1.03" height="1.03" />
              <rect x="4" y="14" width="1.03" height="1.03" />
              <rect x="5" y="14" width="1.03" height="1.03" />
              <rect x="6" y="14" width="1.03" height="1.03" />
              <rect x="10" y="14" width="1.03" height="1.03" />
              <rect x="11" y="14" width="1.03" height="1.03" />
              <rect x="13" y="14" width="1.03" height="1.03" />
              <rect x="0" y="15" width="1.03" height="1.03" />
              <rect x="6" y="15" width="1.03" height="1.03" />
              <rect x="8" y="15" width="1.03" height="1.03" />
              <rect x="9" y="15" width="1.03" height="1.03" />
              <rect x="10" y="15" width="1.03" height="1.03" />
              <rect x="11" y="15" width="1.03" height="1.03" />
              <rect x="15" y="15" width="1.03" height="1.03" />
              <rect x="18" y="15" width="1.03" height="1.03" />
              <rect x="19" y="15" width="1.03" height="1.03" />
              <rect x="0" y="16" width="1.03" height="1.03" />
              <rect x="2" y="16" width="1.03" height="1.03" />
              <rect x="3" y="16" width="1.03" height="1.03" />
              <rect x="4" y="16" width="1.03" height="1.03" />
              <rect x="6" y="16" width="1.03" height="1.03" />
              <rect x="9" y="16" width="1.03" height="1.03" />
              <rect x="10" y="16" width="1.03" height="1.03" />
              <rect x="14" y="16" width="1.03" height="1.03" />
              <rect x="17" y="16" width="1.03" height="1.03" />
              <rect x="19" y="16" width="1.03" height="1.03" />
              <rect x="0" y="17" width="1.03" height="1.03" />
              <rect x="2" y="17" width="1.03" height="1.03" />
              <rect x="3" y="17" width="1.03" height="1.03" />
              <rect x="4" y="17" width="1.03" height="1.03" />
              <rect x="6" y="17" width="1.03" height="1.03" />
              <rect x="10" y="17" width="1.03" height="1.03" />
              <rect x="11" y="17" width="1.03" height="1.03" />
              <rect x="13" y="17" width="1.03" height="1.03" />
              <rect x="15" y="17" width="1.03" height="1.03" />
              <rect x="16" y="17" width="1.03" height="1.03" />
              <rect x="18" y="17" width="1.03" height="1.03" />
              <rect x="19" y="17" width="1.03" height="1.03" />
              <rect x="20" y="17" width="1.03" height="1.03" />
              <rect x="0" y="18" width="1.03" height="1.03" />
              <rect x="2" y="18" width="1.03" height="1.03" />
              <rect x="3" y="18" width="1.03" height="1.03" />
              <rect x="4" y="18" width="1.03" height="1.03" />
              <rect x="6" y="18" width="1.03" height="1.03" />
              <rect x="9" y="18" width="1.03" height="1.03" />
              <rect x="11" y="18" width="1.03" height="1.03" />
              <rect x="14" y="18" width="1.03" height="1.03" />
              <rect x="16" y="18" width="1.03" height="1.03" />
              <rect x="17" y="18" width="1.03" height="1.03" />
              <rect x="0" y="19" width="1.03" height="1.03" />
              <rect x="6" y="19" width="1.03" height="1.03" />
              <rect x="8" y="19" width="1.03" height="1.03" />
              <rect x="11" y="19" width="1.03" height="1.03" />
              <rect x="14" y="19" width="1.03" height="1.03" />
              <rect x="15" y="19" width="1.03" height="1.03" />
              <rect x="18" y="19" width="1.03" height="1.03" />
              <rect x="20" y="19" width="1.03" height="1.03" />
              <rect x="0" y="20" width="1.03" height="1.03" />
              <rect x="1" y="20" width="1.03" height="1.03" />
              <rect x="2" y="20" width="1.03" height="1.03" />
              <rect x="3" y="20" width="1.03" height="1.03" />
              <rect x="4" y="20" width="1.03" height="1.03" />
              <rect x="5" y="20" width="1.03" height="1.03" />
              <rect x="6" y="20" width="1.03" height="1.03" />
              <rect x="10" y="20" width="1.03" height="1.03" />
              <rect x="11" y="20" width="1.03" height="1.03" />
              <rect x="12" y="20" width="1.03" height="1.03" />
              <rect x="14" y="20" width="1.03" height="1.03" />
              <rect x="16" y="20" width="1.03" height="1.03" />
              <rect x="17" y="20" width="1.03" height="1.03" />
              <rect x="18" y="20" width="1.03" height="1.03" />
              <rect x="19" y="20" width="1.03" height="1.03" />
              <rect x="20" y="20" width="1.03" height="1.03" />
            </svg>
            <span
              style={{
                fontFamily: "'Bricolage Grotesque', sans-serif",
                fontWeight: 800,
                fontSize: "5.6cqw",
                lineHeight: 0.95,
                letterSpacing: "-0.03em",
              }}
            >
              Scan to grab it.
            </span>
          </span>
          <span
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              borderTop: "1px solid #15141233",
              paddingTop: "2.4cqw",
              marginTop: "1.5cqw",
            }}
          >
            <span style={{ fontSize: "2.6cqw", fontWeight: 600 }}>
              promotello.com/@oddsockcoffee
            </span>
            <span
              style={{
                fontFamily: "'Bricolage Grotesque', sans-serif",
                fontWeight: 800,
                fontSize: "3.2cqw",
              }}
            >
              promotello.
            </span>
          </span>
        </span>
      </div>
    </div>
  );
}

export function StampCardPicture() {
  return (
    <div
      aria-hidden="true"
      style={{ width: "100%", maxWidth: "360px", transform: "rotate(3deg)" }}
    >
      <div
        role="img"
        aria-label="Stamp card: Your 10th coffee’s free, 6 of 10 stamps"
        style={{
          width: "100%",
          boxSizing: "border-box",
          containerType: "inline-size",
          opacity: 1,
        }}
      >
        <div
          style={{
            borderRadius: "7.14cqw",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            color: "#151412",
            fontFamily: "Inter, system-ui, sans-serif",
            boxShadow: "0 10px 26px rgba(0,0,0,0.4)",
          }}
        >
          <div
            style={{
              background: "#C8F53C",
              padding: "3.93cqw 5.71cqw",
              display: "flex",
              alignItems: "center",
              gap: "3.21cqw",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                flex: "none",
                width: "9.29cqw",
                height: "9.29cqw",
                borderRadius: "50%",
                background: "#151412",
                color: "#C8F53C",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: "'Bricolage Grotesque', sans-serif",
                fontWeight: 800,
                fontSize: "calc(9.29cqw * 0.4)",
              }}
            >
              OS
            </span>
            <span
              style={{
                flex: 1,
                minWidth: 0,
                fontFamily: "'Bricolage Grotesque', sans-serif",
                fontWeight: 800,
                fontSize: "5.36cqw",
                letterSpacing: "-0.02em",
                lineHeight: 1.05,
              }}
            >
              Odd Sock Coffee
            </span>
            <span
              style={{
                fontSize: "3.39cqw",
                fontWeight: 600,
                letterSpacing: "0.1em",
                textTransform: "uppercase",
              }}
            >
              Stamp card
            </span>
          </div>
          <div
            style={{
              background: "#FBF8F1",
              padding: "5.00cqw 5.71cqw 5.71cqw",
              display: "flex",
              flexDirection: "column",
              gap: "3.57cqw",
            }}
          >
            <span
              style={{
                fontFamily: "'Bricolage Grotesque', sans-serif",
                fontWeight: 800,
                fontSize: "7.50cqw",
                lineHeight: 1,
                letterSpacing: "-0.025em",
              }}
            >
              Your 10th coffee’s free
            </span>
            <span
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
                gap: "4%",
              }}
            >
              <span
                style={{
                  aspectRatio: 1,
                  borderRadius: "50%",
                  boxSizing: "border-box",
                  background: "#C8F53C",
                }}
              ></span>
              <span
                style={{
                  aspectRatio: 1,
                  borderRadius: "50%",
                  boxSizing: "border-box",
                  background: "#C8F53C",
                }}
              ></span>
              <span
                style={{
                  aspectRatio: 1,
                  borderRadius: "50%",
                  boxSizing: "border-box",
                  background: "#C8F53C",
                }}
              ></span>
              <span
                style={{
                  aspectRatio: 1,
                  borderRadius: "50%",
                  boxSizing: "border-box",
                  background: "#C8F53C",
                }}
              ></span>
              <span
                style={{
                  aspectRatio: 1,
                  borderRadius: "50%",
                  boxSizing: "border-box",
                  background: "#C8F53C",
                }}
              ></span>
              <span
                style={{
                  aspectRatio: 1,
                  borderRadius: "50%",
                  boxSizing: "border-box",
                  background: "#C8F53C",
                }}
              ></span>
              <span
                style={{
                  aspectRatio: 1,
                  borderRadius: "50%",
                  boxSizing: "border-box",
                  border: "1.5px solid #CFC8B8",
                }}
              ></span>
              <span
                style={{
                  aspectRatio: 1,
                  borderRadius: "50%",
                  boxSizing: "border-box",
                  border: "1.5px solid #CFC8B8",
                }}
              ></span>
              <span
                style={{
                  aspectRatio: 1,
                  borderRadius: "50%",
                  boxSizing: "border-box",
                  border: "1.5px solid #CFC8B8",
                }}
              ></span>
              <span
                style={{
                  aspectRatio: 1,
                  borderRadius: "50%",
                  boxSizing: "border-box",
                  border: "1.5px solid #CFC8B8",
                }}
              ></span>
            </span>
            <span
              style={{ fontSize: "4.46cqw", fontWeight: 500, color: "#3B3833" }}
            >
              4 more and the next one’s on the house.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
