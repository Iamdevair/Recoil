import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create a paid link",
  description:
    "Verify an API origin, hide private keys behind Origin-Lock, and publish a pay-per-call Recoil URL.",
};

export default function CreateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
