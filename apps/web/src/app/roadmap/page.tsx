"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Globe,
  Layers,
  Play,
  Radio,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { SiteFooter } from "@/components/SiteFooter";
import { TopNav } from "@/components/TopNav";

const FIGJAM_ROADMAP_URL =
  "https://www.figma.com/board/fIjD3QYDiKaqb54VhBkS2z";

interface RoadmapPhase {
  id: string;
  phase: string;
  timeframe: string;
  title: string;
  status: "shipped" | "next" | "future";
  badge: string;
  summary: string;
  specs: string[];
  deliverables: Array<{ title: string; detail: string; done?: boolean }>;
}

const PHASES: RoadmapPhase[] = [
  {
    id: "phase-0",
    phase: "Phase 0",
    timeframe: "Shipped December 2026",
    title: "Audited vault, dual-mode gateway, and MCP core",
    status: "shipped",
    badge: "Live on Arc Testnet",
    summary:
      "End-to-end pay-per-call USDC escrow, automated two-step origin verification, and Streamable HTTP MCP tool billing running today.",
    specs: [
      "RecoilVault.sol (92 Foundry Tests)",
      "ERC-1271 + EIP-712",
      "Ownable2Step",
      "x402 + MCP 2.0",
      "Self-learning apiCatalog",
    ],
    deliverables: [
      {
        title: "RecoilVault.sol via Arc Studio",
        detail:
          "Deployed on Arc Testnet (5042002) with per-session price snapshotting, isolated per-tool spend caps, instant 0.5s buyer refunds, and atomic 95/5 creator-treasury split.",
        done: true,
      },
      {
        title: "Dual-mode verification (Edge Proxy + 0ms Direct JWT)",
        detail:
          "Mode B Hono proxy (/p/:slug) for zero-code onboarding alongside Mode A offline HS256 JWT and EIP-712 cumulative SpendVoucher settlement.",
        done: true,
      },
      {
        title: "Two-step Origin-Lock and key-in-URL support",
        detail:
          "Probe 1 fails closed on HTTP 200; Probe 2 confirms real JSON API payloads (blocking HTML webpages) and supports wrapping URL-keyed providers like Alchemy RPC.",
        done: true,
      },
      {
        title: "2xx-only metering and MCP discovery",
        detail:
          "4xx/5xx upstream failures bill $0.00 with HMAC-signed receipts; every endpoint auto-publishes OpenAPI 3.1, /mcp JSON-RPC, and /.well-known/mcp.json.",
        done: true,
      },
    ],
  },
  {
    id: "phase-1",
    phase: "Phase 1",
    timeframe: "Q1 2027 (Next 30 days)",
    title: "Cross-chain Circle Gateway and drop-in SDKs",
    status: "next",
    badge: "In design",
    summary:
      "Allow agents and builders on any major chain to fund a Recoil spending cap on Arc in under half a second.",
    specs: [
      "Circle Gateway / CCTP",
      "<500ms cross-chain top-up",
      "@recoil/next & FastAPI SDK",
      "Circle Agent Wallets",
    ],
    deliverables: [
      {
        title: "Cross-chain USDC top-ups via Circle Gateway",
        detail:
          "Deposit USDC from Base, Arbitrum, Ethereum, or Solana directly into a RecoilVault session on Arc in <500ms without manual bridging.",
      },
      {
        title: "One-line Direct Mode middleware SDKs",
        detail:
          "Publish @recoil/next, @recoil/express, and recoil-fastapi with built-in 0ms JWT verification, replay protection, and automated background voucher batching.",
      },
      {
        title: "Autonomous x402 agent wallet handshake",
        detail:
          "Native Circle Agent Wallet adapter that reads HTTP 402 X-402-* headers, opens a bounded mandate on Arc, and retries the API or MCP call automatically.",
      },
    ],
  },
  {
    id: "phase-2",
    phase: "Phase 2",
    timeframe: "Q2 2027 (60–90 days)",
    title: "Variable token metering and fractional compute",
    status: "future",
    badge: "Planned",
    summary:
      "Support pay-per-prompt access to LLMs, GPU inference, and enterprise quotas—billing exact sub-cent token usage instead of flat per-call fees.",
    specs: [
      "Pre-auth ceiling + delta release",
      "usage.total_tokens metering",
      "Metered SSE streaming",
      "Master vault sub-mandates",
    ],
    deliverables: [
      {
        title: "Dynamic token and compute metering",
        detail:
          "Reserve a max per-request ceiling (such as $0.15) before forwarding, parse usage.total_tokens from the 200 OK payload, settle exact cost, and release the remainder.",
      },
      {
        title: "Metered SSE and streaming AI responses",
        detail:
          "Stream text/event-stream LLM chunks while counting output tokens in flight and signing the final receipt on stream close.",
      },
      {
        title: "Master vault with multi-tool sub-mandates",
        detail:
          "Fund $10.00 USDC once into a personal Master Vault and issue isolated $1.00 or $2.00 sub-keys across multiple APIs without signing per link.",
      },
    ],
  },
  {
    id: "phase-3",
    phase: "Phase 3",
    timeframe: "Q3–Q4 2027 (Scale)",
    title: "Arc Mainnet and autonomous agent-to-agent commerce",
    status: "future",
    badge: "Planned",
    summary:
      "Establish Recoil as the verifiable settlement and uptime ledger for regional data feeds and agent-to-agent tool markets.",
    specs: [
      "Arc Mainnet launch",
      "On-chain 2xx SLA index",
      "Curated regional data vertical",
      "A2A sub-contracting",
    ],
    deliverables: [
      {
        title: "Verifiable on-chain 2xx reliability index",
        detail:
          "Aggregate signed call receipts into a tamper-proof uptime and latency record per endpoint so AI agents route to reliable providers.",
      },
      {
        title: "Opt-in curated vertical directory",
        detail:
          "List regional and specialized API verticals (African FX/NIP/logistics, LatAm payment rails, domain models) underserved by card processors.",
      },
      {
        title: "Agent-to-agent (A2A) sub-contracting",
        detail:
          "Allow an AI agent with a $5.00 task mandate to hire and pay specialized third-party sub-agents $0.05 per sub-task on Arc Mainnet.",
      },
    ],
  },
];

