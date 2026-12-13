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
  Menu,
  Wallet,
  X,
} from "lucide-react";
import { formatUsdc } from "@recoil/shared";
import { CIRCLE_FAUCET_URL } from "@/lib/arc";
import { RecoilLogo } from "./RecoilLogo";
import { useWallet } from "./WalletProvider";

const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/create", label: "Create link" },
  { href: "/try", label: "Try and pay" },
  { href: "/docs", label: "Docs" },
  { href: "/roadmap", label: "Roadmap" },
  { href: "/pitch", label: "Pitch deck" },
];

export function TopNav() {
  const pathname = usePathname();
  const { walletAddress, usdcBalance, connect, disconnect } = useWallet();
  const [faucetOpen, setFaucetOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [balanceDelta, setBalanceDelta] = useState<{
    text: string;
    positive: boolean;
  } | null>(null);
  const prevBalanceRef = useRef<bigint | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!walletAddress) {
      prevBalanceRef.current = null;
      return;
    }
    if (
      prevBalanceRef.current !== null &&
      prevBalanceRef.current !== usdcBalance
    ) {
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

  useEffect(() => {
    if (!faucetOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setFaucetOpen(false);
    }
    function onClickOutside(e: MouseEvent) {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setFaucetOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, [faucetOpen]);

  function copyWallet() {
    if (!walletAddress) return;
    navigator.clipboard?.writeText(walletAddress);
    setCopiedAddr(true);
    setTimeout(() => setCopiedAddr(false), 1800);
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-line bg-surface">
      <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-8">
        {/* Brand */}
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2.5 rounded-[var(--radius-sm)] pr-2"
        >
          <RecoilLogo className="h-8 w-8 shrink-0" />
          <span className="font-display text-lg font-semibold tracking-tight text-ink">
            Recoil
          </span>
        </Link>

        {/* Desktop Primary Navigation */}
        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-[44px] items-center rounded-[var(--radius-sm)] px-3.5 text-sm font-semibold transition-colors duration-150 ${
                  active
                    ? "bg-accent-soft text-accent-hover"
                    : "text-ink-muted hover:bg-surface-subtle hover:text-ink"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div ref={popoverRef} className="relative flex items-center gap-2">
          <button
            type="button"
            aria-expanded={faucetOpen}
            onClick={() => setFaucetOpen((v) => !v)}
            className="btn-secondary hidden text-sm sm:inline-flex"
          >
            <Droplets className="h-4 w-4 text-ink-muted" strokeWidth={1.75} />
            Testnet USDC
          </button>

          {walletAddress ? (
            <div className="relative flex min-h-[44px] items-center gap-2 rounded-[var(--radius-md)] border border-line-control bg-surface-subtle pl-3 pr-1 text-sm text-ink">
              <span
                aria-hidden="true"
                className="h-2 w-2 shrink-0 rounded-full bg-success"
              />
              <span className="hidden font-mono text-xs font-semibold sm:inline">
                {walletAddress.slice(0, 6)}...{walletAddress.slice(-4)}
              </span>
              <span
                aria-hidden="true"
                className="hidden h-4 w-px bg-line sm:inline-block"
              />
              <span className="font-mono text-sm font-semibold tabular-nums text-ink">
                ${formatUsdc(usdcBalance)}
              </span>
              <button
                type="button"
                onClick={disconnect}
                aria-label="Disconnect wallet"
                title="Disconnect wallet"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-sm)] text-ink-muted transition-colors duration-150 hover:bg-surface hover:text-ink"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.75} />
              </button>
              {balanceDelta && (
                <span
                  aria-live="polite"
                  className={`animate-settle absolute -bottom-8 right-0 rounded-[var(--radius-sm)] px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-white ${
                    balanceDelta.positive ? "bg-success" : "bg-danger"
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
              className="btn-primary text-sm"
            >
              <Wallet className="h-4 w-4" strokeWidth={1.75} />
              Connect wallet
            </button>
          )}

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="btn-secondary min-w-[44px] px-0 lg:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" strokeWidth={1.75} />
            ) : (
              <Menu className="h-5 w-5" strokeWidth={1.75} />
            )}
          </button>

          {/* Testnet Faucet Popover */}
          {faucetOpen && (
            <div
              role="dialog"
              aria-label="Free Arc Testnet USDC"
              className="animate-settle absolute right-0 top-14 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-[var(--radius-lg)] border border-line bg-surface p-5 shadow-md"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-ink">
                  Arc Testnet USDC
                </h2>
                <button
                  type="button"
                  onClick={() => setFaucetOpen(false)}
                  aria-label="Close faucet panel"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-sm)] text-ink-muted hover:bg-surface-subtle hover:text-ink"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                Claim free test USDC from Circle’s faucet (choose{" "}
                <strong className="font-semibold text-ink">Arc Testnet</strong>)
                to run on-chain deposits and payouts.
              </p>
              {walletAddress && (
                <button
                  type="button"
                  onClick={copyWallet}
                  className="mt-3 flex min-h-[44px] w-full items-center justify-between gap-2 rounded-[var(--radius-md)] border border-line-control bg-surface-subtle px-3 py-2 font-mono text-xs text-ink transition-colors duration-150 hover:bg-surface"
                >
                  <span className="truncate">
                    {walletAddress.slice(0, 12)}...{walletAddress.slice(-6)}
                  </span>
                  {copiedAddr ? (
                    <span className="inline-flex items-center gap-1 font-sans text-xs font-semibold text-success">
                      <Check className="h-4 w-4" strokeWidth={1.75} />
                      Copied
                    </span>
                  ) : (
                    <Copy
                      className="h-4 w-4 shrink-0 text-ink-muted"
                      strokeWidth={1.75}
                    />
                  )}
                </button>
              )}
              <a
                href={CIRCLE_FAUCET_URL}
                target="_blank"
                rel="noreferrer"
                className="btn-primary mt-3 w-full text-sm"
              >
                Open Circle Faucet
                <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile"
          className="border-t border-line bg-surface px-4 py-3 lg:hidden"
        >
          <div className="flex flex-wrap gap-2">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`inline-flex min-h-[44px] items-center rounded-[var(--radius-sm)] px-3.5 text-sm font-semibold ${
                    active
                      ? "bg-accent-soft text-accent-hover"
                      : "bg-surface-subtle text-ink"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setFaucetOpen(true);
              }}
              className="btn-secondary text-sm sm:hidden"
            >
              <Droplets className="h-4 w-4" strokeWidth={1.75} />
              Testnet USDC
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
