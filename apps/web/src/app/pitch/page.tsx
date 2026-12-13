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
  Layers,
  Lock,
  Maximize2,
  MessageSquare,
  Minimize2,
  Moon,
  Play,
  ShieldCheck,
  Sun,
  TrendingUp,
  XCircle,
  Zap,
} from "lucide-react";
import { RecoilLogo } from "@/components/RecoilLogo";
import { VAULT_ADDRESS, getExplorerAddressUrl } from "@/lib/arc";

const TOTAL_SLIDES = 9;

const SPEAKER_NOTES: string[] = [
  "Hi everyone, I am building Recoil. In one sentence: Recoil turns an API, data feed, or private tool into a pay-per-use link settled in digital dollars—in under two minutes.",
  "Two real problems inspired this. First, builders in Nigeria and across emerging markets cannot easily use Stripe, and $0.30 card fees make charging $0.01 impossible. Second, people and AI assistants should not have to buy fifteen $20/month subscriptions just to make a few quick calls.",
  "Look at what exists today. Stripe works for $20 subscriptions, not 1-cent micro-calls. API marketplaces lock creators into monthly tiers with slow payouts. Raw crypto payment code gives callers no spending limits and no easy refunds.",
  "Here is how Recoil works in three steps: paste your link and set a price like $0.01. Callers set a safe spending limit like $1.00. Every successful 2xx call pays the creator in half a second—failed calls are free, and unused money refunds anytime.",
  "Three concrete scenarios: a fintech builder in Lagos monetizes live FX rates globally without Stripe. An AI assistant pays $0.01 per lookup inside a $1.00 budget. And next, someone needing six quick AI prompts pays $0.18 instead of $20/month.",
  "To be clear on boundaries: Recoil is a simple pay-per-call payment gate with built-in spending limits. It is not a walled garden—delete four lines of code and your link is public and free again anytime.",
  "This is live on the public internet today. Built with Circle’s Arc Studio, verified by 92 automated Foundry tests, and running on Arc Testnet.",
  "Our revenue model aligns with creators: an automatic 5% fee only when creators withdraw (they keep 95%), plus a $15–$29/month Pro tier for custom domains and teams. Next, we add cross-chain top-ups and pay-per-prompt AI billing.",
  "Our focus is straightforward: ship working software, remove payment barriers for global builders and AI agents, and grow through real usage. Thank you.",
];

