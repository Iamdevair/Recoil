"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Coins,
  Cpu,
  ExternalLink,
  Globe,
  Layers,
  Network,
  Radio,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { MirrorCard } from "@/components/MirrorCard";
import { TopNav } from "@/components/TopNav";

const FIGJAM_ROADMAP_URL = "https://www.figma.com/board/fIjD3QYDiKaqb54VhBkS2z";

interface RoadmapPhase {
  id: string;
  phase: string;
  timeframe: string;
  title: string;
  status: "shipped" | "next" | "future";
  badge: string;
  accent: string;
  summary: string;
  specs: string[];
  deliverables: Array<{ title: string; detail: string; done?: boolean }>;
}

const PHASES: RoadmapPhase[] = [
  {
    id: "phase-0",
    phase: "Phase 0",
    timeframe: "Shipped · Dec 2026",
    title: "Audited Vault, Dual-Mode Gateway & MCP Core",
    status: "shipped",
    badge: "Live on Arc Testnet",
    accent: "emerald",
    summary:
      "End-to-end pay-per-call USDC escrow, automated 2-step API authenticity verification, and Streamable HTTP MCP tool billing live in production.",
    specs: [
      "RecoilVault.sol (92 Foundry Tests)",
      "ERC-1271 + EIP-712",
      "Ownable2Step",
      "x402 + MCP 2.0",
      "Self-Learning apiCatalog",
    ],
    deliverables: [
      {
        title: "RecoilVault.sol via Arc Studio",
        detail:
          "Deployed on Arc Testnet (5042002) with per-session price snapshotting, isolated per-tool spend caps, instant 0.5s buyer refunds, and atomic 95/5 creator-treasury split.",
        done: true,
      },
      {
        title: "Dual-Mode Verification (Edge Proxy + 0ms Direct JWT)",
        detail:
          "Mode B Hono proxy (/p/:slug) for zero-code onboarding alongside Mode A offline HS256 JWT + EIP-712 cumulative SpendVoucher settlement.",
        done: true,
      },
      {
        title: "2-Step Origin-Lock & Key-in-URL Support",
        detail:
          "Probe 1 fails closed on 200 OK; Probe 2 confirms real JSON API payloads (blocking HTML webpages) and supports wrapping URL-keyed providers like Alchemy RPC.",
        done: true,
      },
      {
        title: "2xx-Only Metering + MCP Discovery",
        detail:
          "4xx/5xx upstream failures bill $0.00 with HMAC-signed receipts; every endpoint auto-publishes OpenAPI 3.1, /mcp JSON-RPC, and /.well-known/mcp.json.",
        done: true,
      },
    ],
  },
  {
    id: "phase-1",
    phase: "Phase 1",
    timeframe: "Q1 2027 · Next 30 Days",
    title: "Cross-Chain Circle Gateway & Drop-In SDKs",
    status: "next",
    badge: "In Design",
    accent: "blue",
    summary:
      "Remove every remaining onboarding barrier so agents and builders on any major chain can fund a Recoil mandate in under half a second.",
    specs: [
      "Circle Gateway / CCTP",
      "<500ms Cross-Chain Top-Up",
      "@recoil/next & FastAPI SDK",
      "Circle Agent Wallets",
    ],
    deliverables: [
      {
        title: "Cross-Chain USDC Top-Ups via Circle Gateway",
        detail:
          "Deposit USDC from Base, Arbitrum, Ethereum, or Solana directly into an RecoilVault session on Arc in <500ms without manual bridging.",
      },
      {
        title: "1-Line Direct Mode Middleware SDKs",
        detail:
          "Publish @recoil/next, @recoil/express, and recoil-fastapi with built-in 0ms JWT verification, replay protection, and automated background voucher batching.",
      },
      {
        title: "Autonomous x402 Agent Wallet Handshake",
        detail:
          "Native Circle Agent Wallet adapter that detects HTTP 402 X-402-* headers, opens a bounded mandate on Arc, and retries the API/MCP call with zero human intervention.",
      },
    ],
  },
  {
    id: "phase-2",
    phase: "Phase 2",
    timeframe: "Q2 2027 · 60–90 Days",
    title: "Variable Token Metering & Fractional AI / Compute",
    status: "future",
    badge: "Future Possibility",
    accent: "violet",
    summary:
      "Unlock pay-per-prompt access to LLMs, GPU inference, and enterprise API quotas—charge exact sub-cent token usage instead of flat per-call fees.",
    specs: [
      "Pre-Auth Ceiling + Delta Release",
      "usage.total_tokens Metering",
      "Metered SSE Streaming",
      "Master Vault Sub-Mandates",
    ],
    deliverables: [
      {
        title: "Dynamic Token & Compute Metering",
        detail:
          "Reserve a max per-request ceiling (e.g. $0.15) before forwarding, parse usage.total_tokens from the 200 OK payload, settle the exact $0.018 cost, and instant-release the rest.",
      },
      {
        title: "Metered SSE & Streaming AI Responses",
        detail:
          "Stream text/event-stream LLM chunks at full speed while counting output tokens in flight and signing the final receipt on stream close.",
      },
      {
        title: "Master Vault with Multi-Tool Sub-Mandates",
        detail:
          "Fund $10.00 USDC once into a personal Master Vault and issue isolated $1.00 / $2.00 sub-keys across multiple APIs without signing a separate deposit per link.",
      },
    ],
  },
  {
    id: "phase-3",
    phase: "Phase 3",
    timeframe: "Q3–Q4 2027 · Scale",
    title: "Arc Mainnet & Autonomous Agent-to-Agent Commerce",
    status: "future",
    badge: "Vision",
    accent: "cyan",
    summary:
      "Evolve Recoil into the verifiable settlement & reputation layer for global regional data and autonomous agent-to-agent tool markets.",
    specs: [
      "Arc Mainnet Launch",
      "On-Chain 2xx SLA Index",
      "Curated Regional Data Wedge",
      "A2A Sub-Contracting",
    ],
    deliverables: [
      {
        title: "Verifiable On-Chain 2xx Reliability Index",
        detail:
          "Aggregate signed call receipts into a public, tamper-proof uptime and latency score per endpoint so AI agents automatically route to the most reliable providers.",
      },
      {
        title: "Opt-In Curated Vertical Directory",
        detail:
          "Launch exclusive regional & specialized API verticals (African FX/NIP/logistics, LatAm payment rails, fine-tuned domain models) where Stripe cannot reach.",
      },
      {
        title: "Agent-to-Agent (A2A) Sub-Contracting",
        detail:
          "Enable an AI agent with a $5.00 task mandate to autonomously hire and pay specialized third-party sub-agents $0.05 per sub-task on Arc Mainnet.",
      },
    ],
  },
];

