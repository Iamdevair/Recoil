"use client";

import { useState } from "react";
import {
  Bot,
  ExternalLink,
  KeyRound,
  Play,
  RotateCcw,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import {
  formatUsdc,
  parseUsdc,
  type CallReceipt,
  type EndpointRecord,
  type SessionMandate,
} from "@recoil/shared";
import {
  GATEWAY_URL,
  approveAndCreateOnChainSession,
  getExplorerTxUrl,
  refundSessionOnChain,
} from "@/lib/arc";
import { MirrorCard } from "./MirrorCard";

interface BuyerAgentPanelProps {
  walletAddress: `0x${string}` | null;
  endpoints: Omit<EndpointRecord, "originSecret">[];
  sessions: SessionMandate[];
  receipts: CallReceipt[];
  onRefresh: () => Promise<void>;
}

function randomBytes32(): `0x${string}` {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export function BuyerAgentPanel({
  walletAddress,
  endpoints,
  sessions,
  receipts,
  onRefresh,
}: BuyerAgentPanelProps) {
  const [selectedSlug, setSelectedSlug] = useState(
    endpoints[0]?.slug ?? "ngn-fx-rates"
  );
  const [capUsd, setCapUsd] = useState("1.00");
  const [pair, setPair] = useState("USDC-NGN");
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [lastCallOutput, setLastCallOutput] = useState<{
    mode: string;
    status: number;
    costUsdc?: string;
    body: unknown;
  } | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const activeSession =
    sessions.find((s) => s.sessionId === activeSessionId) ??
    sessions.find((s) => !s.closed) ??
    sessions[0] ??
    null;

  async function handleCreateMandate(fundOnChain: boolean) {
    setBusy(true);
    setStatusMsg(null);
    setTxHash(null);
    try {
      const slug = selectedSlug || endpoints[0]?.slug || "ngn-fx-rates";
      const ep = endpoints.find((e) => e.slug === slug);
      if (!ep) throw new Error("Select an active endpoint first.");

      const maxSpendRaw = parseUsdc(capUsd);
      const sessionId = randomBytes32();
      const expiresAt = Math.floor(Date.now() / 1000) + 86_400;
      let onChainTxHash: `0x${string}` | undefined;

      if (fundOnChain && walletAddress) {
        onChainTxHash = await approveAndCreateOnChainSession({
          account: walletAddress,
          sessionId,
          endpointId: ep.endpointId,
          maxSpendUsdc: maxSpendRaw,
          expiresAt: BigInt(expiresAt),
        });
        setTxHash(onChainTxHash);
      }

      const res = await fetch(`${GATEWAY_URL}/api/sessions`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          sessionId,
          endpointSlug: ep.slug,
          buyer:
            walletAddress ?? "0x1111111111111111111111111111111111111111",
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
        throw new Error(data.error ?? "Failed to mint session mandate");
      }
      setActiveSessionId(data.session.sessionId);
      setStatusMsg(
        onChainTxHash
          ? `Funded $${capUsd} USDC mandate on Arc Testnet & minted scoped sub-key!`
          : `Minted $${capUsd} capped demo mandate & scoped sub-key!`
      );
      await onRefresh();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Failed to create mandate");
    } finally {
      setBusy(false);
    }
  }

  async function fireHttpProxyCall(omitKey = false) {
    setBusy(true);
    setStatusMsg(null);
    try {
      const slug = activeSession?.endpointSlug ?? selectedSlug;
      const res = await fetch(
        `${GATEWAY_URL}/p/${slug}?pair=${encodeURIComponent(pair)}`,
        {
          headers:
            !omitKey && activeSession
              ? { Authorization: `Bearer ${activeSession.subKey}` }
              : {},
        }
      );
      const body = await res.json();
      setLastCallOutput({
        mode: omitKey ? "x402 Challenge (No Sub-Key)" : `Edge Proxy GET /p/${slug}`,
        status: res.status,
        costUsdc: res.headers.get("x-recoil-cost-usdc") ?? "0",
        body,
      });
      await onRefresh();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Proxy call failed");
    } finally {
      setBusy(false);
    }
  }

  async function fireMcpToolCall() {
    if (!activeSession) return;
    setBusy(true);
    setStatusMsg(null);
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
      setLastCallOutput({
        mode: `MCP tools/call (${activeSession.endpointSlug})`,
        status: rpc.result?._meta?.httpStatus ?? res.status,
        costUsdc: rpc.result?._meta?.costUsdc ?? "0",
        body: rpc,
      });
      await onRefresh();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "MCP call failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleInstantRefund() {
    if (!activeSession) return;
    setBusy(true);
    setStatusMsg(null);
    setTxHash(null);
    try {
      if (walletAddress && activeSession.onChainTxHash) {
        const hash = await refundSessionOnChain({
          account: walletAddress,
          sessionId: activeSession.sessionId,
        });
        setTxHash(hash);
      }
      const res = await fetch(
        `${GATEWAY_URL}/api/sessions/${activeSession.sessionId}/refund`,
        { method: "POST" }
      );
      const data = (await res.json()) as { refundedUsdc?: string };
      setStatusMsg(
        `Instant refund complete — $${formatUsdc(data.refundedUsdc ?? "0")} unspent USDC returned!`
      );
      await onRefresh();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Refund failed");
    } finally {
      setBusy(false);
    }
  }

  const spentRaw = activeSession ? BigInt(activeSession.spentUsdc) : 0n;
  const maxRaw = activeSession ? BigInt(activeSession.maxSpendUsdc) : 1n;
  const remainingRaw = activeSession ? maxRaw - spentRaw : 0n;
  const pct = activeSession
    ? Math.min(100, Number((spentRaw * 100n) / (maxRaw || 1n)))
    : 0;

  return (
    <div className="space-y-6">
      {/* Create Bounded Agent Spending Mandate */}
      <MirrorCard className="p-6 sm:p-7">
        <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-white">
          <KeyRound className="h-4 w-4 text-sky-400" />
          Mint Bounded Agent Spending Mandate
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Lock a strict USDC cap per tool (&ldquo;money with a mandate&rdquo;). A leaked
          key or looping AI agent can never exceed its cap.
        </p>

        <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
          <label className="block text-xs text-slate-400">
            Target Tool / Endpoint
            <select
              value={selectedSlug}
              onChange={(e) => setSelectedSlug(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#050811]/90 px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-sky-400/60"
            >
              {endpoints.map((ep) => (
                <option key={ep.slug} value={ep.slug}>
                  {ep.slug} (${formatUsdc(ep.pricePerCallUsdc)}/call)
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-slate-400">
            Max Spend Cap (USDC)
            <input
              value={capUsd}
              onChange={(e) => setCapUsd(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#050811]/90 px-3.5 py-2.5 font-mono text-sm text-white outline-none transition focus:border-sky-400/60"
            />
          </label>
        </div>

        <div className="mt-5 flex flex-wrap gap-2.5">
          {walletAddress && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleCreateMandate(true)}
              className="btn-mirror-primary rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
            >
              Fund ${capUsd} USDC On-Chain (0.5s)
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => handleCreateMandate(false)}
            className={
              walletAddress
                ? "rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/10 disabled:opacity-50"
                : "btn-mirror-primary rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
            }
          >
            Mint Demo Mandate (Instant)
          </button>
        </div>

        {statusMsg && (
          <div className="mt-3 text-xs text-sky-200">
            {statusMsg}{" "}
            {txHash && (
              <a
                href={getExplorerTxUrl(txHash)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-white underline"
              >
                View Arc Tx <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        )}
      </MirrorCard>

      {/* Active Mandate Gauge + Live Playground */}
      {activeSession && (
        <MirrorCard className="p-6 sm:p-7" glowColor="rgba(56, 189, 248, 0.22)">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-sky-400" />
                <span className="font-display text-base font-semibold text-white">
                  Active Mandate:{" "}
                  <code className="font-mono text-sky-300">
                    {activeSession.endpointSlug}
                  </code>
                </span>
                {activeSession.closed && (
                  <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-slate-400">
                    REFUNDED / CLOSED
                  </span>
                )}
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-400">
                Sub-Key: {activeSession.subKey.slice(0, 42)}...
              </div>
            </div>

            <button
              type="button"
              disabled={busy || activeSession.closed}
              onClick={handleInstantRefund}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2 text-xs font-medium text-amber-200 transition hover:bg-amber-500/20 disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Instant Refund (${formatUsdc(remainingRaw)})
            </button>
          </div>

          {/* Cap Progress Bar */}
          <div className="mt-5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">
                Spent:{" "}
                <strong className="font-mono text-white">
                  ${formatUsdc(spentRaw)}
                </strong>{" "}
                ({activeSession.callsCount} billable 2xx calls)
              </span>
              <span className="text-slate-400">
                Remaining Cap:{" "}
                <strong className="font-mono text-sky-300">
                  ${formatUsdc(remainingRaw)} / ${formatUsdc(maxRaw)}
                </strong>
              </span>
            </div>
            <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-gradient-to-r from-blue-500 via-sky-400 to-cyan-200 transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* Live Execution Controls */}
          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <select
              value={pair}
              onChange={(e) => setPair(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#050811]/90 px-3.5 py-2 text-xs text-white outline-none"
            >
              <option value="USDC-NGN">USDC-NGN (Nigeria)</option>
              <option value="USDC-KES">USDC-KES (Kenya)</option>
              <option value="USDC-GHS">USDC-GHS (Ghana)</option>
              <option value="USDC-ZAR">USDC-ZAR (South Africa)</option>
            </select>
            <button
              type="button"
              disabled={busy}
              onClick={() => fireHttpProxyCall(false)}
              className="btn-mirror-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              Call Edge Proxy
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={fireMcpToolCall}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-[#05070C] transition hover:bg-sky-400 disabled:opacity-50"
            >
              <Bot className="h-3.5 w-3.5" />
              Call via MCP Agent
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => fireHttpProxyCall(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs text-slate-200 transition hover:bg-white/10 disabled:opacity-50"
            >
              <Terminal className="h-3.5 w-3.5" />
              Test x402 (402)
            </button>
          </div>

          {lastCallOutput && (
            <div className="mt-5 rounded-xl border border-white/10 bg-[#050811] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-300">{lastCallOutput.mode}</span>
                <div className="flex items-center gap-3 font-mono">
                  <span
                    className={
                      lastCallOutput.status >= 200 && lastCallOutput.status < 300
                        ? "text-sky-300"
                        : "text-amber-300"
                    }
                  >
                    HTTP {lastCallOutput.status}
                  </span>
                  <span className="text-slate-400">
                    Cost: ${formatUsdc(lastCallOutput.costUsdc ?? "0")}
                  </span>
                </div>
              </div>
              <pre className="mt-2.5 max-h-52 overflow-auto font-mono text-[11px] leading-relaxed text-sky-100/90">
                {JSON.stringify(lastCallOutput.body, null, 2)}
              </pre>
            </div>
          )}
        </MirrorCard>
      )}

      {/* Signed Call Receipts Log */}
      <MirrorCard className="p-6 sm:p-7">
        <h3 className="font-display text-lg font-semibold text-white">
          Signed Call Receipts ({receipts.length})
        </h3>
        <p className="mt-1 text-xs text-slate-400">
          2xx responses are billed; 5xx/timeouts produce a signed{" "}
          <strong className="text-amber-300">$0.00</strong> non-billable receipt.
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-slate-400">
              <tr>
                <th className="py-2.5 pr-3">Endpoint</th>
                <th className="py-2.5 pr-3">Source</th>
                <th className="py-2.5 pr-3">Status</th>
                <th className="py-2.5 pr-3">Cost</th>
                <th className="py-2.5">Receipt Sig</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] font-mono">
              {receipts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center font-sans text-slate-500">
                    No calls yet — mint a mandate and fire an API or MCP call above.
                  </td>
                </tr>
              ) : (
                receipts.slice(0, 12).map((r) => (
                  <tr key={r.id} className="transition hover:bg-white/[0.02]">
                    <td className="py-2.5 pr-3 text-white">{r.endpointSlug}</td>
                    <td className="py-2.5 pr-3 text-slate-400">{r.source}</td>
                    <td
                      className={`py-2.5 pr-3 ${
                        r.billable ? "text-sky-300" : "text-amber-300"
                      }`}
                    >
                      {r.status}
                    </td>
                    <td className="py-2.5 pr-3 text-white">
                      ${formatUsdc(r.costUsdc)}
                    </td>
                    <td className="py-2.5 text-slate-500">{r.signature.slice(0, 14)}...</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </MirrorCard>
    </div>
  );
}
