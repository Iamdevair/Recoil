import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, IBM_Plex_Mono } from "next/font/google";
import { WalletProvider } from "@/components/WalletProvider";
import "./globals.css";

const atkinson = Atkinson_Hyperlegible_Next({
  subsets: ["latin"],
  weight: ["400", "600"],
  display: "swap",
  preload: true,
  variable: "--font-sans-family",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "600"],
  display: "swap",
  preload: false,
  variable: "--font-mono-family",
});

export const viewport: Viewport = {
  themeColor: "#F4F7FA",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://recoil-pay.vercel.app"),
  title: {
    default: "Recoil — Pay-per-call USDC gateway for APIs and AI agents",
    template: "%s — Recoil",
  },
  description:
    "Paste an API link, lock it against unpaid requests, and settle USDC on every 2xx response for people and AI assistants.",
  openGraph: {
    title: "Recoil — Pay-per-call USDC gateway for APIs and AI agents",
    description:
      "Lock your API key once and settle USDC per successful 2xx call on Arc Testnet with bounded spending limits.",
    url: "https://recoil-pay.vercel.app",
    siteName: "Recoil",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Recoil — Pay-per-call USDC gateway for APIs and AI agents",
    description:
      "Pay-per-call USDC monetization and MCP tool proxy for authenticated APIs.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${atkinson.variable} ${ibmPlexMono.variable}`}
    >
      <body className="min-h-screen bg-bg font-sans text-base text-ink antialiased">
        <WalletProvider>{children}</WalletProvider>
      </body>
    </html>
  );
}