export default function PitchDeckPage() {
  const [slide, setSlide] = useState(0);
  const [dir, setDir] = useState<"next" | "prev">("next");
  const [isDarkStage, setIsDarkStage] = useState(false);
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
    ? "bg-code-bg text-code-text"
    : "bg-bg text-ink";
  const surfaceCard = isDarkStage
    ? "border border-code-line bg-code-surface text-code-text"
    : "border border-line bg-surface text-ink";
  const subtleCard = isDarkStage
    ? "border border-code-line bg-code-bg text-code-text"
    : "border border-line bg-surface-subtle text-ink";
  const mutedText = isDarkStage ? "text-code-muted" : "text-ink-muted";
  const accentText = isDarkStage ? "text-code-accent" : "text-accent";
  const successText = isDarkStage ? "text-code-success" : "text-success";
  const dangerText = isDarkStage ? "text-code-danger" : "text-danger";

  const animClass = dir === "next" ? "animate-slide-next" : "animate-slide-prev";

  return (
    <div
      data-stage={isDarkStage ? "dark" : "light"}
      className={`flex min-h-screen flex-col justify-between transition-colors duration-200 ${stageBg}`}
    >
      {/* Top Stage Bar */}
      <header
        className={`flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-8 ${
          isDarkStage ? "border-code-line" : "border-line bg-surface"
        }`}
      >
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-md)] border px-3.5 text-xs font-semibold transition-colors duration-150 ${
              isDarkStage
                ? "border-code-line bg-code-surface text-code-text hover:border-code-accent"
                : "border-line-control bg-surface text-ink hover:bg-surface-subtle"
            }`}
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            Exit deck
          </Link>
          <div className="flex items-center gap-2">
            <RecoilLogo className="h-7 w-7" />
            <span className="font-display text-sm font-semibold">
              Recoil pitch deck
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`hidden font-mono text-xs tabular-nums sm:inline ${mutedText}`}
          >
            Slide {slide + 1} / {TOTAL_SLIDES}
          </span>
          <button
            type="button"
            aria-pressed={showNotes}
            onClick={() => setShowNotes((v) => !v)}
            title="Toggle speaker script (N)"
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-md)] border px-3.5 text-xs font-semibold transition-colors duration-150 ${
              showNotes
                ? isDarkStage
                  ? "border-code-accent bg-code-accent text-code-bg"
                  : "border-accent bg-accent text-white"
                : isDarkStage
                ? "border-code-line bg-code-surface text-code-text hover:border-code-accent"
                : "border-line-control bg-surface text-ink hover:bg-surface-subtle"
            }`}
          >
            <MessageSquare className="h-4 w-4" strokeWidth={1.75} />
            <span className="hidden sm:inline">Speaker script</span>
          </button>
          <button
            type="button"
            onClick={() => setIsDarkStage((v) => !v)}
            aria-label={
              isDarkStage ? "Switch to light stage" : "Switch to dark stage"
            }
            title="Switch stage theme"
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-md)] border transition-colors duration-150 ${
              isDarkStage
                ? "border-code-line bg-code-surface text-code-accent hover:border-code-accent"
                : "border-line-control bg-surface text-ink hover:bg-surface-subtle"
            }`}
          >
            {isDarkStage ? (
              <Sun className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <Moon className="h-4 w-4" strokeWidth={1.75} />
            )}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            title="Fullscreen (F)"
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-md)] border transition-colors duration-150 ${
              isDarkStage
                ? "border-code-line bg-code-surface text-code-text hover:border-code-accent"
                : "border-line-control bg-surface text-ink hover:bg-surface-subtle"
            }`}
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <Maximize2 className="h-4 w-4" strokeWidth={1.75} />
            )}
          </button>
        </div>
      </header>

      {/* Main Slide Canvas */}
      <main className="mx-auto flex w-full max-w-[1320px] flex-1 items-center px-4 py-8 sm:px-10">
        <div key={slide} className={`w-full ${animClass}`}>
          {/* SLIDE 1: COVER */}
          {slide === 0 && (
            <div className="mx-auto max-w-4xl">
              <div className="flex items-center gap-3">
                <RecoilLogo className="h-12 w-12" />
                <span className={`font-mono text-sm ${mutedText}`}>
                  Live on Circle’s Arc Testnet
                </span>
              </div>

              <h1 className="mt-6 font-display text-5xl font-semibold leading-[1.04] tracking-[-0.03em] sm:text-7xl">
                Recoil
              </h1>
              <p className={`mt-5 max-w-[52ch] text-xl leading-relaxed sm:text-2xl ${mutedText}`}>
                Turn any API, data feed, or private tool into pay-per-use
                digital dollar income for people and AI assistants.
              </p>

              <dl className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  { k: "Finality", v: "0.5 seconds" },
                  { k: "Minimum call price", v: "From $0.01" },
                  { k: "Creator split", v: "95% instant" },
                  { k: "Integration", v: "Under 2 mins" },
                ].map((m) => (
                  <div
                    key={m.k}
                    className={`rounded-[var(--radius-lg)] p-5 ${surfaceCard}`}
                  >
                    <dt className={`text-xs ${mutedText}`}>{m.k}</dt>
                    <dd
                      className={`mt-1.5 font-mono text-lg font-semibold tabular-nums ${accentText}`}
                    >
                      {m.v}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {/* SLIDE 2: THE PROBLEM */}
          {slide === 1 && (
            <div className="space-y-8">
              <div>
                <h2 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
                  Paying a few cents online is still broken
                </h2>
              </div>

              <div className="grid gap-5 md:grid-cols-3">
                <div className={`rounded-[var(--radius-lg)] p-6 ${surfaceCard}`}>
                  <Globe className={`h-5 w-5 ${dangerText}`} strokeWidth={1.75} />
                  <h3 className="mt-4 font-display text-xl font-semibold">
                    Global builders locked out
                  </h3>
                  <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>
                    Developers in Nigeria and across emerging markets struggle to
                    access Stripe. Even where cards work, a $0.30 minimum fee
                    makes charging $0.01 per data call unviable.
                  </p>
                </div>

                <div className={`rounded-[var(--radius-lg)] p-6 ${surfaceCard}`}>
                  <Bot className={`h-5 w-5 ${accentText}`} strokeWidth={1.75} />
                  <h3 className="mt-4 font-display text-xl font-semibold">
                    Subscription fatigue
                  </h3>
                  <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>
                    Teams should not have to buy fifteen $20/month plans—or
                    share logins—just to make five quick lookups. And AI
                    assistants cannot hold credit cards.
                  </p>
                </div>

                <div className={`rounded-[var(--radius-lg)] p-6 ${surfaceCard}`}>
                  <Lock className={`h-5 w-5 ${accentText}`} strokeWidth={1.75} />
                  <h3 className="mt-4 font-display text-xl font-semibold">
                    No safe spending caps
                  </h3>
                  <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>
                    Giving a third-party script or autonomous agent open billing
                    access lets a single bug or infinite loop drain an account.
                  </p>
                </div>
              </div>

              {/* Fee Comparison */}
              <div className={`rounded-[var(--radius-lg)] p-6 ${surfaceCard}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
                  <span>Processing cost for a $0.01 call</span>
                  <span className={`font-mono tabular-nums ${successText}`}>
                    Over 700x cheaper on Arc
                  </span>
                </div>
                <div className="mt-4 space-y-4">
                  <div>
                    <div className={`mb-1.5 flex justify-between text-xs ${dangerText}`}>
                      <span>Credit cards and Stripe</span>
                      <span className="font-mono tabular-nums">
                        $0.30 minimum fee
                      </span>
                    </div>
                    <div className={`h-2.5 w-full overflow-hidden rounded-[var(--radius-sm)] ${subtleCard}`}>
                      <div className="h-full w-full bg-danger" />
                    </div>
                  </div>
                  <div>
                    <div className={`mb-1.5 flex justify-between text-xs ${successText}`}>
                      <span>Recoil (USDC on Arc)</span>
                      <span className="font-mono tabular-nums">
                        &lt;$0.001 in 0.5s
                      </span>
                    </div>
                    <div className={`h-2.5 w-full overflow-hidden rounded-[var(--radius-sm)] ${subtleCard}`}>
                      <div className="h-full w-[4%] bg-success" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SLIDE 3: EXISTING SOLUTIONS */}
          {slide === 2 && (
            <div className="space-y-7">
              <h2 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
                Why existing options fall short
              </h2>

              <div className="grid gap-5 md:grid-cols-3">
                {[
                  {
                    name: "Stripe and card billing",
                    good: "Works well for $20/month SaaS plans in the US and Europe.",
                    bad: "Unavailable in many countries, $0.30 fee kills micro-calls, and AI agents cannot use cards.",
                  },
                  {
                    name: "Traditional API marketplaces",
                    good: "Aggregate APIs under a single billing account.",
                    bad: "Force creators into monthly tiers, take 20%+ fees, delay payouts for weeks, and lack MCP support.",
                  },
                  {
                    name: "Raw crypto payment scripts",
                    good: "Enable direct wallet-to-wallet transfers.",
                    bad: "No built-in spending limits, no automated origin-lock verification, and no free-on-error receipts.",
                  },
                ].map((alt) => (
                  <div
                    key={alt.name}
                    className={`rounded-[var(--radius-lg)] p-6 ${surfaceCard}`}
                  >
                    <h3 className="font-display text-xl font-semibold">
                      {alt.name}
                    </h3>
                    <div className={`mt-4 rounded-[var(--radius-md)] p-4 text-xs ${subtleCard}`}>
                      <span className={`font-semibold ${successText}`}>
                        Works for:{" "}
                      </span>
                      <span className={mutedText}>{alt.good}</span>
                    </div>
                    <div className={`mt-3 rounded-[var(--radius-md)] p-4 text-xs ${subtleCard}`}>
                      <span className={`font-semibold ${dangerText}`}>
                        Gap:{" "}
                      </span>
                      <span className={mutedText}>{alt.bad}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SLIDE 4: HOW IT WORKS */}
          {slide === 3 && (
            <div className="space-y-7">
              <h2 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
                How Recoil works in three steps
              </h2>

              <div className="grid gap-5 md:grid-cols-3">
                {[
                  {
                    step: "1. Lock origin",
                    title: "Creator adds a link",
                    desc: "Paste your API URL and set a price (such as $0.01). Recoil runs Origin-Lock preflight and issues a protected proxy URL.",
                  },
                  {
                    step: "2. Cap budget",
                    title: "Caller sets a safe limit",
                    desc: "A person or AI assistant funds a small USDC cap (such as $1.00). Even a looping script cannot spend past that cap.",
                  },
                  {
                    step: "3. Settle on 2xx",
                    title: "Instant pay and refund",
                    desc: "Every HTTP 2xx settles in half a second. Failed 4xx or 5xx calls cost $0.00, and unspent balances refund anytime.",
                  },
                ].map((node) => (
                  <div
                    key={node.step}
                    className={`rounded-[var(--radius-lg)] p-6 ${surfaceCard}`}
                  >
                    <div className={`font-mono text-xs font-semibold ${accentText}`}>
                      {node.step}
                    </div>
                    <h3 className="mt-2 font-display text-xl font-semibold">
                      {node.title}
                    </h3>
                    <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>
                      {node.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SLIDE 5: USE CASES */}
          {slide === 4 && (
            <div className="space-y-7">
              <h2 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
                Who uses Recoil from day one
              </h2>

              <div className="grid gap-5 md:grid-cols-3">
                {[
                  {
                    icon: Globe,
                    who: "Local data creator",
                    title: "Lagos fintech builder",
                    story:
                      "Chidi publishes a live Nigerian exchange-rate feed. Without Stripe access, he connects it on Recoil in two minutes and earns $0.01 in USDC per call.",
                  },
                  {
                    icon: Bot,
                    who: "Autonomous AI agent",
                    title: "Research and trading bot",
                    story:
                      "An AI assistant needs live weather, FX, and RPC data. Its owner grants a $1.00 cap; the agent makes 12 calls for $0.12 and refunds $0.88.",
                  },
                  {
                    icon: Cpu,
                    who: "Pay-per-prompt AI (Phase 2)",
                    title: "No shared logins",
                    story:
                      "A student needs six prompts from a frontier model. Instead of a $20/month subscription, they deposit $1.00, spend $0.18, and withdraw $0.82.",
                  },
                ].map((s) => (
                  <div
                    key={s.title}
                    className={`rounded-[var(--radius-lg)] p-6 ${surfaceCard}`}
                  >
                    <s.icon className={`h-5 w-5 ${accentText}`} strokeWidth={1.75} />
                    <div className={`mt-4 text-xs font-semibold ${accentText}`}>
                      {s.who}
                    </div>
                    <h3 className="mt-1 font-display text-xl font-semibold">
                      {s.title}
                    </h3>
                    <p className={`mt-3 text-sm leading-relaxed ${mutedText}`}>
                      {s.story}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SLIDE 6: BOUNDARIES */}
          {slide === 5 && (
            <div className="space-y-7">
              <h2 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
                What Recoil is, and what it is not
              </h2>

              <div className="grid gap-6 md:grid-cols-2">
                <div className={`rounded-[var(--radius-lg)] p-7 ${surfaceCard}`}>
                  <div className={`flex items-center gap-2 text-sm font-semibold ${successText}`}>
                    <CheckCircle2 className="h-5 w-5" strokeWidth={1.75} />
                    What Recoil is
                  </div>
                  <ul className="mt-5 space-y-4 text-sm leading-relaxed">
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2
                        className={`mt-0.5 h-4 w-4 shrink-0 ${successText}`}
                        strokeWidth={1.75}
                      />
                      <span>
                        <strong>A pay-per-use payment gate</strong> that works
                        with existing API keys or a 4-line check in two minutes.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2
                        className={`mt-0.5 h-4 w-4 shrink-0 ${successText}`}
                        strokeWidth={1.75}
                      />
                      <span>
                        <strong>Escrow with hard caps:</strong> creators get
                        guaranteed payment on 2xx responses; callers get strict
                        caps and instant refunds.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2
                        className={`mt-0.5 h-4 w-4 shrink-0 ${successText}`}
                        strokeWidth={1.75}
                      />
                      <span>
                        <strong>MCP-compatible by default:</strong> every
                        published link works over HTTP and JSON-RPC MCP.
                      </span>
                    </li>
                  </ul>
                </div>

                <div className={`rounded-[var(--radius-lg)] p-7 ${surfaceCard}`}>
                  <div className={`flex items-center gap-2 text-sm font-semibold ${dangerText}`}>
                    <XCircle className="h-5 w-5" strokeWidth={1.75} />
                    What Recoil is not
                  </div>
                  <ul className={`mt-5 space-y-4 text-sm leading-relaxed ${mutedText}`}>
                    <li className="flex items-start gap-2.5">
                      <XCircle
                        className={`mt-0.5 h-4 w-4 shrink-0 ${dangerText}`}
                        strokeWidth={1.75}
                      />
                      <span>
                        <strong>Not a lock-in platform:</strong> creators keep
                        their own servers. Remove four lines and your endpoint
                        is free again.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <XCircle
                        className={`mt-0.5 h-4 w-4 shrink-0 ${dangerText}`}
                        strokeWidth={1.75}
                      />
                      <span>
                        <strong>Not a custodian:</strong> funds live inside an
                        audited Solidity vault on Arc, not a private company
                        wallet.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <XCircle
                        className={`mt-0.5 h-4 w-4 shrink-0 ${dangerText}`}
                        strokeWidth={1.75}
                      />
                      <span>
                        <strong>Not a closed marketplace:</strong> links work
                        directly with your existing callers and AI assistants.
                      </span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* SLIDE 7: LIVE PROOF */}
          {slide === 6 && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <h2 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
                  Verified and running on Arc Testnet
                </h2>
                <a
                  href={getExplorerAddressUrl(VAULT_ADDRESS)}
                  target="_blank"
                  rel="noreferrer"
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-md)] px-4 text-xs font-semibold ${surfaceCard}`}
                >
                  <ShieldCheck className={`h-4 w-4 ${successText}`} strokeWidth={1.75} />
                  View RecoilVault on Arc
                  <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                </a>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {[
                  {
                    step: "Live example 1",
                    title: "Protected origin rejects direct access",
                    desc: "Call our live weather API without Recoil—it returns HTTP 401.",
                    href: "https://recoil-demo-agri-weather.vercel.app/api/weather",
                    external: true,
                    cta: "Open live API",
                  },
                  {
                    step: "Live example 2",
                    title: "Publish and compare side by side",
                    desc: "Add an origin URL or Alchemy key on /create and test both direct and Recoil calls.",
                    href: "/create",
                    external: false,
                    cta: "Open create page",
                  },
                  {
                    step: "Live example 3",
                    title: "Fund $1.00, pay $0.01, and refund",
                    desc: "Set a cap, call via HTTP or MCP tool, and return unspent USDC in 0.5 seconds.",
                    href: "/try",
                    external: false,
                    cta: "Open try and pay",
                  },
                  {
                    step: "Live example 4",
                    title: "Two-minute integration docs",
                    desc: "Inspect the exact 4-line gate and Direct Mode 0ms JWT verifier.",
                    href: "/docs",
                    external: false,
                    cta: "Open docs",
                  },
                ].map((d) => (
                  <div
                    key={d.step}
                    className={`flex flex-col justify-between rounded-[var(--radius-lg)] p-6 ${surfaceCard}`}
                  >
                    <div>
                      <span className={`font-mono text-xs font-semibold ${accentText}`}>
                        {d.step}
                      </span>
                      <h3 className="mt-1.5 font-display text-xl font-semibold">
                        {d.title}
                      </h3>
                      <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>
                        {d.desc}
                      </p>
                    </div>
                    <div className="mt-5">
                      {d.external ? (
                        <a
                          href={d.href}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-primary text-xs"
                        >
                          <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
                          {d.cta}
                          <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </a>
                      ) : (
                        <Link href={d.href} className="btn-primary text-xs">
                          <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
                          {d.cta}
                          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SLIDE 8: REVENUE & GROWTH */}
          {slide === 7 && (
            <div className="space-y-7">
              <h2 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
                Revenue model and next milestones
              </h2>

              <div className="grid gap-5 md:grid-cols-2">
                <div className={`rounded-[var(--radius-lg)] p-7 ${surfaceCard}`}>
                  <div className={`flex items-center gap-2 text-sm font-semibold ${successText}`}>
                    <Coins className="h-5 w-5" strokeWidth={1.75} />
                    How Recoil earns revenue
                  </div>
                  <div className="mt-5 space-y-4">
                    <div className={`rounded-[var(--radius-md)] p-4 ${subtleCard}`}>
                      <div className="font-display text-lg font-semibold">
                        5% protocol fee on withdrawal
                      </div>
                      <p className={`mt-1 text-xs leading-relaxed ${mutedText}`}>
                        When a creator withdraws settled earnings, RecoilVault
                        atomically routes 95% to the creator and 5% to the
                        treasury.
                      </p>
                    </div>
                    <div className={`rounded-[var(--radius-md)] p-4 ${subtleCard}`}>
                      <div className="font-display text-lg font-semibold">
                        Pro business tier ($15–$29/month)
                      </div>
                      <p className={`mt-1 text-xs leading-relaxed ${mutedText}`}>
                        Custom branded domains (
                        <code className="font-mono">api.yourcompany.com</code>),
                        team dashboards, and analytics.
                      </p>
                    </div>
                  </div>
                </div>

                <div className={`rounded-[var(--radius-lg)] p-7 ${surfaceCard}`}>
                  <div className={`flex items-center gap-2 text-sm font-semibold ${accentText}`}>
                    <TrendingUp className="h-5 w-5" strokeWidth={1.75} />
                    Expansion roadmap
                  </div>
                  <div className="mt-5 space-y-4 text-sm leading-relaxed">
                    <div className="flex items-start gap-3">
                      <Zap className={`mt-0.5 h-4 w-4 shrink-0 ${accentText}`} strokeWidth={1.75} />
                      <div>
                        <strong>Cross-chain funding:</strong> Sub-second USDC
                        deposits from Base, Arbitrum, Ethereum, and Solana via
                        Circle Gateway.
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <Cpu className={`mt-0.5 h-4 w-4 shrink-0 ${accentText}`} strokeWidth={1.75} />
                      <div>
                        <strong>Token-metered AI access:</strong> Per-token
                        billing for LLM and GPU inference inside a pre-auth
                        ceiling.
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <Bot className={`mt-0.5 h-4 w-4 shrink-0 ${successText}`} strokeWidth={1.75} />
                      <div>
                        <strong>Agent-to-agent settlement:</strong> Autonomous
                        assistants hiring specialized tools on Arc Mainnet.
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SLIDE 9: CLOSING */}
          {slide === 8 && (
            <div className="mx-auto max-w-4xl space-y-8">
              <h2 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
                Live on Arc Testnet, ready for production APIs
              </h2>

              <div className="grid gap-4 sm:grid-cols-3">
                {[
                  {
                    title: "Verified execution",
                    desc: "92 Foundry vault tests, live gateway proxy, MCP server, and public demo endpoints running today.",
                  },
                  {
                    title: "Simple onboarding",
                    desc: "Any developer can wrap an existing API key or add the 4-line gate in under two minutes.",
                  },
                  {
                    title: "Next milestone",
                    desc: "Onboard the first 20 regional data and AI tool providers ahead of Arc Mainnet launch.",
                  },
                ].map((c) => (
                  <div
                    key={c.title}
                    className={`rounded-[var(--radius-lg)] p-6 ${surfaceCard}`}
                  >
                    <h3 className={`font-display text-lg font-semibold ${accentText}`}>
                      {c.title}
                    </h3>
                    <p className={`mt-2 text-sm leading-relaxed ${mutedText}`}>
                      {c.desc}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link href="/create" className="btn-primary text-sm">
                  Try Recoil live
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </Link>
                <Link href="/roadmap" className="btn-secondary text-sm">
                  <Layers className="h-4 w-4" strokeWidth={1.75} />
                  Explore roadmap
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Speaker Script Drawer */}
      {showNotes && (
        <div className="mx-auto mb-3 w-full max-w-4xl px-4">
          <div className="animate-settle rounded-[var(--radius-md)] border border-code-line bg-code-bg px-5 py-3.5 text-sm leading-relaxed text-code-text">
            <span className="mr-2 font-semibold text-code-accent">
              Speaker note:
            </span>
            {SPEAKER_NOTES[slide]}
          </div>
        </div>
      )}

      {/* Bottom Slide Bar */}
      <footer
        className={`flex flex-wrap items-center justify-between gap-4 border-t px-4 py-3 sm:px-8 ${
          isDarkStage ? "border-code-line" : "border-line bg-surface"
        }`}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {Array.from({ length: TOTAL_SLIDES }).map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                setDir(i > slide ? "next" : "prev");
                setSlide(i);
              }}
              aria-label={`Go to slide ${i + 1}`}
              aria-current={i === slide ? "step" : undefined}
              className={`min-h-[44px] min-w-[44px] rounded-[var(--radius-sm)] font-mono text-xs font-semibold tabular-nums transition-colors duration-150 ${
                i === slide
                  ? isDarkStage
                    ? "bg-code-accent text-code-bg"
                    : "bg-accent text-white"
                  : isDarkStage
                  ? "bg-code-surface text-code-muted hover:text-code-text"
                  : "bg-surface-subtle text-ink-muted hover:text-ink"
              }`}
            >
              {i + 1}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={slide === 0}
            onClick={goPrev}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-[var(--radius-md)] border px-4 text-xs font-semibold disabled:opacity-40 ${
              isDarkStage
                ? "border-code-line bg-code-surface text-code-text"
                : "border-line-control bg-surface text-ink hover:bg-surface-subtle"
            }`}
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            Previous
          </button>
          <button
            type="button"
            disabled={slide === TOTAL_SLIDES - 1}
            onClick={goNext}
            className="btn-primary text-xs"
          >
            Next
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      </footer>
    </div>
  );
}
