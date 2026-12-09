"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  Coins,
  Cpu,
  ExternalLink,
  Globe,
  Handshake,
  Layers,
  Lock,
  Maximize2,
  MessageSquare,
  Minimize2,
  Moon,
  Play,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingUp,
  XCircle,
  Zap,
} from "lucide-react";
import { VAULT_ADDRESS, getExplorerAddressUrl } from "@/lib/arc";

const TOTAL_SLIDES = 9;

const SPEAKER_NOTES: string[] = [
  "Hi everyone, I'm building Recoil. In one sentence: Recoil lets anyone turn an API, data feed, or private tool into a pay-per-use link paid in digital dollars—in under two minutes.",
  "Two real problems inspired this. First, builders in Nigeria and across emerging markets can't easily use Stripe, and card fees ($0.30+) make charging $0.01 impossible. Second, people and AI assistants shouldn't have to buy fifteen $20/month subscriptions—or borrow a friend's Claude login—just to make a few quick calls.",
  "Look at what exists today. Stripe is great for $20 subscriptions, not 1-cent micro-calls. API marketplaces trap you in monthly tiers and slow payouts. Raw crypto payment code gives you no spending limits and no easy refunds.",
  "Here is how Recoil solves it in 3 simple steps: You paste your link and set a price like $0.01. Callers set a safe spending limit like $1.00. Every successful call pays you in half a second—failed calls are free, and unused money refunds anytime.",
  "Let me paint 3 real scenarios. A fintech builder in Lagos monetizes live FX rates globally without Stripe. An AI assistant pays $0.01 per lookup inside a safe $1.00 budget. And next, someone needing 5 quick AI prompts pays $0.15 instead of $20/month.",
  "To be crystal clear on what Recoil is—and what it is NOT: We are a simple pay-per-call payment layer with built-in safety limits. We are NOT a walled garden—delete 4 lines of code and your link is public and free again anytime.",
  "This isn't a concept—it's live on the public internet right now. Built with Circle's Arc Studio, verified by 92 automated safety tests, and running live on Arc Testnet. Let me show you live...",
  "Our business model is simple and aligned with creators: an automatic 5% fee only when creators cash out (they keep 95%), plus a $15–$29/mo Pro tier for custom domains and teams. Next, we unlock cross-chain top-ups and pay-per-prompt AI billing.",
  "Our commitment is simple: ship real working software, remove every barrier for global builders and AI agents, and focus on real usage over hype. Thank you—I'd love your questions!",
];

