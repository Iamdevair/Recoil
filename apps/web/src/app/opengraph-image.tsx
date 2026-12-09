import { ImageResponse } from "next/og";

export const alt = "Recoil — Pay-Per-Call Digital Dollar Gateway for APIs & AI Agents";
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
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background:
            "linear-gradient(135deg, #F8FBFF 0%, #EAF3FF 48%, #E0F2FE 100%)",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        {/* Soft luminous prism aura */}
        <div
          style={{
            position: "absolute",
            top: "-120px",
            right: "-80px",
            width: "520px",
            height: "520px",
            borderRadius: "9999px",
            background:
              "radial-gradient(circle, rgba(37,99,235,0.22) 0%, rgba(6,182,212,0.12) 45%, rgba(255,255,255,0) 72%)",
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: "-140px",
            left: "-60px",
            width: "460px",
            height: "460px",
            borderRadius: "9999px",
            background:
              "radial-gradient(circle, rgba(79,70,229,0.18) 0%, rgba(6,182,212,0.08) 50%, rgba(255,255,255,0) 72%)",
            display: "flex",
          }}
        />

        {/* Top Brand Lockup */}
        <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
          <div
            style={{
              width: "76px",
              height: "76px",
              borderRadius: "20px",
              background:
                "linear-gradient(135deg, #2563EB 0%, #06B6D4 52%, #4F46E5 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 16px 36px rgba(37, 99, 235, 0.28)",
            }}
          >
            <svg width="46" height="46" viewBox="0 0 64 64" fill="none">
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
                fontSize: "44px",
                fontWeight: 800,
                color: "#0F172A",
                letterSpacing: "-0.03em",
              }}
            >
              Recoil
            </span>
            <span
              style={{
                fontSize: "18px",
                fontWeight: 600,
                color: "#2563EB",
                letterSpacing: "0.08em",
                textTransform: "uppercase",
              }}
            >
              recoil-pay.vercel.app
            </span>
          </div>
        </div>

        {/* Center Hero Copy */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "20px",
            maxWidth: "960px",
          }}
        >
          <div
            style={{
              fontSize: "58px",
              fontWeight: 800,
              color: "#0F172A",
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
            }}
          >
            Turn any API or AI tool into instant pay-per-call income.
          </div>
          <div
            style={{
              fontSize: "26px",
              color: "#475569",
              lineHeight: 1.4,
            }}
          >
            Lock your key once. Buyers & AI agents pay per successful call in
            USDC — zero monthly subscriptions, zero leaked secrets.
          </div>
        </div>

        {/* Bottom Feature Pills */}
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          {[
            "Sub-Second USDC Settlement",
            "Zero Key Exposure",
            "2xx-Only Billing",
            "Native MCP Ready",
          ].map((label) => (
            <div
              key={label}
              style={{
                display: "flex",
                alignItems: "center",
                padding: "12px 22px",
                borderRadius: "9999px",
                background: "rgba(255, 255, 255, 0.88)",
                border: "1.5px solid rgba(37, 99, 235, 0.18)",
                color: "#1E3A8A",
                fontSize: "19px",
                fontWeight: 700,
                boxShadow: "0 6px 18px rgba(15, 23, 42, 0.05)",
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size }
  );
}
