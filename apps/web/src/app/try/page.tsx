"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Bot,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Lock,
  Play,
  RotateCcw,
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
import { SiteFooter } from "@/components/SiteFooter";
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
  return `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    ""
  )}`;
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
  const [endpoints, setEndpoints] = useState<
    Omit<EndpointRecord, "originSecret">[]
  >([]);
  const [sessions, setSessions] = useState<SessionMandate[]>([]);
  const [receipts, setReceipts] = useState<CallReceipt[]>([]);
  const [gatewayOnline, setGatewayOnline] = useState(true);

  const [selectedSlug, setSelectedSlug] = useState("ngn-fx-rates");
  const [budgetUsd, setBudgetUsd] = useState("1.00");
  const [pair, setPair] = useState("USDC-NGN");
  const [customInput, setCustomInput] = useState("");
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [stepLabel, setStepLabel] = useState<string | null>(null);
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
      const epUrl = walletAddress
        ? `${GATEWAY_URL}/api/endpoints?creator=${encodeURIComponent(
            walletAddress
          )}`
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

  useEffect(() => {
    if (!agentModalOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setAgentModalOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [agentModalOpen]);

  const activeSession =
    sessions.find((s) => s.sessionId === activeSessionId) ??
    sessions.find((s) => !s.closed && s.endpointSlug === selectedSlug) ??
    sessions.find((s) => !s.closed) ??
    null;

  const selectedEndpoint =
    endpoints.find((e) => e.slug === selectedSlug) ?? endpoints[0] ?? null;

  useEffect(() => {
    if (selectedEndpoint?.sampleInput) {
      setCustomInput(selectedEndpoint.sampleInput);
    } else if (
      selectedEndpoint?.originUrl &&
      /alchemy\.com|infura\.io|rpc\./i.test(selectedEndpoint.originUrl)
    ) {
      setCustomInput(
        '{"jsonrpc":"2.0","id":1,"method":"eth_blockNumber","params":[]}'
      );
    } else {
      setCustomInput("");
    }
  }, [
    selectedEndpoint?.slug,
    selectedEndpoint?.sampleInput,
    selectedEndpoint?.originUrl,
  ]);

  async function startBudget(useWallet: boolean) {
    if (!selectedEndpoint) return;
    setStepLabel(
      useWallet
        ? "Confirming USDC deposit in wallet…"
        : "Opening demo mandate…"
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
          buyer: walletAddress ?? DEMO_BUYER,
          maxSpendUsdc: maxSpendRaw.toString(),
          expiresAt,
          onChainTxHash,
        }),
      });
      const data = (await res.json()) as {
        session?: SessionMandate;
        error?: string;
      };
      if (!res.ok || !data.session) {
        throw new Error(data.error ?? "Could not create spending cap.");
      }

      setActiveSessionId(data.session.sessionId);
      setNotice(
        onChainTxHash
          ? `Funded $${budgetUsd} USDC on Arc Testnet.`
          : `Created $${budgetUsd} demo cap for ${selectedEndpoint.name}.`
      );
      await refreshData();
    } catch (err) {
      setNotice(
        err instanceof Error ? err.message : "Could not create spending cap."
      );
    } finally {
      setStepLabel(null);
    }
  }

  const isFxDemo =
    selectedEndpoint?.slug === "ngn-fx-rates" ||
    selectedEndpoint?.originUrl?.includes("/mock-origin/fx-rates");

  const isRpcEndpoint =
    Boolean(selectedEndpoint?.sampleInput?.includes('"jsonrpc"')) ||
    Boolean(
      selectedEndpoint?.originUrl &&
        /alchemy\.com|infura\.io|rpc\./i.test(selectedEndpoint.originUrl)
    );

  async function callPaidLink(withoutPaying = false) {
    const slug = activeSession?.endpointSlug ?? selectedSlug;
    const ep = endpoints.find((e) => e.slug === slug) ?? selectedEndpoint;
    const method = ep?.method ?? "GET";
    const queryStr = isFxDemo
      ? `?pair=${encodeURIComponent(pair)}`
      : method === "GET" && customInput.trim()
      ? `?${customInput.trim().replace(/^\?/, "")}`
      : "";

    setStepLabel("Calling endpoint…");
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
      setLastResult({
        title: withoutPaying ? "Call without payment" : "HTTP proxy call",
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
      setNotice(
        "Could not reach gateway. Confirm the local gateway is running."
      );
    } finally {
      setStepLabel(null);
    }
  }

  async function callAsAiAssistant() {
    if (!activeSession) return;
    setStepLabel("Calling MCP tool…");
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
      let parsedQuote: QuotePayload | undefined;
      try {
        if (rpc.result?.content?.[0]?.text) {
          parsedQuote = JSON.parse(
            rpc.result.content[0].text
          ) as QuotePayload;
        }
      } catch {
        // non-JSON text
      }
      setLastResult({
        title: "MCP tool call",
        status,
        paid: formatUsdc(rpc.result?._meta?.costUsdc ?? "0"),
        quote: parsedQuote,
        raw: rpc,
      });
      await refreshData();
    } catch {
      setNotice("MCP tool call failed.");
    } finally {
      setStepLabel(null);
    }
  }

  async function handleRefund() {
    if (!activeSession) return;
    setStepLabel("Returning unused funds…");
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
        `Returned $${formatUsdc(data.refundedUsdc ?? "0")} of unused funds.`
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
    ? Math.max(
        0,
        Math.min(100, Number((remainingRaw * 100n) / (maxRaw || 1n)))
      )
    : 0;

  const activeCallPrice = selectedEndpoint
    ? formatUsdc(selectedEndpoint.pricePerCallUsdc)
    : "0.01";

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
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <TopNav />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-8 sm:px-8 sm:py-12">
        {!gatewayOnline && (
          <div className="mb-6 rounded-[var(--radius-md)] border border-line bg-notice-soft px-5 py-3.5 text-sm text-notice">
            Local gateway is offline. Run{" "}
            <code className="rounded-[var(--radius-sm)] bg-surface px-1.5 py-0.5 font-mono text-xs text-ink">
              npm run dev:gateway
            </code>{" "}
            to call paid links live.
          </div>
        )}

        <div className="grid items-start gap-8 lg:grid-cols-12">
          {/* LEFT COLUMN (5 cols): Link Picker + Mandate Cap */}
          <div className="space-y-6 lg:col-span-5">
            <section className="animate-settle rounded-[var(--radius-lg)] border border-line bg-surface p-6 sm:p-8">
              <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">
                {walletAddress ? "Your paid links" : "Try and pay (demo)"}
              </h1>
              <p className="mt-1.5 text-sm text-ink-muted">
                {walletAddress
                  ? "Fund a bounded USDC cap from your wallet and test your published endpoints."
                  : "Try the live demo link with a capped budget, or connect a wallet to test your own endpoints."}
              </p>

              {/* Link Picker */}
              <div className="mt-6">
                <div className="text-sm font-semibold text-ink">
                  Choose a link ({endpoints.length})
                </div>
                {endpoints.length === 0 ? (
                  <div className="mt-2 rounded-[var(--radius-md)] border border-dashed border-line p-5 text-center text-sm text-ink-muted">
                    No links found for this wallet yet. Create one on{" "}
                    <Link
                      href="/create"
                      className="font-semibold text-accent underline underline-offset-4"
                    >
                      Create link
                    </Link>
                    .
                  </div>
                ) : (
                  <div className="mt-2 max-h-64 space-y-2 overflow-y-auto pr-1">
                    {endpoints.map((ep) => {
                      const selected = selectedSlug === ep.slug;
                      return (
                        <button
                          key={ep.slug}
                          type="button"
                          onClick={() => setSelectedSlug(ep.slug)}
                          className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-[var(--radius-md)] border px-4 py-3 text-left transition-colors duration-150 ${
                            selected
                              ? "border-accent bg-accent-soft"
                              : "border-line bg-surface hover:bg-surface-subtle"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-ink">
                              {ep.name}
                            </div>
                            <div className="truncate font-mono text-xs text-ink-muted">
                              /p/{ep.slug}
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-ink">
                            ${formatUsdc(ep.pricePerCallUsdc)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Spending Limit Picker */}
              <div className="mt-6">
                <div className="text-sm font-semibold text-ink">
                  Spending cap (USDC)
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {["0.50", "1.00", "5.00"].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      aria-pressed={budgetUsd === amt}
                      onClick={() => setBudgetUsd(amt)}
                      className={`min-h-[44px] rounded-[var(--radius-md)] border font-mono text-sm font-semibold tabular-nums transition-colors duration-150 ${
                        budgetUsd === amt
                          ? "border-accent bg-accent text-white"
                          : "border-line-control bg-surface text-ink hover:bg-surface-subtle"
                      }`}
                    >
                      ${amt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Start Mandate Button */}
              <div className="mt-6">
                {walletAddress ? (
                  <button
                    type="button"
                    disabled={busy || !selectedEndpoint}
                    onClick={() => startBudget(true)}
                    className="btn-primary w-full text-sm"
                  >
                    <Wallet className="h-4 w-4" strokeWidth={1.75} />
                    {stepLabel ?? `Fund $${budgetUsd} from wallet`}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy || !selectedEndpoint}
                    onClick={() => startBudget(false)}
                    className="btn-primary w-full text-sm"
                  >
                    <Play className="h-4 w-4" strokeWidth={1.75} />
                    {stepLabel ?? `Open $${budgetUsd} demo cap`}
                  </button>
                )}
              </div>

              {notice && (
                <div
                  aria-live="polite"
                  className="animate-settle mt-4 rounded-[var(--radius-md)] border border-line bg-notice-soft px-4 py-3 text-xs font-semibold text-notice"
                >
                  {notice}
                </div>
              )}
            </section>

            {/* Active Session Meter */}
            {activeSession && (
              <section className="animate-settle rounded-[var(--radius-lg)] border border-line bg-surface p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-base font-semibold text-ink">
                    Active cap for{" "}
                    <span className="font-mono text-sm">
                      {activeSession.endpointSlug}
                    </span>
                  </h2>
                  <span className="font-mono text-xs tabular-nums text-ink-muted">
                    {remainingPct}% remaining
                  </span>
                </div>

                <div className="mt-4">
                  <div
                    role="progressbar"
                    aria-label="Remaining session spending cap"
                    aria-valuenow={remainingPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-2.5 w-full overflow-hidden rounded-[var(--radius-sm)] bg-surface-subtle"
                  >
                    <div
                      className="h-full bg-accent transition-[width] duration-200"
                      style={{ width: `${remainingPct}%` }}
                    />
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-4">
                  <div>
                    <dt className="text-xs text-ink-muted">Remaining</dt>
                    <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-ink">
                      ${formatUsdc(remainingRaw)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Spent</dt>
                    <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-ink">
                      ${formatUsdc(spentRaw)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Paid calls</dt>
                    <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-ink">
                      {activeSession.callsCount}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    disabled={busy || activeSession.closed}
                    onClick={handleRefund}
                    className="btn-secondary flex-1 text-xs"
                  >
                    <RotateCcw className="h-4 w-4" strokeWidth={1.75} />
                    Refund unused
                  </button>
                  <button
                    type="button"
                    onClick={() => setAgentModalOpen(true)}
                    className="btn-secondary flex-1 text-xs"
                  >
                    <Bot className="h-4 w-4" strokeWidth={1.75} />
                    Connect AI agent
                  </button>
                </div>
              </section>
            )}
          </div>

          {/* RIGHT COLUMN (7 cols): Call & Pay Stage + Activity Ledger */}
          <div className="space-y-6 lg:col-span-7">
            <section className="rounded-[var(--radius-lg)] border border-line bg-surface p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-ink">
                    Call and settle
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">
                    Successful 2xx calls deduct ${activeCallPrice} from your
                    active cap. Failed requests cost $0.00.
                  </p>
                </div>

                {isFxDemo ? (
                  <div>
                    <label
                      htmlFor="fx-pair"
                      className="sr-only"
                    >
                      Currency pair
                    </label>
                    <select
                      id="fx-pair"
                      value={pair}
                      onChange={(e) => setPair(e.target.value)}
                      className="min-h-[44px] rounded-[var(--radius-md)] border border-line-control bg-surface px-3.5 py-2 text-sm font-semibold text-ink focus:border-accent"
                    >
                      <option value="USDC-NGN">Nigeria (USDC-NGN)</option>
                      <option value="USDC-KES">Kenya (USDC-KES)</option>
                      <option value="USDC-GHS">Ghana (USDC-GHS)</option>
                      <option value="USDC-ZAR">South Africa (USDC-ZAR)</option>
                    </select>
                  </div>
                ) : isRpcEndpoint ? (
                  <div>
                    <label htmlFor="rpc-method" className="sr-only">
                      JSON-RPC action
                    </label>
                    <select
                      id="rpc-method"
                      value={customInput}
                      onChange={(e) => setCustomInput(e.target.value)}
                      className="min-h-[44px] rounded-[var(--radius-md)] border border-line-control bg-surface px-3.5 py-2 text-sm font-semibold text-ink focus:border-accent"
                    >
                      <option value='{"jsonrpc":"2.0","id":1,"method":"eth_blockNumber","params":[]}'>
                        Get latest block
                      </option>
                      <option value='{"jsonrpc":"2.0","id":1,"method":"eth_gasPrice","params":[]}'>
                        Get gas price
                      </option>
                      <option value='{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}'>
                        Get chain ID
                      </option>
                    </select>
                  </div>
                ) : (
                  <div className="w-full sm:w-72">
                    <label
                      htmlFor="custom-input"
                      className="block text-xs font-semibold text-ink-muted"
                    >
                      {selectedEndpoint?.method === "POST"
                        ? "JSON request body"
                        : "Query parameters"}
                    </label>
                    <input
                      id="custom-input"
                      type="text"
                      value={customInput}
                      onChange={(e) => setCustomInput(e.target.value)}
                      placeholder={
                        selectedEndpoint?.method === "POST"
                          ? '{"city":"Lagos"}'
                          : "city=Lagos"
                      }
                      className="mt-1 min-h-[44px] w-full rounded-[var(--radius-md)] border border-line-control bg-surface px-3.5 py-2 font-mono text-xs text-ink focus:border-accent"
                    />
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busy || !activeSession}
                  onClick={() => callPaidLink(false)}
                  className="btn-primary text-sm"
                >
                  <Play className="h-4 w-4" strokeWidth={1.75} />
                  Call link (${activeCallPrice})
                </button>
                <button
                  type="button"
                  disabled={busy || !activeSession}
                  onClick={callAsAiAssistant}
                  className="btn-secondary text-sm"
                >
                  <Bot className="h-4 w-4" strokeWidth={1.75} />
                  Call via MCP tool
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => callPaidLink(true)}
                  className="btn-secondary text-sm"
                >
                  <Lock className="h-4 w-4" strokeWidth={1.75} />
                  Call without payment
                </button>
              </div>

              {/* Response Panel */}
              {lastResult && (
                <div className="animate-settle mt-6 rounded-[var(--radius-md)] border border-line bg-surface-subtle p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {lastResult.status >= 200 && lastResult.status < 300 ? (
                        <CheckCircle2
                          className="h-5 w-5 text-success"
                          strokeWidth={1.75}
                        />
                      ) : (
                        <Lock
                          className="h-5 w-5 text-notice"
                          strokeWidth={1.75}
                        />
                      )}
                      <h3 className="text-base font-semibold text-ink">
                        {lastResult.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-[var(--radius-sm)] px-2.5 py-1 font-mono text-xs font-semibold tabular-nums ${
                          lastResult.status >= 200 && lastResult.status < 300
                            ? "bg-success-soft text-success"
                            : "bg-notice-soft text-notice"
                        }`}
                      >
                        {lastResult.status >= 200 && lastResult.status < 300
                          ? `Paid $${lastResult.paid}`
                          : lastResult.status === 402
                          ? "HTTP 402 ($0.00)"
                          : `HTTP ${lastResult.status} ($0.00)`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowRaw((v) => !v)}
                        className="btn-quiet min-h-[44px] px-3 text-xs"
                      >
                        {showRaw ? "Hide raw JSON" : "Inspect raw JSON"}
                      </button>
                    </div>
                  </div>

                  {lastResult.quote?.parallelP2pAsk ? (
                    <div className="mt-4 grid gap-3 sm:grid-cols-3">
                      <div className="rounded-[var(--radius-sm)] border border-line bg-surface p-3.5">
                        <div className="text-xs text-ink-muted">
                          Currency pair
                        </div>
                        <div className="mt-1 font-mono text-base font-semibold text-ink">
                          {lastResult.quote.pair}
                        </div>
                      </div>
                      <div className="rounded-[var(--radius-sm)] border border-line bg-surface p-3.5">
                        <div className="text-xs text-ink-muted">
                          Live market rate
                        </div>
                        <div className="mt-1 font-mono text-base font-semibold tabular-nums text-success">
                          {lastResult.quote.parallelP2pAsk.toLocaleString()}
                        </div>
                      </div>
                      <div className="rounded-[var(--radius-sm)] border border-line bg-surface p-3.5">
                        <div className="text-xs text-ink-muted">
                          Official reference
                        </div>
                        <div className="mt-1 font-mono text-base font-semibold tabular-nums text-ink">
                          {lastResult.quote.officialMidRate?.toLocaleString()}
                        </div>
                      </div>
                    </div>
                  ) : lastResult.status >= 200 &&
                    lastResult.status < 300 &&
                    lastResult.raw &&
                    typeof lastResult.raw === "object" &&
                    !Array.isArray(lastResult.raw) ? (
                    <div className="mt-4 grid gap-3 sm:grid-cols-3">
                      {Object.entries(lastResult.raw as Record<string, unknown>)
                        .slice(0, 6)
                        .map(([k, v]) => (
                          <div
                            key={k}
                            className="rounded-[var(--radius-sm)] border border-line bg-surface p-3"
                          >
                            <div className="text-xs text-ink-muted">{k}</div>
                            <div className="mt-1 truncate font-mono text-xs font-semibold text-ink">
                              {typeof v === "object" && v !== null
                                ? JSON.stringify(v)
                                : String(v)}
                            </div>
                          </div>
                        ))}
                    </div>
                  ) : lastResult.status >= 200 && lastResult.status < 300 ? (
                    <p className="mt-3 text-sm font-semibold text-success">
                      Response delivered. Select Inspect raw JSON to view the
                      full payload.
                    </p>
                  ) : (
                    <p className="mt-3 text-sm text-ink-muted">
                      {lastResult.status === 402
                        ? "Payment required. Open a spending cap on the left and select Call link."
                        : "Request did not succeed, so your balance was charged $0.00."}
                    </p>
                  )}

                  {showRaw && (
                    <pre className="mt-4 max-h-56 overflow-auto rounded-[var(--radius-md)] border border-code-line bg-code-bg p-4 font-mono text-xs leading-relaxed text-code-text">
                      {JSON.stringify(lastResult.raw, null, 2)}
                    </pre>
                  )}
                </div>
              )}
            </section>

            {/* Signed Activity Ledger */}
            <section className="rounded-[var(--radius-lg)] border border-line bg-surface p-6">
              <h2 className="text-base font-semibold text-ink">
                {walletAddress
                  ? `Recent receipts (${receipts.length})`
                  : `Demo receipts (${receipts.length})`}
              </h2>

              {receipts.length === 0 ? (
                <div className="mt-4 rounded-[var(--radius-md)] border border-dashed border-line p-8 text-center text-sm text-ink-muted">
                  No calls recorded yet. Open a spending cap on the left and
                  call the link above.
                </div>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-line text-xs text-ink-muted">
                        <th className="py-2.5 pr-4 font-semibold">Endpoint</th>
                        <th className="py-2.5 pr-4 font-semibold">Channel</th>
                        <th className="py-2.5 pr-4 font-semibold">Status</th>
                        <th className="py-2.5 text-right font-semibold">
                          Charge
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {receipts.slice(0, 8).map((r) => (
                        <tr key={r.id}>
                          <td className="py-3 pr-4 font-mono text-xs font-semibold text-ink">
                            {r.endpointSlug}
                          </td>
                          <td className="py-3 pr-4 text-xs text-ink-muted">
                            {r.source === "mcp_tool" ? "MCP tool" : "HTTP proxy"}
                          </td>
                          <td className="py-3 pr-4 text-xs">
                            <span
                              className={`inline-block rounded-[var(--radius-sm)] px-2 py-0.5 font-semibold ${
                                r.billable
                                  ? "bg-success-soft text-success"
                                  : "bg-notice-soft text-notice"
                              }`}
                            >
                              {r.billable ? `HTTP ${r.status}` : "Failed"}
                            </span>
                            {r.settlementTxHash && (
                              <a
                                href={getExplorerTxUrl(r.settlementTxHash)}
                                target="_blank"
                                rel="noreferrer"
                                className="ml-2 inline-flex items-center gap-1 font-mono text-xs text-ink-muted underline underline-offset-4 hover:text-ink"
                              >
                                Tx
                                <ExternalLink
                                  className="h-3 w-3"
                                  strokeWidth={1.75}
                                />
                              </a>
                            )}
                          </td>
                          <td className="py-3 text-right font-mono text-xs font-semibold tabular-nums text-ink">
                            {r.billable
                              ? `$${formatUsdc(r.costUsdc)}`
                              : "$0.00"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      {/* Connect AI Agent Modal */}
      {agentModalOpen && activeSession && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="mcp-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
        >
          <div className="animate-settle w-full max-w-lg rounded-[var(--radius-lg)] border border-line bg-surface p-6 shadow-lg">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-ink" strokeWidth={1.75} />
                <h3
                  id="mcp-modal-title"
                  className="font-display text-lg font-semibold text-ink"
                >
                  Connect AI assistant (MCP)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAgentModalOpen(false)}
                aria-label="Close modal"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-sm)] text-ink-muted hover:bg-surface-subtle hover:text-ink"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Add this entry to Claude Desktop or Cursor so your assistant calls{" "}
              <strong className="font-semibold text-ink">
                {activeSession.endpointSlug}
              </strong>{" "}
              inside your active cap, or point any MCP client to{" "}
              <code className="rounded-[var(--radius-sm)] bg-surface-subtle px-1.5 py-0.5 font-mono text-xs text-ink">
                {GATEWAY_URL}/.well-known/mcp.json
              </code>
              .
            </p>
            <pre className="mt-4 max-h-52 overflow-auto rounded-[var(--radius-md)] border border-code-line bg-code-bg p-4 font-mono text-xs leading-relaxed text-code-text">
              {agentConfigJson}
            </pre>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAgentModalOpen(false)}
                className="btn-secondary text-xs"
              >
                Close
              </button>
              <button
                type="button"
                onClick={copyAgentConfig}
                className="btn-primary text-xs"
              >
                {copiedAgent ? (
                  <Check className="h-4 w-4" strokeWidth={1.75} />
                ) : (
                  <Copy className="h-4 w-4" strokeWidth={1.75} />
                )}
                {copiedAgent ? "Copied" : "Copy MCP config"}
              </button>
            </div>
          </div>
        </div>
      )}

      <SiteFooter />
    </div>
  );
}
