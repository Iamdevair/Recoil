import { ImageResponse } from "next/og";

export const alt =
  "Recoil — Pay-per-call USDC gateway for APIs and AI agents";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          padding: "48px",
          backgroundColor: "#F4F7FA",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "52px 56px",
            backgroundColor: "#FFFFFF",
            border: "2px solid #CBD6E2",
            borderRadius: "14px",
          }}
        >
          {/* Top Brand Lockup */}
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            <div
              style={{
                width: "64px",
                height: "64px",
                borderRadius: "12px",
                backgroundColor: "#0B5CAD",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg width="40" height="40" viewBox="0 0 64 64" fill="none">
                <path
                  d="M21 47V19.5C21 18.1193 22.1193 17 23.5 17H34.5C40.299 17 45 21.2533 45 26.5C45 31.7467 40.299 36 34.5 36H27.5L44 47"
                  stroke="#FFFFFF"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="34.2" cy="26.5" r="3.8" fill="#FFFFFF" />
              </svg>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span
                style={{
                  fontSize: "36px",
                  fontWeight: 700,
                  color: "#0C1929",
                  letterSpacing: "-0.02em",
                }}
              >
                Recoil
              </span>
              <span
                style={{
                  fontSize: "18px",
                  fontWeight: 600,
                  color: "#415368",
                }}
              >
                recoil-pay.vercel.app
              </span>
            </div>
          </div>

          {/* Center Headline & Single Plain Sentence */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "18px",
              maxWidth: "960px",
            }}
          >
            <div
              style={{
                fontSize: "54px",
                fontWeight: 700,
                color: "#0C1929",
                lineHeight: 1.08,
                letterSpacing: "-0.025em",
              }}
            >
              Pay-per-call USDC billing for APIs and AI agents.
            </div>
            <div
              style={{
                fontSize: "24px",
                color: "#415368",
                lineHeight: 1.4,
              }}
            >
              Lock an API key once, set a price per 2xx call, and settle digital
              dollars with bounded spending caps on Arc.
            </div>
          </div>

          {/* Bottom 4-Column Ledger Bar */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              borderTop: "1px solid #CBD6E2",
              paddingTop: "24px",
            }}
          >
            {[
              { label: "Finality", value: "0.5s settlement" },
              { label: "Payout split", value: "95% creator / 5% fee" },
              { label: "Error billing", value: "$0.00 on 5xx" },
              { label: "Interfaces", value: "HTTP x402 + MCP" },
            ].map((item, idx) => (
              <div
                key={item.label}
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                  paddingLeft: idx === 0 ? "0px" : "24px",
                  borderLeft: idx === 0 ? "none" : "1px solid #CBD6E2",
                }}
              >
                <span style={{ fontSize: "15px", color: "#415368" }}>
                  {item.label}
                </span>
                <span
                  style={{
                    fontSize: "20px",
                    fontWeight: 700,
                    color: "#0C1929",
                  }}
                >
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
