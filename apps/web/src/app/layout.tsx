import type { Metadata } from "next";
import { WalletProvider } from "@/components/WalletProvider";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://recoil-pay.vercel.app"),
  title: "Recoil — Turn Any Link Into Instant Pay-Per-Use Income",
  description:
    "Paste your link, set a price per use, and get paid automatically in digital dollars every time someone or an AI assistant uses it.",
  openGraph: {
    title: "Recoil — Pay-Per-Call Digital Dollar Gateway for APIs & AI Agents",
    description:
      "Lock your API key once and get paid automatically in USDC for every successful call — no monthly subscriptions, no leaked keys.",
    url: "https://recoil-pay.vercel.app",
    siteName: "Recoil",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Recoil — Turn Any Link Into Instant Pay-Per-Use Income",
    description:
      "Pay-per-call USDC monetization and MCP tool gateway for APIs and AI agents.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="scroll-smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#F6F9FF] font-sans text-slate-900 antialiased selection:bg-blue-500/20 selection:text-blue-950">
        <WalletProvider>{children}</WalletProvider>
      </body>
    </html>
  );
}
