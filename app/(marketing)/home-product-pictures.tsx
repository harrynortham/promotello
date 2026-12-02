// The three product pictures in "Found online. Found on the street.
// Found again." (mockups 164 and 165, which draw them identically).
//
// This is the mockups' own markup, converted rather than retyped, so
// what ships is what was drawn.
//
// It is a copy of three designs that live elsewhere in the product --
// a place's page, the Classic poster and the stamp card -- and a copy
// can drift. It already had: the version before this one still drew
// four black stamps to a row and no header band, two rebuilds out of
// date. Rendering the real components instead was tried and does not
// match these mockups, because the components have moved: the page
// preview comes wrapped in a browser frame where the mockup draws a
// phone, the Classic poster now carries an EXCLUSIVE OFFER pill the
// mockup has no room for, and the real stamp card stands 321px tall
// against the 194 drawn here. When one of those three designs
// changes again, this file is the place that has to be changed with
// it.
//
// Decoration: aria-hidden, nothing focusable, out of the tab order.

export function YourPagePicture() {
  return (
    <div
      aria-hidden="true"
      style={{
        height: "250px",
        background: "#E8E2D3",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <div style={{ zoom: 0.74, marginTop: "150px" }}>
        <div
          role="img"
          aria-label="A place’s page on a phone"
          style={{
            width: "210px",
            boxSizing: "border-box",
            background: "#F4F0E6",
            color: "#151412",
            borderRadius: "21.0px",
            border: "5px solid #3A3731",
            padding: "11.3px",
            display: "flex",
            flexDirection: "column",
            gap: "8.1px",
            fontFamily: "Inter, system-ui, sans-serif",
            lineHeight: "normal",
          }}
        >
          <span style={{ display: "flex", alignItems: "center", gap: "6.5px" }}>
            <span
              aria-hidden="true"
              style={{
                flex: "none",
                width: "22.6px",
                height: "22.6px",
                borderRadius: "50%",
                background: "#151412",
                color: "#F4F0E6",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: "'Bricolage Grotesque', sans-serif",
                fontWeight: 800,
                fontSize: "calc(22.6px * 0.4)",
              }}
            >
              OS
            </span>
            <span style={{ display: "flex", flexDirection: "column" }}>
              <span
                style={{
                  fontFamily: "'Bricolage Grotesque', sans-serif",
                  fontWeight: 800,
                  fontSize: "12.1px",
                  letterSpacing: "-0.3px",
                  lineHeight: 1,
                }}
              >
                Odd Sock Coffee
              </span>
              <span
                style={{ fontSize: "7.7px", fontWeight: 600, color: "#4F4A42" }}
              >
                Open till 5 · Gloucester Road
              </span>
            </span>
          </span>
          <span
            style={{
              background: "#C8F53C",
              borderRadius: "11.3px",
              padding: "9.7px",
              display: "flex",
              flexDirection: "column",
              gap: "5.7px",
            }}
          >
            <span
              style={{
                fontSize: "6.5px",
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
                fontSize: "13.7px",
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
                fontSize: "8.9px",
                padding: "5.7px",
                borderRadius: "999px",
                textAlign: "center",
              }}
            >
              Grab it
            </span>
          </span>
          <span
            style={{
              borderRadius: "11.3px",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <span
              style={{
                background: "#C8F53C",
                padding: "4.0px 9.7px",
                fontSize: "6.5px",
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
                padding: "8.1px 9.7px",
                display: "flex",
                flexDirection: "column",
                gap: "5.7px",
              }}
            >
              <span
                style={{
                  fontFamily: "'Bricolage Grotesque', sans-serif",
                  fontWeight: 800,
                  fontSize: "10.5px",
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
                padding: "7.3px 0",
                fontSize: "10.5px",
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
                padding: "7.3px 0",
                fontSize: "10.5px",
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

export function YourPosterPicture() {
  return (
    <div
      aria-hidden="true"
      style={{
        height: "250px",
        background: "#E8E2D3",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <div
        style={{ zoom: 0.92, transform: "rotate(-4deg)", marginTop: "40px" }}
      >
        <div
          role="img"
          aria-label="Poster: Free flat white. Scan to grab it."
          style={{
            width: "170px",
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
                shape-rendering="crispEdges"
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

export function YourStampCardPicture() {
  return (
    <div
      aria-hidden="true"
      style={{
        height: "250px",
        background: "#E8E2D3",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <div style={{ transform: "rotate(-4deg)" }}>
        <div
          role="img"
          aria-label="Stamp card: Your 10th coffee’s free, 6 of 10 stamps"
          style={{
            width: "230px",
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
