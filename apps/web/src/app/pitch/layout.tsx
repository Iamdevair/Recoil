import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pitch deck",
  description:
    "Nine-slide overview of Recoil’s pay-per-call USDC vault, Origin-Lock preflight, and Arc settlement.",
};

export default function PitchLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
