// The four product pictures on How it works (mockups 166 and 167,
// which draw them identically).
//
// Mockup 166's own markup, converted rather than retyped, for the
// reason app/(marketing)/home-product-pictures.tsx gives at its own
// top: these are copies of designs that live elsewhere in the
// product, the real components no longer match what the mockups draw,
// and matching the mockups is the call. A copy drifts -- the phone
// here had drifted badly, still drawing a notch bar and a white offer
// box -- so when a place's page, the voucher, the Classic poster or
// the stamp card changes, this file and the home page's have to
// change with it.
//
// None of these could be reused from the home page: same family of
// designs, but every size, tilt and panel differs (220/190/240 here
// against 210/170/230 there, alternating panels rather than one), and
// the voucher is not on the home page at all.
//
// Decoration: aria-hidden, nothing focusable, out of the tab order.

export function PhonePicture() {
  return (
    <div
      aria-hidden="true"
      style={{
        flex: "1 1 260px",
        minWidth: 0,
        minHeight: "320px",
        background: "#151412",
        borderRadius: "22px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        order: 1,
      }}
    >
      {/* Bigger, and pushed far enough down that the bottom of
          the phone runs off the panel: it reads as the page coming
          up out of the card rather than a picture sitting in one.
          The panel already clips, so the overflow is the effect. */}
      <div
        style={{
          marginTop: "40px",
          marginBottom: "-40px",
          lineHeight: "normal",
          transform: "scale(1.22)",
          transformOrigin: "top center",
        }}
      >
        <div
          role="img"
          aria-label="A place’s page on a phone"
          style={{
            width: "220px",
            boxSizing: "border-box",
            background: "#F4F0E6",
            color: "#151412",
            borderRadius: "22.0px",
            border: "5px solid #3A3731",
            padding: "11.8px",
            display: "flex",
            flexDirection: "column",
            gap: "8.5px",
            fontFamily: "Inter, system-ui, sans-serif",
            lineHeight: "normal",
          }}
        >
          <span style={{ display: "flex", alignItems: "center", gap: "6.8px" }}>
            <span
              aria-hidden="true"
              style={{
                flex: "none",
                width: "23.7px",
                height: "23.7px",
                borderRadius: "50%",
                background: "#151412",
                color: "#F4F0E6",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: "'Bricolage Grotesque', sans-serif",
                fontWeight: 800,
                fontSize: "calc(23.7px * 0.4)",
              }}
            >
              OS
            </span>
            <span style={{ display: "flex", flexDirection: "column" }}>
              <span
                style={{
                  fontFamily: "'Bricolage Grotesque', sans-serif",
                  fontWeight: 800,
                  fontSize: "12.7px",
                  letterSpacing: "-0.3px",
                  lineHeight: 1,
                }}
              >
                Odd Sock Coffee
              </span>
              <span
                style={{ fontSize: "8.0px", fontWeight: 600, color: "#4F4A42" }}
              >
                Open till 5 · Gloucester Road
              </span>
            </span>
          </span>
          <span
            style={{
              background: "#C8F53C",
              borderRadius: "11.8px",
              padding: "10.2px",
              display: "flex",
              flexDirection: "column",
              gap: "5.9px",
            }}
          >
            <span
              style={{
                fontSize: "6.8px",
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
                fontSize: "14.4px",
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
                fontSize: "9.3px",
                padding: "5.9px",
                borderRadius: "999px",
                textAlign: "center",
              }}
            >
              Grab it
            </span>
          </span>
          <span
            style={{
              borderRadius: "11.8px",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <span
              style={{
                background: "#C8F53C",
                padding: "4.2px 10.2px",
                fontSize: "6.8px",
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
                padding: "8.5px 10.2px",
                display: "flex",
                flexDirection: "column",
                gap: "5.9px",
              }}
            >
              <span
                style={{
                  fontFamily: "'Bricolage Grotesque', sans-serif",
                  fontWeight: 800,
                  fontSize: "11.0px",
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
                padding: "7.6px 0",
                fontSize: "11.0px",
                fontWeight: 600,
                display: "flex",
                justifyContent: "space-between",
              }}
            >
              Menu
              <span aria-hidden="true" style={{ color: "#4F4A42" }}>
                ›
              </span>
            </span>
            <span
              style={{
                borderTop: "1px solid #D3CDBF",
                padding: "7.6px 0",
                fontSize: "11.0px",
                fontWeight: 600,
                display: "flex",
                justifyContent: "space-between",
              }}
            >
              Hours
              <span aria-hidden="true" style={{ color: "#4F4A42" }}>
                ›
              </span>
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

export function VoucherPicture() {
  return (
    <div
      aria-hidden="true"
      style={{
        flex: "1 1 260px",
        minWidth: 0,
        minHeight: "320px",
        background: "#E8E2D3",
        borderRadius: "22px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        order: 0,
      }}
    >
      <div style={{ transform: "rotate(-4deg)", lineHeight: "normal" }}>
        <div
          style={{
            width: "210px",
            boxSizing: "border-box",
            background: "#151412",
            color: "#F4F0E6",
            borderRadius: "20px",
            padding: "16px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "10px",
            boxShadow: "0 10px 26px rgba(0,0,0,0.35)",
            fontFamily: "Inter, sans-serif",
          }}
        >
          <span
            style={{
              alignSelf: "flex-start",
              fontSize: "10px",
              fontWeight: 600,
              letterSpacing: "1px",
              textTransform: "uppercase",
              color: "#D9D4C8",
            }}
          >
            Odd Sock Coffee
          </span>
          <span
            style={{
              alignSelf: "flex-start",
              fontFamily: "'Bricolage Grotesque', sans-serif",
              fontWeight: 800,
              fontSize: "17px",
              lineHeight: 1.02,
            }}
          >
            Free flat white with any breakfast
          </span>
          <span
            style={{
              background: "#C8F53C",
              borderRadius: "12px",
              padding: "7px",
              display: "flex",
            }}
          >
            <span
              style={{
                background: "#FFFFFF",
                borderRadius: "6px",
                padding: "5px",
                display: "flex",
              }}
            >
              <svg
                aria-hidden="true"
                width="82"
                height="82"
                viewBox="0 0 21 21"
                fill="#151412"
                shapeRendering="crispEdges"
              >
                <path d="M0 0h7v1h-7zM8 0h5v1h-5zM14 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM10 1h1v1h-1zM12 1h1v1h-1zM14 1h1v1h-1zM20 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM9 2h2v1h-2zM12 2h1v1h-1zM14 2h1v1h-1zM16 2h3v1h-3zM20 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM12 3h1v1h-1zM14 3h1v1h-1zM16 3h3v1h-3zM20 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM10 4h3v1h-3zM14 4h1v1h-1zM16 4h3v1h-3zM20 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM10 5h1v1h-1zM14 5h1v1h-1zM20 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM11 6h2v1h-2zM14 6h7v1h-7zM8 7h1v1h-1zM10 7h1v1h-1zM0 8h2v1h-2zM8 8h1v1h-1zM10 8h5v1h-5zM17 8h1v1h-1zM0 9h5v1h-5zM8 9h1v1h-1zM11 9h1v1h-1zM16 9h2v1h-2zM19 9h1v1h-1zM1 10h2v1h-2zM5 10h3v1h-3zM10 10h1v1h-1zM14 10h1v1h-1zM16 10h2v1h-2zM1 11h1v1h-1zM4 11h4v1h-4zM9 11h3v1h-3zM13 11h2v1h-2zM17 11h1v1h-1zM1 12h4v1h-4zM6 12h2v1h-2zM10 12h1v1h-1zM14 12h1v1h-1zM16 12h2v1h-2zM9 13h1v1h-1zM14 13h1v1h-1zM18 13h3v1h-3zM0 14h7v1h-7zM9 14h1v1h-1zM12 14h1v1h-1zM14 14h1v1h-1zM18 14h2v1h-2zM0 15h1v1h-1zM6 15h1v1h-1zM8 15h1v1h-1zM11 15h1v1h-1zM15 15h3v1h-3zM19 15h2v1h-2zM0 16h1v1h-1zM2 16h3v1h-3zM6 16h1v1h-1zM8 16h2v1h-2zM11 16h2v1h-2zM16 16h1v1h-1zM18 16h1v1h-1zM20 16h1v1h-1zM0 17h1v1h-1zM2 17h3v1h-3zM6 17h1v1h-1zM8 17h5v1h-5zM14 17h1v1h-1zM16 17h5v1h-5zM0 18h1v1h-1zM2 18h3v1h-3zM6 18h1v1h-1zM10 18h1v1h-1zM14 18h1v1h-1zM18 18h3v1h-3zM0 19h1v1h-1zM6 19h1v1h-1zM9 19h7v1h-7zM19 19h1v1h-1zM0 20h7v1h-7zM8 20h8v1h-8z" />
              </svg>
            </span>
          </span>
          <span style={{ fontSize: "12px", fontWeight: 600 }}>
            Show this when you pay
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
      style={{
        flex: "1 1 260px",
        minWidth: 0,
        minHeight: "320px",
        background: "#151412",
        borderRadius: "22px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        order: 1,
      }}
    >
      <div
        style={{
          transform: "rotate(4deg)",
          marginTop: "30px",
          lineHeight: "normal",
        }}
      >
        <div
          role="img"
          aria-label="Poster: Free flat white. Scan to grab it."
          style={{
            width: "190px",
            aspectRatio: "210 / 297",
            containerType: "inline-size",
            background: "#FFFFFF",
            color: "#151412",
            borderRadius: "4px",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            fontFamily: "Inter, system-ui, sans-serif",
            lineHeight: "normal",
            boxShadow: "0 10px 26px rgba(0,0,0,0.4)",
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
    </div>
  );
}

export function StampCardPicture() {
  return (
    <div
      aria-hidden="true"
      style={{
        flex: "1 1 260px",
        minWidth: 0,
        minHeight: "320px",
        background: "#E8E2D3",
        borderRadius: "22px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        order: 0,
      }}
    >
      <div style={{ transform: "rotate(-4deg)", lineHeight: "normal" }}>
        <div
          role="img"
          aria-label="Stamp card: Your 10th coffee’s free, 6 of 10 stamps"
          style={{
            width: "240px",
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
              lineHeight: "normal",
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
                style={{
                  fontSize: "4.46cqw",
                  fontWeight: 500,
                  color: "#3B3833",
                }}
              >
                4 more and the next one’s on the house.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
