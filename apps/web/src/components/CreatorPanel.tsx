"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Lock,
  ShieldAlert,
  Wallet,
} from "lucide-react";
import {
  RECOIL_TREASURY_ADDRESS,
  formatUsdc,
  parseUsdc,
  type EndpointRecord,
  type HttpMethod,
  type PreflightResult,
} from "@recoil/shared";
import {
  GATEWAY_URL,
  getExplorerTxUrl,
  registerEndpointOnChain,
  withdrawCreatorEarningsOnChain,
} from "@/lib/arc";
import { MirrorCard } from "./MirrorCard";

interface CreatorPanelProps {
  walletAddress: `0x${string}` | null;
  creatorEarnings: bigint;
  endpoints: Omit<EndpointRecord, "originSecret">[];
  onRefresh: () => Promise<void>;
}

export function CreatorPanel({
  walletAddress,
  creatorEarnings,
  endpoints,
  onRefresh,
}: CreatorPanelProps) {
  const [slug, setSlug] = useState("lagos-p2p-fx");
  const [name, setName] = useState("Lagos P2P Liquidity Feed");
  const [originUrl, setOriginUrl] = useState(`${GATEWAY_URL}/mock-origin/fx-rates`);
  const [method, setMethod] = useState<HttpMethod>("GET");
  const [priceUsd, setPriceUsd] = useState("0.01");
  const [preflight, setPreflight] = useState<PreflightResult | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function runPreflight() {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`${GATEWAY_URL}/api/preflight`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ originUrl, method }),
      });
      const data = (await res.json()) as PreflightResult;
      setPreflight(data);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Preflight request failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleRegister(alsoOnChain: boolean) {
    setBusy(true);
    setStatusMsg(null);
    setTxHash(null);
    try {
      const priceRaw = parseUsdc(priceUsd).toString();
      const res = await fetch(`${GATEWAY_URL}/api/endpoints`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slug: slug.trim(),
          name: name.trim(),
          creator: walletAddress ?? RECOIL_TREASURY_ADDRESS,
          originUrl: originUrl.trim(),
          method,
          pricePerCallUsdc: priceRaw,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        preflight?: PreflightResult;
        endpoint?: Omit<EndpointRecord, "originSecret">;
      };
      if (data.preflight) setPreflight(data.preflight);
      if (!res.ok || !data.endpoint) {
        setStatusMsg(data.error ?? "Activation blocked");
        return;
      }

      if (alsoOnChain && walletAddress) {
        const hash = await registerEndpointOnChain({
          account: walletAddress,
          endpointId: data.endpoint.endpointId,
          pricePerCall: BigInt(priceRaw),
        });
        setTxHash(hash);
        setStatusMsg(`Registered '${data.endpoint.slug}' on Gateway & RecoilVault!`);
      } else {
        setStatusMsg(
          `Registered '${data.endpoint.slug}' on Recoil Gateway (Origin-Lock verified).`
        );
      }
      await onRefresh();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleWithdraw() {
    if (!walletAddress) return;
    setBusy(true);
    setStatusMsg(null);
    setTxHash(null);
    try {
      const hash = await withdrawCreatorEarningsOnChain(walletAddress);
      setTxHash(hash);
      setStatusMsg("95% Creator / 5% Treasury USDC split settled on Arc Testnet!");
      await onRefresh();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Withdrawal failed");
    } finally {
      setBusy(false);
    }
  }

  const feeRaw = (creatorEarnings * 500n) / 10_000n;
  const payoutRaw = creatorEarnings - feeRaw;

  return (
    <div className="space-y-6">
      {/* Endpoint Registration + Origin-Lock Preflight */}
      <MirrorCard className="p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-white">
              <Lock className="h-4 w-4 text-sky-400" />
              Register Protected Endpoint
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Origin-Lock automatically probes your URL without{" "}
              <code className="text-sky-200">x-recoil-secret</code> and blocks activation on{" "}
              <code className="text-rose-300">200 OK</code>.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setSlug("lagos-p2p-fx");
                setName("Lagos P2P Liquidity Feed");
                setOriginUrl(`${GATEWAY_URL}/mock-origin/fx-rates`);
                setPreflight(null);
              }}
              className="rounded-lg border border-sky-400/30 bg-sky-500/10 px-3 py-1.5 text-sky-200 transition hover:bg-sky-500/20"
            >
              Preset: Locked FX (401)
            </button>
            <button
              type="button"
              onClick={() => {
                setSlug("exposed-origin");
                setName("Unprotected Origin Test");
                setOriginUrl(`${GATEWAY_URL}/mock-origin/unprotected`);
                setPreflight(null);
              }}
              className="rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-1.5 text-rose-200 transition hover:bg-rose-500/20"
            >
              Preset: Unprotected (200)
            </button>
            <button
              type="button"
              onClick={() => {
                setSlug("flaky-origin-500");
                setName("Flaky 500 Origin ($0 Billing)");
                setOriginUrl(`${GATEWAY_URL}/mock-origin/error-500`);
                setPreflight(null);
              }}
              className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-amber-200 transition hover:bg-amber-500/20"
            >
              Preset: 500 Route
            </button>
          </div>
        </div>

        <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
          <label className="block text-xs text-slate-400">
            Endpoint Slug
            <input
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#050811]/90 px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-sky-400/60"
            />
          </label>
          <label className="block text-xs text-slate-400">
            Display Name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#050811]/90 px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-sky-400/60"
            />
          </label>
          <label className="block text-xs text-slate-400 sm:col-span-2">
            Creator Origin URL
            <input
              value={originUrl}
              onChange={(e) => setOriginUrl(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#050811]/90 px-3.5 py-2.5 font-mono text-xs text-white outline-none transition focus:border-sky-400/60"
            />
          </label>
          <label className="block text-xs text-slate-400">
            HTTP Method
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as HttpMethod)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#050811]/90 px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-sky-400/60"
            >
              <option value="GET">GET</option>
              <option value="POST">POST</option>
            </select>
          </label>
          <label className="block text-xs text-slate-400">
            Price per 2xx Call (USDC)
            <input
              value={priceUsd}
              onChange={(e) => setPriceUsd(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#050811]/90 px-3.5 py-2.5 font-mono text-sm text-white outline-none transition focus:border-sky-400/60"
            />
          </label>
        </div>

        <div className="mt-5 flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={runPreflight}
            className="rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-sm font-medium text-white transition hover:border-white/30 hover:bg-white/10 disabled:opacity-50"
          >
            Run Origin-Lock Check
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleRegister(false)}
            className="btn-mirror-primary rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
          >
            Activate on Gateway
          </button>
          {walletAddress && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleRegister(true)}
              className="rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-[#05070C] transition hover:bg-sky-400 disabled:opacity-50"
            >
              Activate + Register On-Chain
            </button>
          )}
        </div>

        {preflight && (
          <div
            className={`mt-4 flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
              preflight.status === "passed"
                ? "border-sky-400/40 bg-sky-500/10 text-sky-100"
                : preflight.status === "blocked"
                ? "border-rose-400/40 bg-rose-500/10 text-rose-100"
                : "border-amber-400/40 bg-amber-500/10 text-amber-100"
            }`}
          >
            {preflight.status === "passed" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
            ) : preflight.status === "blocked" ? (
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            )}
            <div>
              <div className="font-mono font-semibold uppercase tracking-wide">
                Origin-Lock {preflight.status} (HTTP {preflight.httpStatus ?? "ERR"})
              </div>
              <p className="mt-0.5 opacity-90">{preflight.reason}</p>
            </div>
          </div>
        )}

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

      {/* Creator Earnings + 95/5 Split Payout */}
      <MirrorCard className="p-6 sm:p-7" glowColor="rgba(59, 130, 246, 0.2)">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-white">
              <Wallet className="h-4 w-4 text-sky-400" />
              Creator Vault &amp; Atomic 95/5 Split
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Withdrawing from <code className="text-sky-200">RecoilVault.sol</code>{" "}
              atomically splits <strong className="text-white">95% Creator</strong> /{" "}
              <strong className="text-sky-300">5% Treasury</strong> in USDC with ~0.5s
              finality.
            </p>
          </div>
          <button
            type="button"
            disabled={!walletAddress || creatorEarnings === 0n || busy}
            onClick={handleWithdraw}
            className="btn-mirror-primary rounded-xl px-5 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
          >
            Withdraw 95/5 Split
          </button>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl border border-white/10 bg-[#050811]/85 p-4">
            <div className="text-[11px] text-slate-400">Settled Balance</div>
            <div className="mt-1 font-display text-xl font-semibold text-white">
              ${formatUsdc(creatorEarnings)}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#050811]/85 p-4">
            <div className="text-[11px] text-slate-400">Creator Payout (95%)</div>
            <div className="mt-1 font-display text-xl font-semibold text-sky-300">
              ${formatUsdc(payoutRaw)}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#050811]/85 p-4">
            <div className="text-[11px] text-slate-400">Recoil Treasury (5%)</div>
            <div className="mt-1 font-display text-xl font-semibold text-blue-300">
              ${formatUsdc(feeRaw)}
            </div>
          </div>
        </div>
      </MirrorCard>

      {/* Active Endpoints + Manifests */}
      <MirrorCard className="p-6 sm:p-7">
        <h3 className="font-display text-lg font-semibold text-white">
          Active Endpoints &amp; Auto-Generated Manifests ({endpoints.length})
        </h3>
        <div className="mt-4 space-y-2.5">
          {endpoints.map((ep) => (
            <div
              key={ep.slug}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#050811]/85 p-4 transition hover:border-sky-400/35"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-sm font-semibold text-sky-300">
                    /p/{ep.slug}
                  </span>
                  <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] text-slate-200">
                    ${formatUsdc(ep.pricePerCallUsdc)} USDC/call
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400">{ep.name}</p>
              </div>
              <div className="flex gap-2 text-xs">
                <a
                  href={`${GATEWAY_URL}/api/endpoints/${ep.slug}/mcp-manifest.json`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-slate-200 transition hover:bg-white/10"
                >
                  MCP Manifest <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={`${GATEWAY_URL}/api/endpoints/${ep.slug}/openapi.json`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-slate-200 transition hover:bg-white/10"
                >
                  OpenAPI <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </MirrorCard>
    </div>
  );
}
