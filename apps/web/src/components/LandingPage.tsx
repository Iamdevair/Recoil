"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, CheckCircle2, XCircle } from "lucide-react";
import { HeroSettlementPrism } from "./HeroSettlementPrism";
import { SiteFooter } from "./SiteFooter";
import { TopNav } from "./TopNav";

const COMPARISON_ROWS = [
  {
    criterion: "Direct unpaid requests",
    without: "Open links leak data; locked links reject new callers",
    withRecoil: "Blocked at origin; paid calls unlock via secret header",
  },
  {
    criterion: "Micro-call pricing ($0.01)",
    without: "Blocked by $0.30 minimum card fees or $20/mo plans",
    withRecoil: "Settled in USDC down to $0.01 per 2xx response",
  },
  {
    criterion: "AI agent safety",
    without: "Leaked key or looping script drains the whole account",
    withRecoil: "Scoped sub-key enforces a hard USDC cap per tool",
  },
  {
    criterion: "Upstream 500 errors",
    without: "Caller still pays monthly subscription regardless",
    withRecoil: "Signed $0.00 receipt; caller balance stays untouched",
  },
  {
    criterion: "Creator payout timing",
    without: "Delayed 7 to 30 days by processors or marketplaces",
    withRecoil: "95% creator / 5% treasury split settles on Arc in 0.5s",
  },
];

