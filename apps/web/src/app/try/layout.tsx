import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Try and pay",
  description:
    "Fund a bounded USDC spending limit, call paid APIs or MCP tools, and refund unused funds.",
};

export default function TryLayout({ children }: { children: React.ReactNode }) {
  return children;
}
