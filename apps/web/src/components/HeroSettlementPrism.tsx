"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Coins,
  Link2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { MirrorCard } from "./MirrorCard";

export function HeroSettlementPrism() {
  const [budget, setBudget] = useState(1.0);
  const [earned, setEarned] = useState(0);
  const [calls, setCalls] = useState(0);
  const [animState, setAnimState] = useState<"idle" | "paid" | "free" | "refund">("idle");
  const [statusLine, setStatusLine] = useState(
    "Click below to watch an instant $0.01 payment in action."
  );

  function handlePaidCall() {
    if (budget < 0.01) {
      setStatusLine("Budget limit reached — your wallet is protected. Click Refund to reset.");
      return;
    }
    setAnimState("paid");
    setTimeout(() => setAnimState("idle"), 1100);
    setBudget((b) => Math.max(0, Number((b - 0.01).toFixed(2))));
    setEarned((e) => Number((e + 0.01).toFixed(2)));
    setCalls((c) => c + 1);
    setStatusLine("Success! Data delivered and $0.01 paid in under 0.5 seconds.");
  }

  function handleFailedCall() {
    setAnimState("free");
    setTimeout(() => setAnimState("idle"), 1100);
    setStatusLine("The service had an error — caller paid $0.00 automatically.");
  }

  function handleRefund() {
    setAnimState("refund");
    setTimeout(() => setAnimState("idle"), 900);
    setBudget(1.0);
    setEarned(0);
    setCalls(0);
    setStatusLine("Unused budget returned instantly to the caller.");
  }

  const pctLeft = Math.round((budget / 1.0) * 100);

  return (
    <div className="relative mx-auto w-full max-w-5xl">
      <MirrorCard tilt className="p-6 sm:p-9" glowColor="rgba(37, 99, 235, 0.14)">
        {/* Header strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-halo absolute inline-flex h-full w-full rounded-full bg-blue-500" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-blue-600" />
            </span>
            <span className="font-display text-sm font-semibold text-slate-900">
              Interactive Preview
            </span>
          </div>
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
            Instant digital dollar payments
          </span>
        </div>

        {/* 3-Node Animated Motion Graphic Flow */}
        <div className="relative mt-8 grid items-center gap-5 md:grid-cols-3">
          {/* Animated SVG light beam connecting the 3 nodes */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-1/2 hidden h-12 w-full -translate-y-1/2 md:block"
            viewBox="0 0 900 48"
            preserveAspectRatio="none"
          >
            <line
              x1="140"
              y1="24"
              x2="760"
              y2="24"
              stroke="rgba(37, 99, 235, 0.14)"
              strokeWidth="2"
              strokeDasharray="6 6"
            />
            <line
              x1="140"
              y1="24"
              x2="760"
              y2="24"
              stroke={animState === "free" ? "#f59e0b" : "#2563eb"}
              strokeWidth="3.5"
              strokeLinecap="round"
              className="animate-beam"
            />
          </svg>

          {/* Traveling Coin Pill on Paid Call */}
          {animState === "paid" && (
            <div className="pointer-events-none absolute left-[18%] right-[18%] top-1/2 z-20 hidden -translate-y-1/2 md:block">
              <div className="animate-coin inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 px-3 py-1 text-xs font-bold text-white shadow-lg shadow-blue-500/40">
                <Coins className="h-3.5 w-3.5" />
                $0.01
              </div>
            </div>
          )}

          {/* Node 1: Caller / AI Assistant */}
          <div className="relative z-10 rounded-2xl border border-slate-200/90 bg-white/90 p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <User className="h-5 w-5" />
              </div>
              <span className="text-xs font-medium text-slate-500">Caller Budget</span>
            </div>
            <div className="mt-4 font-display text-3xl font-bold text-slate-900">
              ${budget.toFixed(2)}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {pctLeft}% of $1.00 limit remaining
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-400 transition-all duration-500"
                style={{ width: `${Math.max(4, pctLeft)}%` }}
              />
            </div>
          </div>

          {/* Node 2: Recoil Smart Link */}
          <div
            className={`relative z-10 rounded-2xl border p-5 transition-all duration-300 ${
              animState === "paid"
                ? "scale-[1.03] border-blue-400 bg-blue-50/90 shadow-lg shadow-blue-500/20"
                : animState === "free"
                ? "scale-[1.03] border-amber-400 bg-amber-50/90 shadow-lg shadow-amber-500/20"
                : "border-blue-200/90 bg-gradient-to-br from-white to-blue-50/60 shadow-sm"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white shadow-sm">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 shadow-xs">
                {animState === "free" ? "Free on Error" : "Recoil Link"}
              </span>
            </div>
            <div className="mt-4 font-display text-lg font-bold text-slate-900">
              Checks &amp; Protects
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Verifies payment, unlocks your link, and only charges when it works.
            </p>
          </div>

          {/* Node 3: Creator Earnings */}
          <div className="relative z-10 rounded-2xl border border-slate-200/90 bg-white/90 p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Link2 className="h-5 w-5" />
              </div>
              <span className="text-xs font-medium text-slate-500">Creator Earned</span>
            </div>
            <div className="mt-4 font-display text-3xl font-bold text-emerald-600">
              ${earned.toFixed(2)}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {calls} successful {calls === 1 ? "call" : "calls"} paid instantly
            </div>
          </div>
        </div>

        {/* Action Buttons + Plain-English Status */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200/80 pt-5">
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handlePaidCall}
              className="btn-prism inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-semibold"
            >
              <Sparkles className="h-4 w-4" />
              Test a Paid Call ($0.01)
            </button>
            <button
              type="button"
              onClick={handleFailedCall}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800"
            >
              Test Failed Call ($0.00)
            </button>
            <button
              type="button"
              onClick={handleRefund}
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <RotateCcw className="h-4 w-4" />
              Refund
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-600" />
            <span>{statusLine}</span>
          </div>
        </div>
      </MirrorCard>

      {/* Soft Daylight Mirror Reflection Underneath */}
      <div
        aria-hidden="true"
        className="mirror-reflection-light mx-auto mt-1.5 h-14 w-[94%] rounded-3xl border border-white bg-gradient-to-b from-blue-200/50 via-white/40 to-transparent"
      />
    </div>
  );
}