export function LandingPage() {
  const [compareWithRecoil, setCompareWithRecoil] = useState(true);

  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <TopNav />

      <main className="flex-1">
        {/* HERO — Asymmetric Clearinghouse Split */}
        <section className="mx-auto grid w-full max-w-[1440px] items-start gap-10 px-4 py-14 sm:px-8 sm:py-20 lg:grid-cols-12 lg:gap-12">
          <div className="animate-settle lg:col-span-6">
            <h1 className="font-display text-4xl font-semibold leading-[1.06] tracking-[-0.025em] text-ink sm:text-5xl lg:text-[54px]">
              Charge per API call in{" "}
              <span className="recoil-mark">digital dollars</span>.
            </h1>

            <p className="mt-6 max-w-[54ch] text-lg leading-relaxed text-ink-muted">
              Paste your API link, set a price such as $0.01 per request, and
              share the protected Recoil URL. People and AI assistants pay per
              successful call with a fixed spending limit instead of monthly
              subscriptions.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/create" className="btn-primary text-base">
                Create a paid link
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </Link>
              <Link href="/try" className="btn-secondary text-base">
                Try a live link
              </Link>
            </div>

            <p className="mt-6 max-w-[52ch] text-sm leading-relaxed text-ink-muted">
              Settles on Arc Testnet in roughly 0.5 seconds. Creators keep{" "}
              <span className="font-mono font-semibold tabular-nums text-ink">
                95%
              </span>{" "}
              on withdrawal, failed calls cost{" "}
              <span className="font-mono font-semibold tabular-nums text-ink">
                $0.00
              </span>
              , and callers can refund unused funds at any time.
            </p>
          </div>

          <div className="lg:col-span-6">
            <HeroSettlementPrism />
          </div>
        </section>

        {/* WORKFLOW — Asymmetric Editorial Ledger */}
        <section className="border-y border-line bg-surface py-16 sm:py-24">
          <div className="mx-auto grid w-full max-w-[1440px] gap-10 px-4 sm:px-8 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-4">
              <h2 className="font-display text-3xl font-semibold leading-[1.12] tracking-[-0.02em] text-ink">
                How a request clears
              </h2>
              <p className="mt-4 max-w-[42ch] text-base leading-relaxed text-ink-muted">
                Every request passes through three verifiable checks before
                money moves between caller and creator.
              </p>
            </div>

            <div className="divide-y divide-line border-y border-line lg:col-span-8">
              <div className="grid gap-3 py-6 sm:grid-cols-12 sm:gap-6">
                <h3 className="text-lg font-semibold text-ink sm:col-span-4">
                  Verify the origin lock
                </h3>
                <p className="max-w-[60ch] text-base leading-relaxed text-ink-muted sm:col-span-8">
                  Recoil probes your URL without credentials first. If it
                  answers HTTP 200 publicly, publishing is blocked so callers
                  cannot bypass payment. A second check confirms real JSON API
                  output or hides your existing API key in headers or URLs.
                </p>
              </div>

              <div className="grid gap-3 py-6 sm:grid-cols-12 sm:gap-6">
                <h3 className="text-lg font-semibold text-ink sm:col-span-4">
                  Cap the caller’s budget
                </h3>
                <p className="max-w-[60ch] text-base leading-relaxed text-ink-muted sm:col-span-8">
                  Human callers or AI assistants lock a small USDC allowance—for
                  example $1.00—and receive a scoped sub-key tied to one
                  endpoint. Even if an agent loops, it cannot spend past the cap.
                </p>
              </div>

              <div className="grid gap-3 py-6 sm:grid-cols-12 sm:gap-6">
                <h3 className="text-lg font-semibold text-ink sm:col-span-4">
                  Settle only on HTTP 2xx
                </h3>
                <p className="max-w-[60ch] text-base leading-relaxed text-ink-muted sm:col-span-8">
                  Successful responses record a signed receipt and credit 95% to
                  the creator and 5% to the treasury. Upstream 4xx or 5xx
                  responses bill $0.00, and callers can withdraw unspent
                  balances immediately.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* COMPARISON LEDGER */}
        <section className="mx-auto w-full max-w-[1440px] px-4 py-16 sm:px-8 sm:py-24">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl font-semibold leading-[1.12] tracking-[-0.02em] text-ink">
                Calling directly versus through Recoil
              </h2>
              <p className="mt-2 max-w-[62ch] text-base text-ink-muted">
                Compare how an existing API behaves when called directly against
                routing requests through your Recoil link.
              </p>
            </div>

            <div
              role="group"
              aria-label="Comparison view"
              className="inline-flex rounded-[var(--radius-md)] border border-line-control bg-surface p-1"
            >
              <button
                type="button"
                aria-pressed={!compareWithRecoil}
                onClick={() => setCompareWithRecoil(false)}
                className={`min-h-[44px] rounded-[var(--radius-sm)] px-4 text-sm font-semibold transition-colors duration-150 ${
                  !compareWithRecoil
                    ? "bg-surface-subtle text-ink"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                Without Recoil
              </button>
              <button
                type="button"
                aria-pressed={compareWithRecoil}
                onClick={() => setCompareWithRecoil(true)}
                className={`min-h-[44px] rounded-[var(--radius-sm)] px-4 text-sm font-semibold transition-colors duration-150 ${
                  compareWithRecoil
                    ? "bg-accent text-white"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                With Recoil
              </button>
            </div>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-12">
            {/* Highlighted Selected Mode Summary */}
            <div
              className={`rounded-[var(--radius-lg)] border p-6 lg:col-span-4 ${
                compareWithRecoil
                  ? "border-success/30 bg-success-soft"
                  : "border-danger/30 bg-danger-soft"
              }`}
            >
              <div className="flex items-center gap-2.5">
                {compareWithRecoil ? (
                  <CheckCircle2
                    className="h-5 w-5 shrink-0 text-success"
                    strokeWidth={1.75}
                  />
                ) : (
                  <XCircle
                    className="h-5 w-5 shrink-0 text-danger"
                    strokeWidth={1.75}
                  />
                )}
                <h3
                  className={`text-lg font-semibold ${
                    compareWithRecoil ? "text-success" : "text-danger"
                  }`}
                >
                  {compareWithRecoil
                    ? "Protected and metered"
                    : "Blocked or unpaid"}
                </h3>
              </div>
              <p className="mt-3 text-base leading-relaxed text-ink">
                {compareWithRecoil
                  ? "Callers fund a bounded USDC cap and pay $0.01 per successful request over standard HTTP or MCP, while your origin key stays private."
                  : "Without a metered gate, direct callers either hit a locked 401 with no way to pay $0.01 or consume your public endpoint for free."}
              </p>
            </div>

            {/* Structured Comparison Table */}
            <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-line bg-surface lg:col-span-8">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-surface-subtle text-ink">
                    <th className="px-5 py-3.5 font-semibold">Requirement</th>
                    <th className="px-5 py-3.5 font-semibold">
                      {compareWithRecoil ? "With Recoil" : "Without Recoil"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.criterion}>
                      <th
                        scope="row"
                        className="px-5 py-3.5 font-semibold text-ink"
                      >
                        {row.criterion}
                      </th>
                      <td className="px-5 py-3.5 text-ink-muted">
                        {compareWithRecoil ? row.withRecoil : row.without}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* CLOSING ACTION BAND */}
        <section className="mx-auto w-full max-w-[1440px] px-4 pb-20 sm:px-8 sm:pb-24">
          <div className="flex flex-wrap items-center justify-between gap-6 rounded-[var(--radius-lg)] border border-line bg-surface p-8 sm:p-12">
            <div className="max-w-[56ch]">
              <h2 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                Test the clearing flow end to end
              </h2>
              <p className="mt-2 text-base leading-relaxed text-ink-muted">
                Publish a protected link, test it directly versus through Recoil,
                and settle a live request on Arc Testnet.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/create" className="btn-primary text-sm">
                Create a paid link
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </Link>
              <Link href="/try" className="btn-secondary text-sm">
                Open try and pay
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
