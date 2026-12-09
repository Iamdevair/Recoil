"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Link2,
  Lock,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { HeroSettlementPrism } from "./HeroSettlementPrism";
import { MirrorCard } from "./MirrorCard";
import { TopNav } from "./TopNav";

export function LandingPage() {
  const [compareWithRecoil, setCompareWithRecoil] = useState(true);

  return (
    <div className="arc-daylight-bg relative min-h-screen overflow-hidden text-slate-900">
      {/* Animated Floating Daylight Aurora Orbs */}
      <div
        aria-hidden="true"
        className="animate-orb pointer-events-none fixed -left-24 top-12 h-96 w-96 rounded-full bg-sky-300/35 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="animate-orb-reverse pointer-events-none fixed -right-24 top-32 h-[420px] w-[420px] rounded-full bg-indigo-300/30 blur-3xl"
      />
      <div aria-hidden="true" className="arc-light-grid pointer-events-none fixed inset-0 z-0" />

      <TopNav />

      <main className="relative z-10 mx-auto w-full max-w-[1360px] px-5 pb-28 pt-14 sm:px-8 sm:pt-20">
        {/* HERO */}
        <section className="animate-pop mx-auto max-w-4xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-white/80 px-4 py-1.5 text-xs font-semibold text-blue-700 shadow-xs backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5" />
            Pay-per-use links powered by digital dollars
          </div>

          <h1 className="prism-text mt-6 font-display text-4xl font-bold leading-[1.06] tracking-tight sm:text-6xl lg:text-[68px]">
            Turn any link into instant pay-per-use income.
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-xl">
            Paste your link, choose a price per use, and share your new Recoil link.
            People and AI assistants pay a few cents every time they use it—no monthly
            subscriptions, no credit card barriers.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/create"
              className="btn-prism inline-flex items-center gap-2 rounded-2xl px-7 py-4 text-sm font-semibold sm:text-base"
            >
              Create a Paid Link
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/try"
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white/85 px-7 py-4 text-sm font-semibold text-slate-800 shadow-xs backdrop-blur-md transition hover:-translate-y-0.5 hover:border-blue-300 hover:bg-white sm:text-base"
            >
              Try &amp; Pay a Live Link
            </Link>
          </div>
        </section>

        {/* INTERACTIVE MOTION GRAPHIC HERO */}
        <section className="mt-14 sm:mt-16">
          <HeroSettlementPrism />
        </section>

        {/* 3 SIMPLE STEPS — ZERO JARGON */}
        <section className="mt-24">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              How it works in 3 simple steps
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Everything you need to start earning or paying per call—nothing you don’t.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            <MirrorCard tilt className="p-7">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-100 text-blue-600">
                <Link2 className="h-6 w-6" />
              </div>
              <h3 className="mt-5 font-display text-xl font-bold text-slate-900">
                1. Add your link
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                Paste the link to your data or service and set your price—like $0.01 per
                use. Recoil automatically checks that your link is properly protected.
              </p>
            </MirrorCard>

            <MirrorCard tilt className="p-7">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-100 text-cyan-700">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h3 className="mt-5 font-display text-xl font-bold text-slate-900">
                2. Share your Recoil link
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                We generate a brand-new protected link for you. Anyone—or any AI
                assistant—can use it immediately with a safe spending limit.
              </p>
            </MirrorCard>

            <MirrorCard tilt className="p-7">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <Coins className="h-6 w-6" />
              </div>
              <h3 className="mt-5 font-display text-xl font-bold text-slate-900">
                3. Get paid automatically
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                Every successful call pays you in under a second. If a call fails, the
                caller pays $0.00, and they can withdraw unused money anytime.
              </p>
            </MirrorCard>
          </div>
        </section>

        {/* INTERACTIVE BEFORE vs AFTER COMPARISON (VISUAL, ZERO CODE) */}
        <section className="mt-24">
          <MirrorCard className="p-7 sm:p-10">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
                  See the difference
                </h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  Compare calling a link directly vs. calling it through Recoil.
                </p>
              </div>

              <div className="inline-flex rounded-2xl border border-slate-200 bg-slate-100/80 p-1">
                <button
                  type="button"
                  onClick={() => setCompareWithRecoil(false)}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                    !compareWithRecoil
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Without Recoil
                </button>
                <button
                  type="button"
                  onClick={() => setCompareWithRecoil(true)}
                  className={`rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                    compareWithRecoil
                      ? "bg-blue-600 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  With Recoil
                </button>
              </div>
            </div>

            <div className="mt-8 grid items-center gap-6 md:grid-cols-2">
              <div
                className={`rounded-2xl border p-6 transition-all duration-300 ${
                  compareWithRecoil
                    ? "border-blue-200 bg-gradient-to-br from-blue-50/90 to-cyan-50/60"
                    : "border-rose-200 bg-rose-50/60"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {compareWithRecoil ? (
                    <CheckCircle2 className="h-6 w-6 text-blue-600" />
                  ) : (
                    <XCircle className="h-6 w-6 text-rose-500" />
                  )}
                  <span className="font-display text-lg font-bold text-slate-900">
                    {compareWithRecoil
                      ? "Protected, Paid & Instant"
                      : "Blocked or Unpaid Access"}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-700">
                  {compareWithRecoil
                    ? "Callers use your Recoil link with a small prepaid budget. Each successful request automatically pays $0.01 and delivers the live data in under a second."
                    : "Without Recoil, direct callers either hit a locked door with no easy way to pay $0.01, or access your link for free if it was left open."}
                </p>
              </div>

              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white/90 px-5 py-4">
                  <div className="flex items-center gap-3">
                    <Lock className="h-5 w-5 text-blue-600" />
                    <span className="text-sm font-semibold text-slate-800">
                      Safe spending limits
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-blue-600">
                    {compareWithRecoil ? "Included" : "Not available"}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white/90 px-5 py-4">
                  <div className="flex items-center gap-3">
                    <Coins className="h-5 w-5 text-emerald-600" />
                    <span className="text-sm font-semibold text-slate-800">
                      Pay-per-call ($0.01)
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-emerald-600">
                    {compareWithRecoil ? "Automatic" : "Requires monthly plan"}
                  </span>
                </div>
              </div>
            </div>
          </MirrorCard>
        </section>

        {/* SIMPLE FINAL CTA */}
        <section className="mt-20 text-center">
          <MirrorCard className="p-10 sm:p-14" glowColor="rgba(6, 182, 212, 0.16)">
            <h2 className="prism-text font-display text-3xl font-bold sm:text-5xl">
              Try the full flow in 30 seconds.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base text-slate-600">
              Add a link, get your protected Recoil link, test it with and without
              Recoil, and watch a live payment go through.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/create"
                className="btn-prism inline-flex items-center gap-2 rounded-2xl px-7 py-4 text-sm font-semibold sm:text-base"
              >
                Create a Paid Link
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/try"
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-7 py-4 text-sm font-semibold text-slate-800 transition hover:border-blue-300 sm:text-base"
              >
                Try &amp; Pay a Live Link
              </Link>
            </div>
          </MirrorCard>
        </section>
      </main>
    </div>
  );
}