export default function PitchDeckPage() {
  const [slide, setSlide] = useState(0);
  const [dir, setDir] = useState<"next" | "prev">("next");
  const [isDarkStage, setIsDarkStage] = useState(true);
  const [showNotes, setShowNotes] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const goNext = useCallback(() => {
    setDir("next");
    setSlide((s) => Math.min(TOTAL_SLIDES - 1, s + 1));
  }, []);

  const goPrev = useCallback(() => {
    setDir("prev");
    setSlide((s) => Math.max(0, s - 1));
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (typeof document === "undefined") return;
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      void document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        goPrev();
      } else if (e.key.toLowerCase() === "f") {
        toggleFullscreen();
      } else if (e.key.toLowerCase() === "n") {
        setShowNotes((v) => !v);
      } else if (e.key >= "1" && e.key <= "9") {
        const idx = Number(e.key) - 1;
        if (idx < TOTAL_SLIDES) {
          setDir(idx > slide ? "next" : "prev");
          setSlide(idx);
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goNext, goPrev, toggleFullscreen, slide]);

  const stageBg = isDarkStage
    ? "bg-[#040711] text-white"
    : "arc-daylight-bg text-slate-900";
  const cardClass = isDarkStage
    ? "border border-white/12 bg-white/[0.045] backdrop-blur-2xl shadow-[0_24px_80px_-24px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.16)]"
    : "mirror-glass";
  const mutedText = isDarkStage ? "text-slate-300" : "text-slate-600";
  const subtleBox = isDarkStage
    ? "border border-white/10 bg-white/[0.04]"
    : "border border-slate-200/80 bg-white/85";

  const animClass = dir === "next" ? "animate-slide-next" : "animate-slide-prev";

  return (
    <div
      className={`relative flex min-h-screen flex-col justify-between overflow-hidden transition-colors duration-500 ${stageBg}`}
    >
      {/* Ambient Cinematic Light Effects & Flickering Stage Beams */}
      <div
        aria-hidden="true"
        className={`animate-orb pointer-events-none fixed -left-24 -top-24 h-[520px] w-[520px] rounded-full blur-3xl ${
          isDarkStage ? "bg-blue-600/25" : "bg-sky-300/35"
        }`}
      />
      <div
        aria-hidden="true"
        className={`animate-orb-reverse pointer-events-none fixed -bottom-24 -right-24 h-[520px] w-[520px] rounded-full blur-3xl ${
          isDarkStage ? "bg-cyan-500/20" : "bg-indigo-300/30"
        }`}
      />
      <div
        aria-hidden="true"
        className={`animate-strobe pointer-events-none fixed left-1/2 top-0 h-[62vh] w-[72vw] -translate-x-1/2 rounded-full blur-[110px] ${
          isDarkStage
            ? "bg-gradient-to-b from-sky-500/20 via-indigo-500/10 to-transparent"
            : "bg-gradient-to-b from-blue-300/25 via-cyan-200/10 to-transparent"
        }`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 opacity-30"
        style={{
          backgroundImage: isDarkStage
            ? "linear-gradient(to right, rgba(148,163,184,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.08) 1px, transparent 1px)"
            : "radial-gradient(rgba(37,99,235,0.14) 1px, transparent 1px)",
          backgroundSize: isDarkStage ? "56px 56px" : "28px 28px",
        }}
      />

      {/* TOP STAGE BAR */}
      <header className="relative z-30 flex items-center justify-between px-6 py-4 sm:px-10">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              isDarkStage
                ? "border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
                : "border border-slate-200 bg-white/80 text-slate-700 hover:bg-white"
            }`}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Exit Deck
          </Link>
          <div className="flex items-center gap-2">
            <span className="animate-flicker inline-flex h-2.5 w-2.5 rounded-full bg-sky-400" />
            <span className="font-display text-sm font-bold tracking-tight">
              Recoil · Investor Pitch
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className={`hidden font-mono text-xs sm:inline ${mutedText}`}>
            Slide {slide + 1} / {TOTAL_SLIDES}
          </span>
          <button
            type="button"
            onClick={() => setShowNotes((v) => !v)}
            title="Toggle speaker script (N)"
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              showNotes
                ? "bg-sky-500 text-slate-950"
                : isDarkStage
                ? "border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10"
                : "border border-slate-200 bg-white/80 text-slate-700"
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Speaker Script</span>
          </button>
          <button
            type="button"
            onClick={() => setIsDarkStage((v) => !v)}
            title="Switch Stage Theme"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition ${
              isDarkStage
                ? "border border-white/15 bg-white/5 text-sky-300 hover:bg-white/10"
                : "border border-slate-200 bg-white/80 text-blue-700"
            }`}
          >
            {isDarkStage ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title="Fullscreen (F)"
            className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition ${
              isDarkStage
                ? "border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
                : "border border-slate-200 bg-white/80 text-slate-700"
            }`}
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
        </div>
      </header>

      {/* MAIN SLIDE CANVAS */}
      <main className="relative z-20 mx-auto flex w-full max-w-[1320px] flex-1 items-center px-6 py-4 sm:px-12">
        <div key={slide} className={`w-full ${animClass}`}>
          {/* ==================== SLIDE 1: COVER ==================== */}
          {slide === 0 && (
            <div className="relative mx-auto max-w-5xl text-center">
              <div className="relative mx-auto mb-8 flex h-24 w-24 items-center justify-center">
                <span className="animate-halo absolute inset-0 rounded-3xl border border-sky-400/50" />
                <span
                  className="animate-halo absolute -inset-3 rounded-3xl border border-blue-500/30"
                  style={{ animationDelay: "0.7s" }}
                />
                <div className="animate-flicker relative flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-blue-600 via-sky-400 to-indigo-600 text-white shadow-2xl shadow-sky-500/40">
                  <Sparkles className="h-9 w-9" />
                </div>
              </div>

              <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/35 bg-sky-500/10 px-4 py-1.5 text-xs font-semibold text-sky-300">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                Live on Circle’s Arc Network · Built With Arc Studio
              </div>

              <h1
                className={`mt-6 font-display text-5xl font-bold leading-[1.03] tracking-tight sm:text-7xl lg:text-[82px] ${
                  isDarkStage
                    ? "bg-gradient-to-r from-white via-sky-200 to-blue-400 bg-clip-text text-transparent"
                    : "prism-text"
                }`}
              >
                Recoil
              </h1>
              <p
                className={`mx-auto mt-5 max-w-3xl text-xl font-medium sm:text-2xl ${mutedText}`}
              >
                Turn any online service, data feed, or private API into{" "}
                <span className={isDarkStage ? "text-white" : "text-slate-900"}>
                  instant pay-per-use digital dollar income
                </span>
                —for people and AI assistants.
              </p>

              <div className="mx-auto mt-10 grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { k: "Payment Speed", v: "0.5 Seconds" },
                  { k: "Price Per Call", v: "From $0.01" },
                  { k: "Creator Keeps", v: "95% Instant" },
                  { k: "Setup Time", v: "Under 2 Mins" },
                ].map((m) => (
                  <div key={m.k} className={`rounded-2xl p-4 ${cardClass}`}>
                    <div className={`text-[11px] font-medium ${mutedText}`}>{m.k}</div>
                    <div className="mt-1 font-display text-lg font-bold text-sky-400">
                      {m.v}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================== SLIDE 2: THE PROBLEM ==================== */}
          {slide === 1 && (
            <div className="space-y-7">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-rose-400">
                  01 · The Problem
                </span>
                <h2 className="mt-2 font-display text-4xl font-bold tracking-tight sm:text-5xl">
                  Paying a few cents online is still broken.
                </h2>
              </div>

              <div className="grid gap-5 md:grid-cols-3">
                <div className={`rounded-3xl p-7 ${cardClass}`}>
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
                    <Globe className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-xl font-bold">
                    Global Builders Are Locked Out
                  </h3>
                  <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>
                    Developers in Nigeria and across emerging markets struggle to access
                    Stripe. Even where cards work, a <strong>$0.30 card fee</strong> makes
                    charging <strong>$0.01</strong> for a single data call impossible.
                  </p>
                </div>

                <div className={`rounded-3xl p-7 ${cardClass}`}>
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
                    <Bot className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-xl font-bold">
                    Subscription Overload
                  </h3>
                  <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>
                    People shouldn’t have to pay <strong>$20/month</strong> for 15
                    separate tools—or borrow a friend’s Claude login—just to make 5 quick
                    requests. And AI assistants can’t hold credit cards at all.
                  </p>
                </div>

                <div className={`rounded-3xl p-7 ${cardClass}`}>
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-400">
                    <Lock className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-xl font-bold">
                    No Safe Spending Limits
                  </h3>
                  <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>
                    If you give an AI assistant or third-party app open access to your
                    payment method, a single bug or infinite loop can drain your account
                    in minutes.
                  </p>
                </div>
              </div>

              {/* Animated Fee Comparison Bar */}
              <div className={`rounded-3xl p-6 ${cardClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                  <span>What it costs to process a $0.01 call</span>
                  <span className="text-sky-400">Over 700× cheaper with Recoil</span>
                </div>
                <div className="mt-4 space-y-3">
                  <div>
                    <div className="mb-1 flex justify-between text-xs text-rose-300">
                      <span>Credit Cards &amp; Stripe</span>
                      <span>$0.30 fee (30× more than the call itself!)</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div className="h-full w-full rounded-full bg-gradient-to-r from-rose-500 to-orange-400" />
                    </div>
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-xs text-emerald-300">
                      <span>Recoil (Digital Dollars on Arc)</span>
                      <span>Less than $0.001 · Settles in 0.5 seconds</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div className="h-full w-[4%] animate-pulse rounded-full bg-gradient-to-r from-emerald-400 to-sky-400" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== SLIDE 3: EXISTING SOLUTIONS ==================== */}
          {slide === 2 && (
            <div className="space-y-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-amber-400">
                  02 · Existing Solutions
                </span>
                <h2 className="mt-2 font-display text-4xl font-bold tracking-tight sm:text-5xl">
                  Why current options don’t solve this.
                </h2>
              </div>

              <div className="grid gap-5 md:grid-cols-3">
                {[
                  {
                    name: "Stripe & Card Billing",
                    good: "Great for $20/month SaaS subscriptions in the US & Europe.",
                    bad: "Unavailable in many countries, $0.30 minimum fee kills micro-calls, and AI assistants cannot use credit cards.",
                  },
                  {
                    name: "Traditional API Marketplaces",
                    good: "Offer a catalog of APIs under one account.",
                    bad: "Lock creators into monthly plans, take 20%+ cuts, delay payouts for weeks, and weren't designed for AI agents.",
                  },
                  {
                    name: "Raw Crypto Payment Tools",
                    good: "Allow direct wallet-to-wallet payments.",
                    bad: "Too technical for normal builders—no built-in spending caps, no automatic check for open links, and no free-on-error protection.",
                  },
                ].map((alt) => (
                  <div key={alt.name} className={`rounded-3xl p-7 ${cardClass}`}>
                    <h3 className="font-display text-xl font-bold">{alt.name}</h3>
                    <div className="mt-4 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 p-3.5 text-xs">
                      <span className="font-bold text-emerald-400">Works for: </span>
                      <span className={mutedText}>{alt.good}</span>
                    </div>
                    <div className="mt-3 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-3.5 text-xs">
                      <span className="font-bold text-rose-400">Where it breaks: </span>
                      <span className={mutedText}>{alt.bad}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================== SLIDE 4: OUR SOLUTION ==================== */}
          {slide === 3 && (
            <div className="space-y-7">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-sky-400">
                  03 · Our Solution
                </span>
                <h2 className="mt-2 font-display text-4xl font-bold tracking-tight sm:text-5xl">
                  How Recoil works in 3 simple steps.
                </h2>
              </div>

              {/* Animated Optical Pipeline */}
              <div className={`relative rounded-3xl p-8 ${cardClass}`}>
                <div className="relative grid items-center gap-6 md:grid-cols-3">
                  <svg
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-1/2 hidden h-10 w-full -translate-y-1/2 md:block"
                    viewBox="0 0 900 40"
                    preserveAspectRatio="none"
                  >
                    <line
                      x1="120"
                      y1="20"
                      x2="780"
                      y2="20"
                      stroke="rgba(56,189,248,0.22)"
                      strokeWidth="2"
                      strokeDasharray="6 6"
                    />
                    <line
                      x1="120"
                      y1="20"
                      x2="780"
                      y2="20"
                      stroke="#38bdf8"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      className="animate-beam"
                    />
                  </svg>

                  {[
                    {
                      step: "Step 1",
                      title: "Creator Adds Their Link",
                      desc: "Paste your API link and set a price (like $0.01). Recoil automatically checks that it's protected and gives you a brand-new paid link.",
                    },
                    {
                      step: "Step 2",
                      title: "Caller Sets a Safe Budget",
                      desc: "A user or AI assistant locks a small spending limit (like $1.00 in digital dollars). Even if a bot loops, it can never spend more than that limit.",
                    },
                    {
                      step: "Step 3",
                      title: "Instant Pay & Zero Risk",
                      desc: "Every successful call pays the creator in half a second. If a call fails, the caller pays $0.00—and unused money refunds anytime.",
                    },
                  ].map((node) => (
                    <div
                      key={node.step}
                      className={`relative z-10 rounded-2xl p-6 ${
                        isDarkStage
                          ? "border border-white/15 bg-[#080F20]/95"
                          : "border border-blue-100 bg-white/95 shadow-sm"
                      }`}
                    >
                      <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                        {node.step}
                      </span>
                      <div className="mt-2 font-display text-xl font-bold">{node.title}</div>
                      <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>{node.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== SLIDE 5: REAL-WORLD USE CASES ==================== */}
          {slide === 4 && (
            <div className="space-y-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                  04 · Real-World Scenarios
                </span>
                <h2 className="mt-2 font-display text-4xl font-bold tracking-tight sm:text-5xl">
                  Who benefits from Recoil right away?
                </h2>
              </div>

              <div className="grid gap-5 md:grid-cols-3">
                {[
                  {
                    icon: Globe,
                    who: "Scenario 1 · Local Data Creator",
                    title: "The Lagos Fintech Builder",
                    story:
                      "Chidi builds a live Nigerian exchange-rate & bank-lookup feed. He can’t use Stripe—so he pastes his link on Recoil in 2 minutes. Global apps now pay him $0.01 per request straight in digital dollars.",
                    accent: "text-emerald-400 bg-emerald-500/15",
                  },
                  {
                    icon: Bot,
                    who: "Scenario 2 · Autonomous AI Assistant",
                    title: "The Research & Trading Bot",
                    story:
                      "An AI assistant needs live weather, FX, and blockchain data to complete a task. Its owner gives it a $1.00 Recoil budget. The bot makes 12 calls for $0.12 and instantly refunds the remaining $0.88.",
                    accent: "text-sky-400 bg-sky-500/15",
                  },
                  {
                    icon: Cpu,
                    who: "Scenario 3 · Pay-Per-Prompt AI (Next)",
                    title: "No More Borrowing Logins",
                    story:
                      "A student needs 6 quick prompts from a premium AI model to finish a project. Instead of paying $20/month or borrowing a friend’s account, they deposit $1.00, spend $0.18, and take back $0.82.",
                    accent: "text-violet-400 bg-violet-500/15",
                  },
                ].map((s) => (
                  <div key={s.title} className={`rounded-3xl p-7 ${cardClass}`}>
                    <div className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ${s.accent}`}>
                      <s.icon className="h-5 w-5" />
                    </div>
                    <div className="mt-4 text-xs font-bold text-sky-400">{s.who}</div>
                    <h3 className="mt-1 font-display text-xl font-bold">{s.title}</h3>
                    <p className={`mt-3 text-sm leading-relaxed ${mutedText}`}>{s.story}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================== SLIDE 6: WHAT RECOIL IS & IS NOT ==================== */}
          {slide === 5 && (
            <div className="space-y-7">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-violet-400">
                  05 · Clear Boundaries
                </span>
                <h2 className="mt-2 font-display text-4xl font-bold tracking-tight sm:text-5xl">
                  What Recoil IS — and what it is NOT.
                </h2>
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                <div className={`rounded-3xl border border-emerald-400/35 p-7 ${cardClass}`}>
                  <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-emerald-400">
                    <CheckCircle2 className="h-5 w-5" />
                    What Recoil IS
                  </div>
                  <ul className="mt-5 space-y-4 text-sm">
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>
                        <strong>A pay-per-use payment gate</strong> that works with any
                        API or private key in under 2 minutes.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>
                        <strong>A safety vault for both sides:</strong> creators get
                        guaranteed payment, and callers get hard spending caps + instant
                        refunds.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>
                        <strong>AI-ready out of the box:</strong> every link works for
                        both normal apps and AI assistants like Claude &amp; Cursor.
                      </span>
                    </li>
                  </ul>
                </div>

                <div className={`rounded-3xl border border-rose-400/30 p-7 ${cardClass}`}>
                  <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-rose-400">
                    <XCircle className="h-5 w-5" />
                    What Recoil Is NOT
                  </div>
                  <ul className={`mt-5 space-y-4 text-sm ${mutedText}`}>
                    <li className="flex items-start gap-2.5">
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                      <span>
                        <strong>Not a lock-in platform:</strong> creators own their
                        servers. Delete 4 lines of code and your link is public and free
                        again anytime.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                      <span>
                        <strong>Not a custodian holding your money:</strong> funds sit in
                        an audited digital vault on Arc—Recoil cannot run off with user
                        balances.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                      <span>
                        <strong>Not another empty marketplace:</strong> works directly via
                        shareable links for your existing users and AI agents.
                      </span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* ==================== SLIDE 7: LIVE PROOF & DEMO ==================== */}
          {slide === 6 && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                    06 · Live Today (Not Just Slides)
                  </span>
                  <h2 className="mt-2 font-display text-4xl font-bold tracking-tight sm:text-5xl">
                    Built, verified, and live on the public internet.
                  </h2>
                </div>
                <a
                  href={getExplorerAddressUrl(VAULT_ADDRESS)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25"
                >
                  <ShieldCheck className="h-4 w-4" />
                  View Live Vault on Arc
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {[
                  {
                    step: "Live Demo 1",
                    title: "See a Protected API Blocked Directly",
                    desc: "Open our live Weather API without Recoil — it immediately blocks free direct access.",
                    href: "https://recoil-demo-agri-weather.vercel.app/api/weather",
                    external: true,
                    cta: "Open Live API",
                  },
                  {
                    step: "Live Demo 2",
                    title: "Create a Paid Link & Test Before vs. After",
                    desc: "Add the Weather API or a private Alchemy key on /create, verify it automatically, and test both links side-by-side.",
                    href: "/create",
                    external: false,
                    cta: "Open Create Page",
                  },
                  {
                    step: "Live Demo 3",
                    title: "Set a $1 Budget, Pay $0.01 & Refund",
                    desc: "Fund a safe budget, watch your live balance update, call as an AI assistant, and refund unused dollars in 0.5 seconds.",
                    href: "/try",
                    external: false,
                    cta: "Open Try & Pay",
                  },
                  {
                    step: "Live Demo 4",
                    title: "2-Minute Developer Guide",
                    desc: "See the exact 4 lines a developer adds to lock a link—or removes to go back to free.",
                    href: "/docs",
                    external: false,
                    cta: "Open Docs",
                  },
                ].map((d) => (
                  <div
                    key={d.step}
                    className={`flex flex-col justify-between rounded-3xl p-6 ${cardClass}`}
                  >
                    <div>
                      <span className="text-xs font-bold text-sky-400">{d.step}</span>
                      <h3 className="mt-1.5 font-display text-xl font-bold">{d.title}</h3>
                      <p className={`mt-2 text-xs leading-relaxed ${mutedText}`}>{d.desc}</p>
                    </div>
                    <div className="mt-5">
                      {d.external ? (
                        <a
                          href={d.href}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-prism inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                        >
                          <Play className="h-3.5 w-3.5" />
                          {d.cta}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <Link
                          href={d.href}
                          target="_blank"
                          className="btn-prism inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                        >
                          <Play className="h-3.5 w-3.5" />
                          {d.cta}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================== SLIDE 8: REVENUE MODEL & FUTURE PROSPECTS ==================== */}
          {slide === 7 && (
            <div className="space-y-7">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-sky-400">
                  07 · Business Model &amp; Future Prospects
                </span>
                <h2 className="mt-2 font-display text-4xl font-bold tracking-tight sm:text-5xl">
                  Simple revenue today. Massive AI upside tomorrow.
                </h2>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <div className={`rounded-3xl p-7 ${cardClass}`}>
                  <div className="flex items-center gap-2 text-sm font-bold text-emerald-400">
                    <Coins className="h-5 w-5" />
                    How Recoil Makes Money
                  </div>
                  <div className="mt-5 space-y-4">
                    <div className={`rounded-2xl p-4 ${subtleBox}`}>
                      <div className="font-display text-lg font-bold">
                        1. Automatic 5% Success Fee
                      </div>
                      <p className={`mt-1 text-xs leading-relaxed ${mutedText}`}>
                        We only earn when creators earn. When a creator cashes out, our
                        vault automatically sends <strong>95% to the creator</strong> and{" "}
                        <strong>5% to Recoil</strong>.
                      </p>
                    </div>
                    <div className={`rounded-2xl p-4 ${subtleBox}`}>
                      <div className="font-display text-lg font-bold">
                        2. Pro Business Tier ($15–$29/mo)
                      </div>
                      <p className={`mt-1 text-xs leading-relaxed ${mutedText}`}>
                        Custom branded links (<code>api.yourcompany.com</code>), team
                        dashboards, analytics, and priority routing.
                      </p>
                    </div>
                  </div>
                </div>

                <div className={`rounded-3xl p-7 ${cardClass}`}>
                  <div className="flex items-center gap-2 text-sm font-bold text-violet-400">
                    <TrendingUp className="h-5 w-5" />
                    Where We Grow Next
                  </div>
                  <div className="mt-5 space-y-3.5 text-sm">
                    <div className="flex items-start gap-3">
                      <Zap className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                      <div>
                        <strong>Pay From Any Network:</strong> Instant top-ups from Base,
                        Arbitrum, Ethereum, or Solana in under half a second.
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-violet-400" />
                      <div>
                        <strong>Pay-Per-Prompt AI Access:</strong> Exact usage billing for
                        AI models &amp; compute—ending subscription fatigue globally.
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <Bot className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <div>
                        <strong>AI-to-AI Commerce:</strong> Autonomous assistants hiring
                        and paying specialized tools on Arc Mainnet 24/7.
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== SLIDE 9: COMMITMENT & CLOSING ==================== */}
          {slide === 8 && (
            <div className="mx-auto max-w-4xl space-y-8 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-400 text-white shadow-xl shadow-sky-500/30">
                <Handshake className="h-8 w-8" />
              </div>

              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-sky-400">
                  08 · Our Commitment
                </span>
                <h2 className="mt-2 font-display text-4xl font-bold tracking-tight sm:text-6xl">
                  Built fast. Shipped live. Ready to scale.
                </h2>
              </div>

              <div className="grid gap-4 text-left sm:grid-cols-3">
                {[
                  {
                    title: "Real Execution",
                    desc: "Audited vault contract (92 passing tests), live gateway, live AI integration, and public demo APIs already running today.",
                  },
                  {
                    title: "Zero-Friction Focus",
                    desc: "Committed to keeping Recoil simple enough for any builder—from Lagos to San Francisco—to start earning in 2 minutes.",
                  },
                  {
                    title: "Built for Real Usage",
                    desc: "Next goal: onboard our first 20 exclusive regional data & AI tool creators and launch on Arc Mainnet.",
                  },
                ].map((c) => (
                  <div key={c.title} className={`rounded-3xl p-6 ${cardClass}`}>
                    <h3 className="font-display text-lg font-bold text-sky-400">{c.title}</h3>
                    <p className={`mt-2 text-xs leading-relaxed ${mutedText}`}>{c.desc}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Link
                  href="/create"
                  className="btn-prism inline-flex items-center gap-2 rounded-2xl px-7 py-3.5 text-sm font-semibold"
                >
                  Try Recoil Live
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/roadmap"
                  className={`inline-flex items-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-semibold transition ${subtleBox}`}
                >
                  <Layers className="h-4 w-4" />
                  Explore Roadmap
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* PRESENTER SPEAKER SCRIPT DRAWER (Toggle with N) */}
      {showNotes && (
        <div className="relative z-30 mx-auto mb-2 w-full max-w-4xl px-6">
          <div className="animate-pop rounded-2xl border border-sky-400/30 bg-slate-900/95 px-5 py-3.5 text-xs leading-relaxed text-sky-100 shadow-2xl backdrop-blur-xl">
            <span className="mr-2 font-bold uppercase text-sky-400">Say This:</span>
            {SPEAKER_NOTES[slide]}
          </div>
        </div>
      )}

      {/* BOTTOM NAVIGATION & PROGRESS SCRUBBER */}
      <footer className="relative z-30 flex items-center justify-between gap-4 px-6 py-4 sm:px-10">
        <div className="flex items-center gap-1.5">
          {Array.from({ length: TOTAL_SLIDES }).map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                setDir(i > slide ? "next" : "prev");
                setSlide(i);
              }}
              aria-label={`Go to slide ${i + 1}`}
              className={`h-2 rounded-full transition-all duration-300 ${
                i === slide
                  ? "w-8 bg-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.8)]"
                  : isDarkStage
                  ? "w-2 bg-white/20 hover:bg-white/40"
                  : "w-2 bg-slate-300 hover:bg-slate-400"
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={slide === 0}
            onClick={goPrev}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition disabled:opacity-30 ${subtleBox}`}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Prev
          </button>
          <button
            type="button"
            disabled={slide === TOTAL_SLIDES - 1}
            onClick={goNext}
            className="btn-prism inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-semibold disabled:opacity-35"
          >
            Next
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </footer>
    </div>
  );
}
