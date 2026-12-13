import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Protocol roadmap",
  description:
    "Shipped Arc Testnet milestones and upcoming cross-chain funding and token-metered AI billing.",
};

export default function RoadmapLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
