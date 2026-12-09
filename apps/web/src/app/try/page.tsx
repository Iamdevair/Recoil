"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Bot,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import {
  formatUsdc,
  parseUsdc,
  type CallReceipt,
  type EndpointRecord,
  type SessionMandate,
} from "@recoil/shared";
import { MirrorCard } from "@/components/MirrorCard";
import { TopNav } from "@/components/TopNav";
import { useWallet } from "@/components/WalletProvider";
import {
  GATEWAY_URL,
  approveAndCreateOnChainSession,
  getExplorerTxUrl,
  refundSessionOnChain,
} from "@/lib/arc";

function randomBytes32(): `0x${string}` {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

interface QuotePayload {
  pair?: string;
  officialMidRate?: number;
  parallelP2pBid?: number;
  parallelP2pAsk?: number;
  spreadBps?: number;
  error?: string;
}

export default function TryAndPayPage() {
  const { walletAddress, refreshBalances } = useWallet();
  const [endpoints, setEndpoints] = useState<Omit<EndpointRecord, "originSecret">[]>([]);
  const [sessions, setSessions] = useState<SessionMandate[]>([]);
  const [receipts, setReceipts] = useState<CallReceipt[]>([]);
  const [gatewayOnline, setGatewayOnline] = useState(true);

  const [selectedSlug, setSelectedSlug] = useState("ngn-fx-rates");
  const [budgetUsd, setBudgetUsd] = useState("1.00");
  const [pair, setPair] = useState("USDC-NGN");
  const [customInput, setCustomInput] = useState("");
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [stepLabel, setStepLabel] = useState<string | null>(null);
  const [coinAnimating, setCoinAnimating] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const [agentModalOpen, setAgentModalOpen] = useState(false);
  const [copiedAgent, setCopiedAgent] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<{
    title: string;
    status: number;
    paid: string;
    quote?: QuotePayload;
    raw: unknown;
  } | null>(null);

  const DEMO_BUYER = "0x1111111111111111111111111111111111111111";

  const refreshData = useCallback(async () => {
    try {
      // Strict isolation:
      // - Wallet connected -> ONLY this wallet's links, budgets, and activity
      // - Disconnected     -> ONLY demo links, demo budgets, and demo activity
      const epUrl = walletAddress
        ? `${GATEWAY_URL}/api/endpoints?creator=${encodeURIComponent(walletAddress)}`
        : `${GATEWAY_URL}/api/endpoints?demoOnly=true`;
      const buyerAddr = walletAddress ?? DEMO_BUYER;
      const buyerQuery = `?buyer=${encodeURIComponent(buyerAddr)}`;

      const [epRes, sessRes, rcptRes] = await Promise.all([
        fetch(epUrl),
        fetch(`${GATEWAY_URL}/api/sessions${buyerQuery}`),
        fetch(`${GATEWAY_URL}/api/receipts${buyerQuery}`),
      ]);
      if (epRes.ok) {
        const j = (await epRes.json()) as {
          endpoints: Omit<EndpointRecord, "originSecret">[];
        };
        setEndpoints(j.endpoints);
        setGatewayOnline(true);
        setSelectedSlug((prev) => {
          if (prev && j.endpoints.some((e) => e.slug === prev)) return prev;
          return j.endpoints[0]?.slug ?? "";
        });
      }
      if (sessRes.ok) {
        const j = (await sessRes.json()) as { sessions: SessionMandate[] };
        setSessions(j.sessions);
      }
      if (rcptRes.ok) {
        const j = (await rcptRes.json()) as { receipts: CallReceipt[] };
        setReceipts(j.receipts);
      }
    } catch {
      setGatewayOnline(false);
    }

    if (walletAddress) {
      await refreshBalances();
    }
  }, [walletAddress, refreshBalances]);

  useEffect(() => {
    setActiveSessionId(null);
    setLastResult(null);
    setNotice(null);
  }, [walletAddress]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const q = new URLSearchParams(window.location.search).get("link");
      if (q) setSelectedSlug(q);
    }
    void refreshData();
  }, [refreshData]);

  const activeSession =
    sessions.find((s) => s.sessionId === activeSessionId) ??
    sessions.find((s) => !s.closed && s.endpointSlug === selectedSlug) ??
    sessions.find((s) => !s.closed) ??
    null;

  const selectedEndpoint =
    endpoints.find((e) => e.slug === selectedSlug) ?? endpoints[0] ?? null;

  // Auto-prefill creator's sampleInput (or friendly RPC default) whenever the selected link changes!
  useEffect(() => {
    if (selectedEndpoint?.sampleInput) {
      setCustomInput(selectedEndpoint.sampleInput);
    } else if (
      selectedEndpoint?.originUrl &&
      /alchemy\.com|infura\.io|rpc\./i.test(selectedEndpoint.originUrl)
    ) {
      setCustomInput('{"jsonrpc":"2.0","id":1,"method":"eth_blockNumber","params":[]}');
    } else {
      setCustomInput("");
    }
  }, [selectedEndpoint?.slug, selectedEndpoint?.sampleInput, selectedEndpoint?.originUrl]);

  async function startBudget(useWallet: boolean) {
    if (!selectedEndpoint) return;
    setStepLabel(
      useWallet ? "Confirming USDC deposit in wallet..." : "Setting up your budget..."
    );
    setNotice(null);
    try {
      const maxSpendRaw = parseUsdc(budgetUsd);
      const sessionId = randomBytes32();
      const expiresAt = Math.floor(Date.now() / 1000) + 86_400;
      let onChainTxHash: `0x${string}` | undefined;

      if (useWallet && walletAddress) {
        onChainTxHash = await approveAndCreateOnChainSession({
          account: walletAddress,
          sessionId,
          endpointId: selectedEndpoint.endpointId,
          maxSpendUsdc: maxSpendRaw,
          expiresAt: BigInt(expiresAt),
        });
      }

      const res = await fetch(`${GATEWAY_URL}/api/sessions`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          sessionId,
          endpointSlug: selectedEndpoint.slug,
          buyer: walletAddress ?? "0x1111111111111111111111111111111111111111",
          maxSpendUsdc: maxSpendRaw.toString(),
          expiresAt,
          onChainTxHash,
        }),
      });
      const data = (await res.json()) as { session?: SessionMandate; error?: string };
      if (!res.ok || !data.session) throw new Error(data.error ?? "Could not start budget");

      setActiveSessionId(data.session.sessionId);
      setNotice(
        onChainTxHash
          ? `Funded $${budgetUsd} on Arc Testnet! Your balance updated above.`
          : `Ready! You now have a $${budgetUsd} spending limit for ${selectedEndpoint.name}.`
      );
      await refreshData();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not start budget");
    } finally {
      setStepLabel(null);
    }
  }

  function triggerCoinPulse() {
    setCoinAnimating(true);
    setTimeout(() => setCoinAnimating(false), 1000);
  }

  const isFxDemo =
    selectedEndpoint?.slug === "ngn-fx-rates" ||
    selectedEndpoint?.originUrl?.includes("/mock-origin/fx-rates");

  const isRpcEndpoint =
    Boolean(selectedEndpoint?.sampleInput?.includes('"jsonrpc"')) ||
    Boolean(selectedEndpoint?.originUrl && /alchemy\.com|infura\.io|rpc\./i.test(selectedEndpoint.originUrl));

  async function callPaidLink(withoutPaying = false) {
    const slug = activeSession?.endpointSlug ?? selectedSlug;
    const ep = endpoints.find((e) => e.slug === slug) ?? selectedEndpoint;
    const method = ep?.method ?? "GET";
    const queryStr = isFxDemo
      ? `?pair=${encodeURIComponent(pair)}`
      : method === "GET" && customInput.trim()
      ? `?${customInput.trim().replace(/^\?/, "")}`
      : "";

    setStepLabel("Calling link...");
    setNotice(null);
    try {
      const res = await fetch(`${GATEWAY_URL}/p/${slug}${queryStr}`, {
        method,
        headers: {
          ...(!withoutPaying && activeSession
            ? { Authorization: `Bearer ${activeSession.subKey}` }
            : {}),
          ...(method === "POST" ? { "content-type": "application/json" } : {}),
        },
        ...(method === "POST" ? { body: customInput.trim() || "{}" } : {}),
      });
      const text = await res.text();
      let data: unknown = text;
      try {
        data = JSON.parse(text);
      } catch {
        // plain text response
      }
      if (res.ok) triggerCoinPulse();
      setLastResult({
        title: withoutPaying ? "Tried Without Paying" : "Paid Link Call",
        status: res.status,
        paid: formatUsdc(res.headers.get("x-recoil-cost-usdc") ?? "0"),
        quote:
          data && typeof data === "object" && !Array.isArray(data)
            ? (data as QuotePayload)
            : undefined,
        raw: data,
      });
      await refreshData();
    } catch {
      setNotice("Could not reach gateway — make sure it is running.");
    } finally {
      setStepLabel(null);
    }
  }

  async function callAsAiAssistant() {
    if (!activeSession) return;
    setStepLabel("Running AI Assistant tool...");
    setNotice(null);
    try {
      const res = await fetch(`${GATEWAY_URL}/mcp`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: `Bearer ${activeSession.subKey}`,
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: Date.now(),
          method: "tools/call",
          params: {
            name: activeSession.endpointSlug,
            arguments: { pair },
          },
        }),
      });
      const rpc = (await res.json()) as {
        result?: {
          _meta?: { httpStatus?: number; costUsdc?: string };
          content?: Array<{ text: string }>;
        };
      };
      const status = rpc.result?._meta?.httpStatus ?? res.status;
      if (status >= 200 && status < 300) triggerCoinPulse();
      let parsedQuote: QuotePayload | undefined;
      try {
        if (rpc.result?.content?.[0]?.text) {
          parsedQuote = JSON.parse(rpc.result.content[0].text) as QuotePayload;
        }
      } catch {
        // non-JSON text
      }
      setLastResult({
        title: "AI Assistant Call (MCP)",
        status,
        paid: formatUsdc(rpc.result?._meta?.costUsdc ?? "0"),
        quote: parsedQuote,
        raw: rpc,
      });
      await refreshData();
    } catch {
      setNotice("AI assistant call failed.");
    } finally {
      setStepLabel(null);
    }
  }

  async function handleRefund() {
    if (!activeSession) return;
    setStepLabel("Returning unused funds...");
    setNotice(null);
    try {
      if (walletAddress && activeSession.onChainTxHash) {
        await refundSessionOnChain({
          account: walletAddress,
          sessionId: activeSession.sessionId,
        });
      }
      const res = await fetch(
        `${GATEWAY_URL}/api/sessions/${activeSession.sessionId}/refund`,
        { method: "POST" }
      );
      const data = (await res.json()) as { refundedUsdc?: string };
      setNotice(
        `Returned $${formatUsdc(data.refundedUsdc ?? "0")} of unused budget instantly!`
      );
      await refreshData();
    } catch {
      setNotice("Refund failed.");
    } finally {
      setStepLabel(null);
    }
  }

  const busy = stepLabel !== null;
  const maxRaw = activeSession ? BigInt(activeSession.maxSpendUsdc) : 1_000_000n;
  const spentRaw = activeSession ? BigInt(activeSession.spentUsdc) : 0n;
  const remainingRaw = activeSession ? maxRaw - spentRaw : 0n;
  const remainingPct = activeSession
    ? Math.max(0, Math.min(100, Number((remainingRaw * 100n) / (maxRaw || 1n))))
    : 0;
  const ringCircumference = 2 * Math.PI * 44;
  const ringOffset = ringCircumference * (1 - remainingPct / 100);

  const agentConfigJson = activeSession
    ? JSON.stringify(
        {
          mcpServers: {
            recoil: {
              url: `${GATEWAY_URL}/mcp`,
              headers: {
                Authorization: `Bearer ${activeSession.subKey}`,
              },
            },
          },
        },
        null,
        2
      )
    : "";

  function copyAgentConfig() {
    navigator.clipboard?.writeText(agentConfigJson);
    setCopiedAgent(true);
    setTimeout(() => setCopiedAgent(false), 1800);
  }

  return (
    <div className="arc-daylight-bg relative min-h-screen overflow-hidden text-slate-900">
      <div
        aria-hidden="true"
        className="animate-orb pointer-events-none fixed -left-24 top-16 h-96 w-96 rounded-full bg-cyan-300/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="animate-orb-reverse pointer-events-none fixed -right-24 bottom-12 h-96 w-96 rounded-full bg-blue-300/30 blur-3xl"
      />
      <div aria-hidden="true" className="arc-light-grid pointer-events-none fixed inset-0 z-0" />

      <TopNav />

      <main className="relative z-10 mx-auto w-full max-w-[1440px] px-5 py-8 sm:px-8">
        {!gatewayOnline && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-sm text-amber-900">
            Local service isn’t running yet. Start it with{" "}
            <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
              npm run dev:gateway
            </code>{" "}
            to call paid links live.
          </div>
        )}

        {/* Full-Width 12-Column Split Workspace */}
        <div className="grid items-start gap-7 lg:grid-cols-12">
          {/* LEFT COLUMN (5 cols): Marketplace Picker + Personal Budget */}
          <div className="space-y-6 lg:col-span-5">
            <MirrorCard className="animate-pop p-7">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900">
                    {walletAddress ? "Your Paid Links" : "Try & Pay (Demo)"}
                  </h1>
                  <p className="mt-1 text-xs text-slate-500">
                    {walletAddress
                      ? "Fund a spending limit from your wallet and test your published links live."
                      : "Try the interactive demo link, or connect your wallet to manage your own links."}
                  </p>
                </div>
              </div>

              {/* Step 1: Scoped Link Picker */}
              <div className="mt-5">
                <div className="text-xs font-semibold text-slate-700">
                  1. Choose a link ({endpoints.length})
                </div>
                {endpoints.length === 0 ? (
                  <div className="mt-2 rounded-2xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                    No links found for this wallet yet. Create one on{" "}
                    <a href="/create" className="font-semibold text-blue-600 underline">
                      Create a Paid Link
                    </a>
                    .
                  </div>
                ) : (
                  <div className="mt-2 max-h-60 space-y-2 overflow-y-auto pr-1">
                    {endpoints.map((ep) => (
                      <button
                        key={ep.slug}
                        type="button"
                        onClick={() => setSelectedSlug(ep.slug)}
                        className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition ${
                          selectedSlug === ep.slug
                            ? "border-blue-500 bg-blue-50/80 shadow-xs"
                            : "border-slate-200 bg-white hover:border-blue-200"
                        }`}
                      >
                        <div>
                          <div className="text-sm font-bold text-slate-900">{ep.name}</div>
                          <div className="font-mono text-[11px] text-slate-500">
                            /p/{ep.slug}
                          </div>
                        </div>
                        <span className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-bold text-blue-700">
                          ${formatUsdc(ep.pricePerCallUsdc)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Step 2: Friendly Budget Picker */}
              <div className="mt-5">
                <div className="text-xs font-semibold text-slate-700">
                  2. Set your spending limit
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {["0.50", "1.00", "5.00"].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setBudgetUsd(amt)}
                      className={`rounded-xl py-2.5 text-sm font-bold transition ${
                        budgetUsd === amt
                          ? "bg-blue-600 text-white shadow-sm"
                          : "border border-slate-200 bg-white text-slate-700 hover:border-blue-300"
                      }`}
                    >
                      ${amt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-5 flex flex-col gap-2.5">
                {walletAddress ? (
                  <button
                    type="button"
                    disabled={busy || !selectedEndpoint}
                    onClick={() => startBudget(true)}
                    className="btn-prism inline-flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-semibold disabled:opacity-50"
                  >
                    <Wallet className="h-4 w-4" />
                    {stepLabel ?? `Fund $${budgetUsd} from Wallet`}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy || !selectedEndpoint}
                    onClick={() => startBudget(false)}
                    className="btn-prism inline-flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-semibold disabled:opacity-50"
                  >
                    <Sparkles className="h-4 w-4" />
                    {stepLabel ?? `Start with $${budgetUsd} Demo Budget`}
                  </button>
                )}
              </div>

              {notice && (
                <div className="animate-pop mt-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-medium text-blue-900">
                  {notice}
                </div>
              )}
            </MirrorCard>

            {/* Animated Circular Budget Ring + Connect AI Agent Trigger */}
            {activeSession && (
              <MirrorCard className="animate-pop p-6">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="relative flex h-24 w-24 items-center justify-center">
                      <svg className="h-24 w-24 -rotate-90" viewBox="0 0 100 100">
                        <circle
                          cx="50"
                          cy="50"
                          r="44"
                          fill="none"
                          stroke="#e2e8f0"
                          strokeWidth="8"
                        />
                        <circle
                          cx="50"
                          cy="50"
                          r="44"
                          fill="none"
                          stroke="#2563eb"
                          strokeWidth="8"
                          strokeLinecap="round"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringOffset}
                          className="transition-all duration-500"
                        />
                      </svg>
                      <div className="absolute text-center">
                        <div className="font-display text-sm font-bold text-slate-900">
                          {remainingPct}%
                        </div>
                        <div className="text-[10px] text-slate-500">left</div>
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-medium text-slate-500">
                        Your Remaining Budget
                      </div>
                      <div className="font-display text-2xl font-bold text-slate-900">
                        ${formatUsdc(remainingRaw)}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {activeSession.callsCount} paid{" "}
                        {activeSession.callsCount === 1 ? "call" : "calls"} made
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      disabled={busy || activeSession.closed}
                      onClick={handleRefund}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800 disabled:opacity-40"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Refund Unused
                    </button>
                    <button
                      type="button"
                      onClick={() => setAgentModalOpen(true)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                    >
                      <Bot className="h-3.5 w-3.5" />
                      Connect AI Agent
                    </button>
                  </div>
                </div>
              </MirrorCard>
            )}
          </div>

          {/* RIGHT COLUMN (7 cols): Live Call & Pay Stage + Personal Activity Feed */}
          <div className="space-y-6 lg:col-span-7">
            <MirrorCard tilt className="p-7" glowColor="rgba(37, 99, 235, 0.14)">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-bold text-slate-900">
                    Call &amp; Pay Live
                  </h2>
                  <p className="text-xs text-slate-500">
                    Each successful call pays automatically and shows live data right below.
                  </p>
                </div>

                {isFxDemo ? (
                  <select
                    value={pair}
                    onChange={(e) => setPair(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500"
                  >
                    <option value="USDC-NGN">Nigeria (NGN)</option>
                    <option value="USDC-KES">Kenya (KES)</option>
                    <option value="USDC-GHS">Ghana (GHS)</option>
                    <option value="USDC-ZAR">South Africa (ZAR)</option>
                  </select>
                ) : isRpcEndpoint ? (
                  <select
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500"
                  >
                    <option
                      value='{"jsonrpc":"2.0","id":1,"method":"eth_blockNumber","params":[]}'
                    >
                      Action: Get Latest Block
                    </option>
                    <option
                      value='{"jsonrpc":"2.0","id":1,"method":"eth_gasPrice","params":[]}'
                    >
                      Action: Get Current Gas Price
                    </option>
                    <option
                      value='{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}'
                    >
                      Action: Get Network Chain ID
                    </option>
                  </select>
                ) : (
                  <div className="flex flex-col items-end">
                    <input
                      value={customInput}
                      onChange={(e) => setCustomInput(e.target.value)}
                      placeholder={
                        selectedEndpoint?.method === "POST"
                          ? 'Optional JSON body, e.g. {"city":"Lagos"}'
                          : "Optional params, e.g. city=Lagos"
                      }
                      className="w-72 rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-mono text-xs text-slate-800 outline-none focus:border-blue-500"
                    />
                    {selectedEndpoint?.sampleInput && (
                      <span className="mt-1 text-[10px] text-blue-600">
                        Pre-filled example from creator — edit freely
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Animated Payment Flow Strip */}
              <div className="relative mt-6 overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50/80 via-white to-cyan-50/80 px-5 py-4">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                  <span>Your Budget</span>
                  <span className="text-blue-600">Recoil Instant Pay</span>
                  <span>{selectedEndpoint?.name ?? "Live Data"}</span>
                </div>
                <div className="relative mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-blue-100">
                  <div className="h-full w-1/3 animate-pulse rounded-full bg-gradient-to-r from-blue-600 to-cyan-400" />
                </div>
                {coinAnimating && (
                  <div className="pointer-events-none absolute inset-x-8 top-1/2 -translate-y-1/2">
                    <div className="animate-coin inline-flex items-center gap-1 rounded-full bg-blue-600 px-3 py-1 text-xs font-bold text-white shadow-lg shadow-blue-500/40">
                      <Coins className="h-3.5 w-3.5" />
                      Paid!
                    </div>
                  </div>
                )}
              </div>

              {/* Big Clear Call Buttons */}
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busy || !activeSession}
                  onClick={() => callPaidLink(false)}
                  className="btn-prism inline-flex items-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-semibold disabled:opacity-45"
                >
                  <Play className="h-4 w-4" />
                  Call Link &amp; Pay $0.01
                </button>
                <button
                  type="button"
                  disabled={busy || !activeSession}
                  onClick={callAsAiAssistant}
                  className="inline-flex items-center gap-2 rounded-2xl border border-blue-200 bg-blue-50 px-5 py-3.5 text-sm font-semibold text-blue-800 transition hover:bg-blue-100 disabled:opacity-45"
                >
                  <Bot className="h-4 w-4" />
                  Call as AI Assistant
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => callPaidLink(true)}
                  className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-semibold text-slate-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                >
                  <Lock className="h-4 w-4" />
                  Try Without Paying
                </button>
              </div>

              {/* Friendly Visual Result Card */}
              {lastResult && (
                <div className="animate-pop mt-6 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {lastResult.status >= 200 && lastResult.status < 300 ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                      ) : (
                        <Lock className="h-5 w-5 text-amber-500" />
                      )}
                      <span className="font-display text-base font-bold text-slate-900">
                        {lastResult.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          lastResult.status >= 200 && lastResult.status < 300
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {lastResult.status >= 200 && lastResult.status < 300
                          ? `Paid $${lastResult.paid}`
                          : lastResult.status === 402
                          ? "Payment Needed ($0.00)"
                          : `Free on Error ($0.00)`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowRaw((v) => !v)}
                        className="text-xs font-medium text-slate-400 hover:text-slate-700"
                      >
                        {showRaw ? "Hide details" : "Details"}
                      </button>
                    </div>
                  </div>

                  {lastResult.quote?.parallelP2pAsk ? (
                    <div className="mt-4 grid gap-3 sm:grid-cols-3">
                      <div className="rounded-xl bg-blue-50/70 p-3.5">
                        <div className="text-[11px] font-medium text-slate-500">
                          Currency Pair
                        </div>
                        <div className="mt-1 font-display text-lg font-bold text-blue-900">
                          {lastResult.quote.pair}
                        </div>
                      </div>
                      <div className="rounded-xl bg-emerald-50/70 p-3.5">
                        <div className="text-[11px] font-medium text-slate-500">
                          Live Market Rate
                        </div>
                        <div className="mt-1 font-display text-lg font-bold text-emerald-800">
                          {lastResult.quote.parallelP2pAsk.toLocaleString()}
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3.5">
                        <div className="text-[11px] font-medium text-slate-500">
                          Official Reference
                        </div>
                        <div className="mt-1 font-display text-lg font-bold text-slate-800">
                          {lastResult.quote.officialMidRate?.toLocaleString()}
                        </div>
                      </div>
                    </div>
                  ) : lastResult.status >= 200 &&
                    lastResult.status < 300 &&
                    lastResult.raw &&
                    typeof lastResult.raw === "object" &&
                    !Array.isArray(lastResult.raw) ? (
                    <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
                      {Object.entries(lastResult.raw as Record<string, unknown>)
                        .slice(0, 6)
                        .map(([k, v]) => (
                          <div key={k} className="rounded-xl bg-slate-50 p-3">
                            <div className="text-[11px] font-medium text-slate-500">{k}</div>
                            <div className="mt-0.5 truncate font-mono text-xs font-bold text-slate-900">
                              {typeof v === "object" && v !== null
                                ? JSON.stringify(v)
                                : String(v)}
                            </div>
                          </div>
                        ))}
                    </div>
                  ) : lastResult.status >= 200 && lastResult.status < 300 ? (
                    <p className="mt-3 text-sm font-medium text-emerald-700">
                      Success! Data delivered. Click &ldquo;Details&rdquo; to inspect the full payload.
                    </p>
                  ) : (
                    <p className="mt-3 text-sm text-slate-600">
                      {lastResult.status === 402
                        ? "This link requires payment first. Start a budget on the left and press 'Call Link & Pay $0.01'."
                        : "The request did not succeed, so you were charged $0.00."}
                    </p>
                  )}

                  {showRaw && (
                    <pre className="mt-4 max-h-44 overflow-auto rounded-xl bg-slate-900 p-3.5 font-mono text-[11px] text-sky-200">
                      {JSON.stringify(lastResult.raw, null, 2)}
                    </pre>
                  )}
                </div>
              )}
            </MirrorCard>

            {/* Personal / Demo Activity Feed */}
            <MirrorCard className="p-6">
              <h3 className="font-display text-base font-bold text-slate-900">
                {walletAddress
                  ? `Your Recent Activity (${receipts.length})`
                  : `Recent Activity (${receipts.length})`}
              </h3>
              <div className="mt-4 space-y-2.5">
                {receipts.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 py-8 text-center text-sm text-slate-400">
                    No calls yet — start a budget on the left and press{" "}
                    <strong className="text-slate-600">Call Link &amp; Pay $0.01</strong>.
                  </div>
                ) : (
                  receipts.slice(0, 8).map((r) => (
                    <div
                      key={r.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-white/90 px-4 py-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${
                            r.billable ? "bg-emerald-500" : "bg-amber-400"
                          }`}
                        />
                        <span className="font-semibold text-slate-900">
                          {r.endpointSlug}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                          {r.source === "mcp_tool" ? "AI Assistant" : "Direct Call"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 font-semibold">
                        {r.settlementTxHash && (
                          <a
                            href={getExplorerTxUrl(r.settlementTxHash)}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded bg-blue-50 px-2 py-0.5 font-mono text-[10px] text-blue-700 hover:underline"
                          >
                            On-Chain Tx ↗
                          </a>
                        )}
                        {r.billable ? (
                          <span className="text-emerald-700">
                            Paid ${formatUsdc(r.costUsdc)}
                          </span>
                        ) : (
                          <span className="text-amber-700">Failed · Free ($0.00)</span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </MirrorCard>
          </div>
        </div>
      </main>

      {/* Clean Hidden Modal for Connecting Claude / Cursor / Autonomous AI Agents */}
      {agentModalOpen && activeSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <div className="animate-pop w-full max-w-lg rounded-3xl border border-white bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-blue-600" />
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Connect to Your AI Assistant
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAgentModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Copy this into Claude Desktop or Cursor so your AI can call{" "}
              <strong className="text-slate-900">{activeSession.endpointSlug}</strong>{" "}
              automatically using your spending limit—or point any autonomous agent to{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
                {GATEWAY_URL}/.well-known/mcp.json
              </code>
              .
            </p>
            <pre className="mt-4 max-h-48 overflow-auto rounded-2xl bg-slate-950 p-4 font-mono text-[11px] text-sky-200">
              {agentConfigJson}
            </pre>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={copyAgentConfig}
                className="btn-prism inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold"
              >
                {copiedAgent ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedAgent ? "Copied!" : "Copy Agent Config"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
