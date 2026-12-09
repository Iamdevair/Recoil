"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Droplets,
  ExternalLink,
  LogOut,
  Sparkles,
  Wallet,
} from "lucide-react";
import { formatUsdc } from "@recoil/shared";
import { CIRCLE_FAUCET_URL } from "@/lib/arc";
import { useWallet } from "./WalletProvider";

export function TopNav() {
  const pathname = usePathname();
  const { walletAddress, usdcBalance, connect, disconnect } = useWallet();
  const [faucetOpen, setFaucetOpen] = useState(false);
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [balanceDelta, setBalanceDelta] = useState<{
    text: string;
    positive: boolean;
  } | null>(null);
  const prevBalanceRef = useRef<bigint | null>(null);

  useEffect(() => {
    if (!walletAddress) {
      prevBalanceRef.current = null;
      return;
    }
    if (prevBalanceRef.current !== null && prevBalanceRef.current !== usdcBalance) {
      const diff = usdcBalance - prevBalanceRef.current;
      const positive = diff > 0n;
      const absDiff = positive ? diff : -diff;
      setBalanceDelta({
        text: `${positive ? "+" : "-"}$${formatUsdc(absDiff)}`,
        positive,
      });
      const t = setTimeout(() => setBalanceDelta(null), 4000);
      prevBalanceRef.current = usdcBalance;
      return () => clearTimeout(t);
    }
    prevBalanceRef.current = usdcBalance;
  }, [walletAddress, usdcBalance]);

  const navItems = [
    { href: "/", label: "Overview" },
    { href: "/create", label: "Create a Paid Link" },
    { href: "/try", label: "Try & Pay" },
    { href: "/docs", label: "Docs" },
    { href: "/roadmap", label: "Roadmap" },
    { href: "/pitch", label: "Pitch Deck" },
  ];

  function copyWallet() {
    if (!walletAddress) return;
    navigator.clipboard?.writeText(walletAddress);
    setCopiedAddr(true);
    setTimeout(() => setCopiedAddr(false), 1800);
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-blue-100/80 bg-white/80 backdrop-blur-2xl">
      <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-cyan-500 to-indigo-600 text-white shadow-md shadow-blue-500/25">
            <Sparkles className="h-4 w-4" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900">
            Recoil
          </span>
        </Link>

        {/* Center Navigation Pills */}
        <nav className="hidden items-center gap-1 rounded-2xl border border-slate-200/80 bg-slate-100/70 p-1 md:flex">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-xl px-4 py-1.5 text-sm font-medium transition-all ${
                  active
                    ? "bg-white text-blue-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Actions: Testnet Faucet + Persistent Wallet + Balance Delta */}
        <div className="relative flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFaucetOpen((v) => !v)}
            className="hidden items-center gap-1.5 rounded-xl border border-cyan-200 bg-cyan-50/80 px-3 py-2 text-xs font-semibold text-cyan-800 transition hover:bg-cyan-100 sm:inline-flex"
          >
            <Droplets className="h-3.5 w-3.5 text-cyan-600" />
            Get Testnet USDC
          </button>

          {walletAddress ? (
            <div className="relative flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/90 px-3.5 py-2 text-xs font-semibold text-blue-950">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span className="font-mono">
                {walletAddress.slice(0, 6)}...{walletAddress.slice(-4)}
              </span>
              <span className="text-blue-300">|</span>
              <span className="font-mono font-bold text-blue-800">
                ${formatUsdc(usdcBalance)}
              </span>
              <button
                type="button"
                onClick={disconnect}
                title="Disconnect wallet"
                className="ml-1 rounded-md p-0.5 text-slate-400 transition hover:bg-blue-100 hover:text-slate-700"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
              {balanceDelta && (
                <span
                  className={`animate-pop absolute -bottom-7 right-0 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold shadow-sm ${
                    balanceDelta.positive
                      ? "bg-emerald-500 text-white"
                      : "bg-rose-500 text-white"
                  }`}
                >
                  {balanceDelta.text}
                </span>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void connect().catch(() => {})}
              className="btn-prism inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold sm:text-sm"
            >
              <Wallet className="h-3.5 w-3.5" />
              Connect Wallet
            </button>
          )}

          {/* Clean Testnet Faucet Popover */}
          {faucetOpen && (
            <div className="animate-pop absolute right-0 top-12 z-50 w-72 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-slate-900">
                  Free Arc Testnet USDC
                </span>
                <button
                  type="button"
                  onClick={() => setFaucetOpen(false)}
                  className="text-xs text-slate-400 hover:text-slate-700"
                >
                  Close
                </button>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Claim free test digital dollars from Circle’s official faucet (select{" "}
                <strong className="text-slate-900">Arc Testnet</strong>) to test live
                deposits and payouts.
              </p>
              {walletAddress && (
                <button
                  type="button"
                  onClick={copyWallet}
                  className="mt-3 flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-700 hover:bg-slate-100"
                >
                  <span>
                    {walletAddress.slice(0, 10)}...{walletAddress.slice(-6)}
                  </span>
                  {copiedAddr ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-slate-400" />
                  )}
                </button>
              )}
              <a
                href={CIRCLE_FAUCET_URL}
                target="_blank"
                rel="noreferrer"
                className="btn-prism mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold"
              >
                Open Circle Faucet
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Nav Strip */}
      <div className="flex items-center justify-center gap-2 border-t border-slate-100 px-4 py-2 md:hidden">
        {navItems.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                active ? "bg-blue-600 text-white" : "text-slate-600"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