const AI_PRESETS = [
  {
    id: "short",
    label: "Quick Prompt",
    tokens: 320,
    cost: 0.0048,
    output: "Verified FX spread: USDC-NGN parallel ask is 1,635.72 (+3.2% over official mid).",
  },
  {
    id: "medium",
    label: "Build UI Component",
    tokens: 1650,
    cost: 0.0248,
    output: "Generated responsive MirrorCard.tsx with pointer-tracked radial glass sheen and WCAG AA contrast.",
  },
  {
    id: "long",
    label: "Full Contract Audit",
    tokens: 4800,
    cost: 0.072,
    output: "Completed static + invariant review: 0 Critical, 0 High. Confirmed CEI pattern & EIP-712 nonce monotonicity.",
  },
];

const SOURCE_CHAINS = [
  { id: "base", name: "Base", latency: "380ms", fee: "$0.002" },
  { id: "arbitrum", name: "Arbitrum", latency: "410ms", fee: "$0.004" },
  { id: "solana", name: "Solana", latency: "440ms", fee: "$0.001" },
  { id: "ethereum", name: "Ethereum", latency: "490ms", fee: "$0.18" },
];

export default function RoadmapPage() {
  const [filter, setFilter] = useState<"all" | "shipped" | "next" | "future">("all");

  // Interactive Future Possibility 1: Dynamic Token-Metered AI Simulator
  const [presetIdx, setPresetIdx] = useState(1);
  const [aiPhase, setAiPhase] = useState<"idle" | "reserve" | "stream" | "settled">("idle");
  const [streamedText, setStreamedText] = useState("");

  // Interactive Future Possibility 2: Cross-Chain Top-Up Visualizer
  const [sourceChain, setSourceChain] = useState(SOURCE_CHAINS[0]);
  const [bridging, setBridging] = useState(false);
  const [bridgeDone, setBridgeDone] = useState(false);

  const activePreset = AI_PRESETS[presetIdx];
  const ceiling = 0.15;
  const released = Number((ceiling - activePreset.cost).toFixed(4));

  function runAiSimulation() {
    setAiPhase("reserve");
    setStreamedText("");
    setTimeout(() => {
      setAiPhase("stream");
      const full = activePreset.output;
      let i = 0;
      const interval = setInterval(() => {
        i += 4;
        setStreamedText(full.slice(0, i));
        if (i >= full.length) {
          clearInterval(interval);
          setAiPhase("settled");
        }
      }, 22);
    }, 450);
  }

  function runBridgeSimulation() {
    setBridging(true);
    setBridgeDone(false);
    setTimeout(() => {
      setBridging(false);
      setBridgeDone(true);
    }, 1050);
  }

  const visiblePhases =
    filter === "all" ? PHASES : PHASES.filter((p) => p.status === filter);

  return (
    <div className="arc-daylight-bg relative min-h-screen overflow-hidden text-slate-900">
      <div
        aria-hidden="true"
        className="animate-orb pointer-events-none fixed -left-24 top-12 h-[420px] w-[420px] rounded-full bg-sky-300/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="animate-orb-reverse pointer-events-none fixed -right-24 top-48 h-[440px] w-[440px] rounded-full bg-violet-300/25 blur-3xl"
      />
      <div aria-hidden="true" className="arc-light-grid pointer-events-none fixed inset-0 z-0" />

      <TopNav />

      <main className="relative z-10 mx-auto w-full max-w-[1440px] px-5 pb-28 pt-10 sm:px-8">
        {/* HERO HEADER */}
        <section className="animate-pop flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white/85 px-3.5 py-1 text-xs font-semibold text-blue-700 shadow-2xs">
              <Network className="h-3.5 w-3.5" />
              Technical Architecture &amp; Protocol Roadmap
            </div>
            <h1 className="prism-text mt-4 font-display text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              From pay-per-call links to autonomous agentic commerce.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
              Every milestone we’ve shipped on Arc Testnet—and the protocol upgrades
              unlocking fractional LLM compute, &lt;500ms cross-chain funding, and
              agent-to-agent settlement.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <a
              href={FIGJAM_ROADMAP_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-2xl border border-violet-200 bg-white/90 px-5 py-3 text-sm font-semibold text-violet-800 shadow-xs transition hover:-translate-y-0.5 hover:border-violet-400"
            >
              Open FigJam Diagram
              <ExternalLink className="h-4 w-4" />
            </a>
            <Link
              href="/create"
              className="btn-prism inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold"
            >
              Try Phase 0 Live
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        {/* INTERACTIVE FUTURE POSSIBILITIES LAB (2 LIVE MOTION GRAPHIC SIMULATORS) */}
        <section className="mt-12 grid gap-6 lg:grid-cols-12">
          {/* Simulator 1: Phase 2 Fractional AI / Token-Metered Call */}
          <MirrorCard tilt className="p-7 lg:col-span-7" glowColor="rgba(124, 58, 237, 0.14)">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
                  <Cpu className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-lg font-bold text-slate-900">
                      Future Preview: Pay-Per-Prompt AI &amp; Compute
                    </h2>
                    <span className="rounded-full bg-violet-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-violet-700">
                      Phase 2
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Wrap an LLM or GPU key — reserve a ceiling, stream tokens, bill exact usage.
                  </p>
                </div>
              </div>

              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1">
                {AI_PRESETS.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPresetIdx(idx);
                      setAiPhase("idle");
                      setStreamedText("");
                    }}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      presetIdx === idx
                        ? "bg-white text-violet-700 shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 3-Step Animated Settlement Meter */}
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <div
                className={`rounded-2xl border p-3.5 transition-all ${
                  aiPhase === "reserve"
                    ? "scale-[1.02] border-blue-400 bg-blue-50 shadow-sm"
                    : "border-slate-200 bg-white/90"
                }`}
              >
                <div className="font-mono text-[10px] font-bold uppercase text-slate-400">
                  1. Pre-Auth Ceiling
                </div>
                <div className="mt-1 font-display text-xl font-bold text-slate-900">
                  ${ceiling.toFixed(2)}
                </div>
                <div className="text-[11px] text-slate-500">Locked before prompt</div>
              </div>

              <div
                className={`rounded-2xl border p-3.5 transition-all ${
                  aiPhase === "stream"
                    ? "scale-[1.02] border-violet-400 bg-violet-50 shadow-sm"
                    : "border-slate-200 bg-white/90"
                }`}
              >
                <div className="font-mono text-[10px] font-bold uppercase text-slate-400">
                  2. Exact Token Bill
                </div>
                <div className="mt-1 font-display text-xl font-bold text-violet-700">
                  ${activePreset.cost.toFixed(4)}
                </div>
                <div className="text-[11px] text-slate-500">
                  {activePreset.tokens.toLocaleString()} tokens metered
                </div>
              </div>

              <div
                className={`rounded-2xl border p-3.5 transition-all ${
                  aiPhase === "settled"
                    ? "scale-[1.02] border-emerald-400 bg-emerald-50 shadow-sm"
                    : "border-slate-200 bg-white/90"
                }`}
              >
                <div className="font-mono text-[10px] font-bold uppercase text-slate-400">
                  3. Instant Release
                </div>
                <div className="mt-1 font-display text-xl font-bold text-emerald-700">
                  +${released.toFixed(4)}
                </div>
                <div className="text-[11px] text-slate-500">Returned to mandate</div>
              </div>
            </div>

            {/* Simulated Live Stream Output */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#0B1120] p-4 font-mono text-xs text-sky-100">
              <div className="min-h-[38px] flex-1">
                {streamedText ? (
                  <span>
                    {streamedText}
                    {aiPhase === "stream" && (
                      <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-sky-400 align-middle" />
                    )}
                  </span>
                ) : (
                  <span className="text-slate-400">
                    Click &ldquo;Simulate Token Call&rdquo; to preview dynamic post-call
                    token metering...
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={runAiSimulation}
                className="btn-prism inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 font-sans text-xs font-semibold"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Simulate Token Call
              </button>
            </div>
          </MirrorCard>

          {/* Simulator 2: Phase 1 Cross-Chain Circle Gateway Visualizer */}
          <MirrorCard tilt className="p-7 lg:col-span-5" glowColor="rgba(6, 182, 212, 0.16)">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-cyan-100 text-cyan-700">
                <Globe className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    Cross-Chain Top-Ups
                  </h2>
                  <span className="rounded-full bg-blue-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-blue-700">
                    Phase 1
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Fund Arc mandates from any chain via Circle Gateway in &lt;500ms.
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SOURCE_CHAINS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSourceChain(c);
                    setBridgeDone(false);
                  }}
                  className={`rounded-xl py-2 text-xs font-semibold transition ${
                    sourceChain.id === c.id
                      ? "bg-blue-600 text-white shadow-sm"
                      : "border border-slate-200 bg-white text-slate-700 hover:border-blue-300"
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>

            {/* Animated Optical Bridge Beam */}
            <div className="relative mt-6 overflow-hidden rounded-2xl border border-cyan-200/80 bg-gradient-to-r from-blue-50 via-white to-cyan-50 p-5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                <span>{sourceChain.name} USDC</span>
                <span className="font-mono text-[11px] text-blue-600">
                  Circle Gateway · {sourceChain.latency}
                </span>
                <span>Arc Vault</span>
              </div>

              <svg
                aria-hidden="true"
                className="mt-3 h-6 w-full"
                viewBox="0 0 400 24"
                preserveAspectRatio="none"
              >
                <line
                  x1="10"
                  y1="12"
                  x2="390"
                  y2="12"
                  stroke="rgba(37, 99, 235, 0.16)"
                  strokeWidth="2"
                  strokeDasharray="5 5"
                />
                <line
                  x1="10"
                  y1="12"
                  x2="390"
                  y2="12"
                  stroke="#0284c7"
                  strokeWidth="3"
                  strokeLinecap="round"
                  className="animate-beam"
                />
              </svg>

              {bridging && (
                <div className="pointer-events-none absolute inset-x-6 top-1/2 -translate-y-1/2">
                  <div className="animate-coin inline-flex items-center gap-1 rounded-full bg-cyan-600 px-3 py-1 font-mono text-[11px] font-bold text-white shadow-lg">
                    <Coins className="h-3 w-3" />
                    $5.00 USDC
                  </div>
                </div>
              )}

              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                <span>Est. source gas: {sourceChain.fee}</span>
                {bridgeDone && (
                  <span className="animate-pop inline-flex items-center gap-1 font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Credited on Arc!
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              disabled={bridging}
              onClick={runBridgeSimulation}
              className="btn-prism mt-5 flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-xs font-semibold disabled:opacity-50"
            >
              <Zap className="h-4 w-4" />
              {bridging
                ? `Bridging from ${sourceChain.name}...`
                : `Simulate ${sourceChain.name} → Arc Top-Up`}
            </button>
          </MirrorCard>
        </section>

        {/* PHASE FILTER PILLS */}
        <section className="mt-16">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
                Technical Execution Timeline
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Inspect shipped milestones and upcoming smart-contract &amp; gateway
                upgrades.
              </p>
            </div>

            <div className="inline-flex rounded-2xl border border-slate-200 bg-white/85 p-1 shadow-2xs backdrop-blur">
              {(
                [
                  { id: "all", label: "All Phases" },
                  { id: "shipped", label: "Shipped" },
                  { id: "next", label: "Next" },
                  { id: "future", label: "Future" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFilter(t.id)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                    filter === t.id
                      ? "bg-blue-600 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* VERTICAL OPTICAL TIMELINE */}
          <div className="relative mt-8 space-y-7 pl-6 sm:pl-10">
            {/* Glowing vertical optical track */}
            <div
              aria-hidden="true"
              className="absolute bottom-4 left-2.5 top-4 w-0.5 bg-gradient-to-b from-emerald-500 via-blue-500 to-violet-500 sm:left-4"
            />

            {visiblePhases.map((item) => (
              <div key={item.id} className="relative">
                {/* Pulsing timeline node */}
                <span className="absolute -left-[22px] top-7 flex h-4 w-4 items-center justify-center sm:-left-[32px]">
                  {item.status === "shipped" && (
                    <span className="animate-halo absolute inline-flex h-full w-full rounded-full bg-emerald-400" />
                  )}
                  <span
                    className={`relative inline-flex h-3.5 w-3.5 rounded-full ring-4 ring-white ${
                      item.status === "shipped"
                        ? "bg-emerald-500"
                        : item.status === "next"
                        ? "bg-blue-600"
                        : "bg-violet-500"
                    }`}
                  />
                </span>

                <MirrorCard className="p-6 sm:p-8">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-xs font-bold uppercase tracking-wider text-blue-700">
                          {item.phase} · {item.timeframe}
                        </span>
                        <span
                          className={`rounded-full px-3 py-0.5 text-[11px] font-bold ${
                            item.status === "shipped"
                              ? "bg-emerald-100 text-emerald-800"
                              : item.status === "next"
                              ? "bg-blue-100 text-blue-800"
                              : "bg-violet-100 text-violet-800"
                          }`}
                        >
                          {item.badge}
                        </span>
                      </div>
                      <h3 className="mt-2 font-display text-2xl font-bold text-slate-900">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-600">
                        {item.summary}
                      </p>
                    </div>
                  </div>

                  {/* Technical Spec Chips */}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {item.specs.map((spec) => (
                      <span
                        key={spec}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-medium text-slate-700"
                      >
                        {spec}
                      </span>
                    ))}
                  </div>

                  {/* Deliverable Cards */}
                  <div className="mt-5 grid gap-3.5 md:grid-cols-2">
                    {item.deliverables.map((d) => (
                      <div
                        key={d.title}
                        className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 transition hover:border-blue-200"
                      >
                        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                          {d.done ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                          ) : item.status === "next" ? (
                            <Radio className="h-4 w-4 shrink-0 text-blue-600" />
                          ) : (
                            <Layers className="h-4 w-4 shrink-0 text-violet-500" />
                          )}
                          <span>{d.title}</span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                          {d.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </MirrorCard>
              </div>
            ))}
          </div>
        </section>

        {/* BOTTOM CTA */}
        <section className="mt-20">
          <MirrorCard className="flex flex-wrap items-center justify-between gap-6 p-8">
            <div className="flex items-start gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-100 text-blue-700">
                <Bot className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-display text-2xl font-bold text-slate-900">
                  Phase 0 is live today on Arc Testnet.
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  Integrate your API in 2 minutes or explore the editable FigJam
                  architecture board.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/docs"
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition hover:border-blue-300"
              >
                <ShieldCheck className="h-4 w-4 text-blue-600" />
                Read Docs
              </Link>
              <Link
                href="/create"
                className="btn-prism inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-semibold"
              >
                Create a Paid Link
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </MirrorCard>
        </section>
      </main>
    </div>
  );
}