const AI_PRESETS = [
  {
    id: "short",
    label: "Quick prompt",
    tokens: 320,
    cost: 0.0048,
    output:
      "Verified FX spread: USDC-NGN parallel ask is 1,635.72 (+3.2% over official mid).",
  },
  {
    id: "medium",
    label: "UI component",
    tokens: 1650,
    cost: 0.0248,
    output:
      "Generated responsive SettlementLedger.tsx with tabular figures and WCAG AA contrast.",
  },
  {
    id: "long",
    label: "Contract audit",
    tokens: 4800,
    cost: 0.072,
    output:
      "Completed static and invariant review: 0 critical, 0 high. Confirmed CEI pattern and EIP-712 nonce monotonicity.",
  },
];

const SOURCE_CHAINS = [
  { id: "base", name: "Base", latency: "380ms", fee: "$0.002" },
  { id: "arbitrum", name: "Arbitrum", latency: "410ms", fee: "$0.004" },
  { id: "solana", name: "Solana", latency: "440ms", fee: "$0.001" },
  { id: "ethereum", name: "Ethereum", latency: "490ms", fee: "$0.18" },
];

export default function RoadmapPage() {
  const [filter, setFilter] = useState<"all" | "shipped" | "next" | "future">(
    "all"
  );

  const [presetIdx, setPresetIdx] = useState(1);
  const [aiPhase, setAiPhase] = useState<
    "idle" | "reserve" | "stream" | "settled"
  >("idle");
  const [streamedText, setStreamedText] = useState("");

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
    }, 350);
  }

  function runBridgeSimulation() {
    setBridging(true);
    setBridgeDone(false);
    setTimeout(() => {
      setBridging(false);
      setBridgeDone(true);
    }, 650);
  }

  const visiblePhases =
    filter === "all" ? PHASES : PHASES.filter((p) => p.status === filter);

  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <TopNav />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-10 sm:px-8 sm:py-14">
        {/* Header */}
        <section className="animate-settle flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-[65ch]">
            <h1 className="font-display text-4xl font-semibold leading-[1.08] tracking-[-0.025em] text-ink sm:text-5xl">
              Protocol roadmap and technical architecture
            </h1>
            <p className="mt-4 text-lg leading-relaxed text-ink-muted">
              What is live today on Arc Testnet alongside upcoming upgrades for
              cross-chain top-ups and token-metered AI billing.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <a
              href={FIGJAM_ROADMAP_URL}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary text-sm"
            >
              Open FigJam diagram
              <ExternalLink className="h-4 w-4" strokeWidth={1.75} />
            </a>
            <Link href="/create" className="btn-primary text-sm">
              Try Phase 0 live
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </Link>
          </div>
        </section>

        {/* Interactive Previews */}
        <section className="mt-12 grid gap-6 lg:grid-cols-12">
          {/* Simulator 1: Phase 2 Token Metering */}
          <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-6 sm:p-8 lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-line bg-surface-subtle text-ink">
                  <Cpu className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-semibold text-ink">
                      Pay-per-prompt AI metering
                    </h2>
                    <span className="rounded-[var(--radius-sm)] bg-surface-subtle px-2 py-0.5 font-mono text-xs font-semibold text-ink-muted">
                      Phase 2 preview
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    Reserve a ceiling, stream tokens, and settle exact usage.
                  </p>
                </div>
              </div>

              <div
                role="group"
                aria-label="Prompt size preset"
                className="inline-flex rounded-[var(--radius-md)] border border-line-control bg-surface-subtle p-1"
              >
                {AI_PRESETS.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={presetIdx === idx}
                    onClick={() => {
                      setPresetIdx(idx);
                      setAiPhase("idle");
                      setStreamedText("");
                    }}
                    className={`min-h-[36px] rounded-[var(--radius-sm)] px-3 text-xs font-semibold transition-colors duration-150 ${
                      presetIdx === idx
                        ? "bg-surface text-ink"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <dl className="mt-6 grid gap-3 sm:grid-cols-3">
              <div
                className={`rounded-[var(--radius-md)] border p-4 transition-colors duration-150 ${
                  aiPhase === "reserve"
                    ? "border-accent bg-accent-soft"
                    : "border-line bg-surface-subtle"
                }`}
              >
                <dt className="text-xs font-semibold text-ink-muted">
                  Pre-auth ceiling
                </dt>
                <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">
                  ${ceiling.toFixed(2)}
                </dd>
                <div className="mt-0.5 text-xs text-ink-muted">
                  Locked before prompt
                </div>
              </div>

              <div
                className={`rounded-[var(--radius-md)] border p-4 transition-colors duration-150 ${
                  aiPhase === "stream"
                    ? "border-accent bg-accent-soft"
                    : "border-line bg-surface-subtle"
                }`}
              >
                <dt className="text-xs font-semibold text-ink-muted">
                  Exact token bill
                </dt>
                <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">
                  ${activePreset.cost.toFixed(4)}
                </dd>
                <div className="mt-0.5 font-mono text-xs tabular-nums text-ink-muted">
                  {activePreset.tokens.toLocaleString()} tokens
                </div>
              </div>

              <div
                className={`rounded-[var(--radius-md)] border p-4 transition-colors duration-150 ${
                  aiPhase === "settled"
                    ? "border-success/40 bg-success-soft"
                    : "border-line bg-surface-subtle"
                }`}
              >
                <dt className="text-xs font-semibold text-ink-muted">
                  Released to mandate
                </dt>
                <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-success">
                  +${released.toFixed(4)}
                </dd>
                <div className="mt-0.5 text-xs text-ink-muted">
                  Returned immediately
                </div>
              </div>
            </dl>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-md)] border border-code-line bg-code-bg p-4 font-mono text-xs text-code-text">
              <div className="min-h-[40px] flex-1 leading-relaxed">
                {streamedText ? (
                  <span>{streamedText}</span>
                ) : (
                  <span className="text-code-muted">
                    Select Simulate token call to preview dynamic post-call
                    token settlement.
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={runAiSimulation}
                className="btn-primary shrink-0 font-sans text-xs"
              >
                <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
                Simulate token call
              </button>
            </div>
          </div>

          {/* Simulator 2: Phase 1 Cross-Chain Top-Up */}
          <div className="flex flex-col justify-between rounded-[var(--radius-lg)] border border-line bg-surface p-6 sm:p-8 lg:col-span-5">
            <div>
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-line bg-surface-subtle text-ink">
                  <Globe className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-semibold text-ink">
                      Cross-chain top-ups
                    </h2>
                    <span className="rounded-[var(--radius-sm)] bg-accent-soft px-2 py-0.5 font-mono text-xs font-semibold text-accent-hover">
                      Phase 1 preview
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    Fund Arc mandates from any chain via Circle Gateway.
                  </p>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {SOURCE_CHAINS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={sourceChain.id === c.id}
                    onClick={() => {
                      setSourceChain(c);
                      setBridgeDone(false);
                    }}
                    className={`min-h-[44px] rounded-[var(--radius-md)] border text-xs font-semibold transition-colors duration-150 ${
                      sourceChain.id === c.id
                        ? "border-accent bg-accent text-white"
                        : "border-line-control bg-surface text-ink hover:bg-surface-subtle"
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>

              <dl className="mt-5 divide-y divide-line rounded-[var(--radius-md)] border border-line bg-surface-subtle px-4">
                <div className="flex items-center justify-between py-3 text-xs">
                  <dt className="text-ink-muted">Route</dt>
                  <dd className="font-mono font-semibold text-ink">
                    {sourceChain.name} USDC → Circle Gateway → Arc Vault
                  </dd>
                </div>
                <div className="flex items-center justify-between py-3 text-xs">
                  <dt className="text-ink-muted">Settlement latency</dt>
                  <dd className="font-mono font-semibold tabular-nums text-ink">
                    {sourceChain.latency}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-3 text-xs">
                  <dt className="text-ink-muted">Estimated source gas</dt>
                  <dd className="font-mono font-semibold tabular-nums text-ink">
                    {sourceChain.fee}
                  </dd>
                </div>
                {bridgeDone && (
                  <div className="flex items-center justify-between py-3 text-xs">
                    <dt className="text-ink-muted">Status</dt>
                    <dd className="inline-flex items-center gap-1.5 font-semibold text-success">
                      <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
                      $5.00 credited on Arc
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            <button
              type="button"
              disabled={bridging}
              onClick={runBridgeSimulation}
              className="btn-primary mt-5 w-full text-xs"
            >
              <Zap className="h-4 w-4" strokeWidth={1.75} />
              {bridging
                ? `Settling from ${sourceChain.name}…`
                : `Simulate ${sourceChain.name} top-up`}
            </button>
          </div>
        </section>

        {/* Filterable Milestone Ledger */}
        <section className="mt-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                Execution timeline
              </h2>
              <p className="mt-1 text-base text-ink-muted">
                Shipped contracts and upcoming gateway releases.
              </p>
            </div>

            <div
              role="group"
              aria-label="Filter phases"
              className="inline-flex flex-wrap rounded-[var(--radius-md)] border border-line-control bg-surface p-1"
            >
              {(
                [
                  { id: "all", label: "All phases" },
                  { id: "shipped", label: "Shipped" },
                  { id: "next", label: "Next" },
                  { id: "future", label: "Planned" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={filter === t.id}
                  onClick={() => setFilter(t.id)}
                  className={`min-h-[40px] rounded-[var(--radius-sm)] px-3.5 text-xs font-semibold transition-colors duration-150 ${
                    filter === t.id
                      ? "bg-accent text-white"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-8 space-y-6">
            {visiblePhases.map((item) => (
              <article
                key={item.id}
                className="rounded-[var(--radius-lg)] border border-line bg-surface p-6 sm:p-8"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="max-w-[65ch]">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono text-xs font-semibold text-ink-muted">
                        {item.phase}
                      </span>
                      <span className="text-xs text-ink-muted">
                        {item.timeframe}
                      </span>
                      <span
                        className={`rounded-[var(--radius-sm)] px-2.5 py-0.5 text-xs font-semibold ${
                          item.status === "shipped"
                            ? "bg-success-soft text-success"
                            : item.status === "next"
                            ? "bg-accent-soft text-accent-hover"
                            : "bg-surface-subtle text-ink-muted"
                        }`}
                      >
                        {item.badge}
                      </span>
                    </div>
                    <h3 className="mt-2 font-display text-2xl font-semibold text-ink">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                      {item.summary}
                    </p>
                  </div>
                </div>

                {/* Spec tags */}
                <ul className="mt-5 flex flex-wrap gap-2">
                  {item.specs.map((spec) => (
                    <li
                      key={spec}
                      className="rounded-[var(--radius-sm)] border border-line bg-surface-subtle px-2.5 py-1 font-mono text-xs text-ink"
                    >
                      {spec}
                    </li>
                  ))}
                </ul>

                {/* Deliverables */}
                <div className="mt-6 grid gap-4 md:grid-cols-2">
                  {item.deliverables.map((d) => (
                    <div
                      key={d.title}
                      className="rounded-[var(--radius-md)] border border-line bg-surface-subtle p-4"
                    >
                      <div className="flex items-start gap-2 text-sm font-semibold text-ink">
                        {d.done ? (
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-success"
                            strokeWidth={1.75}
                          />
                        ) : item.status === "next" ? (
                          <Radio
                            className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                            strokeWidth={1.75}
                          />
                        ) : (
                          <Layers
                            className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted"
                            strokeWidth={1.75}
                          />
                        )}
                        <span>{d.title}</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                        {d.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="mt-16">
          <div className="flex flex-wrap items-center justify-between gap-6 rounded-[var(--radius-lg)] border border-line bg-surface p-8">
            <div className="max-w-[56ch]">
              <h2 className="font-display text-2xl font-semibold text-ink">
                Phase 0 is running on Arc Testnet
              </h2>
              <p className="mt-1.5 text-base text-ink-muted">
                Read the 2-minute integration guide or publish an endpoint on
                /create.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/docs" className="btn-secondary text-sm">
                <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
                Read docs
              </Link>
              <Link href="/create" className="btn-primary text-sm">
                Create a paid link
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
