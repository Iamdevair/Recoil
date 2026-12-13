import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Developer docs",
  description:
    "Wrap existing API keys with zero code, add the 4-line route gate, or verify Recoil JWTs directly in 0ms.",
};

export default function DocsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
