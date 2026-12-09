"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  KeyRound,
  Link2,
  Lock,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import {
  RECOIL_TREASURY_ADDRESS,
  formatUsdc,
  parseUsdc,
  type EndpointRecord,
  type PreflightResult,
} from "@recoil/shared";
import { MirrorCard } from "@/components/MirrorCard";
import { TopNav } from "@/components/TopNav";
import { useWallet } from "@/components/WalletProvider";
import {
  GATEWAY_URL,
  registerEndpointOnChain,
  withdrawCreatorEarningsOnChain,
} from "@/lib/arc";

export default function CreateLinkPage() {
  const { walletAddress, usdcBalance, creatorEarnings, refreshBalances } = useWallet();
  const [endpoints, setEndpoints] = useState<Omit<EndpointRecord, "originSecret">[]>([]);
  const [gatewayOnline, setGatewayOnline] = useState(true);

  // Simple creator form
  const [name, setName] = useState("Lagos Exchange Rates");
  const [originUrl, setOriginUrl] = useState(`${GATEWAY_URL}/mock-origin/fx-rates`);
  const [method, setMethod] = useState<"GET" | "POST">("GET");
  const [priceUsd, setPriceUsd] = useState("0.01");
  const [useExistingKey, setUseExistingKey] = useState(false);
  const [keyInUrl, setKeyInUrl] = useState(false);
  const [authHeader, setAuthHeader] = useState("x-recoil-secret");
  const [authSecret, setAuthSecret] = useState("");
  const [sampleInput, setSampleInput] = useState("");
  const [discovering, setDiscovering] = useState(false);
  const [discoverSummary, setDiscoverSummary] = useState<string | null>(null);
  const [showExamples, setShowExamples] = useState(false);

  // Flow states (step-by-step, never hangs!)
  const [stepLabel, setStepLabel] = useState<string | null>(null);
  const [preflight, setPreflight] = useState<PreflightResult | null>(null);
  const [generatedEndpoint, setGeneratedEndpoint] = useState<Omit<
    EndpointRecord,
    "originSecret"
  > | null>(null);
  const [generatedSecret, setGeneratedSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Before vs After test stage
  const [directTestResult, setDirectTestResult] = useState<{
    status: number;
    label: string;
    detail: string;
  } | null>(null);
  const [recoilTestResult, setRecoilTestResult] = useState<{
    status: number;
    cost: string;
    summaryFields: Array<[string, string]>;
  } | null>(null);
  const [testingDirect, setTestingDirect] = useState(false);
  const [testingRecoil, setTestingRecoil] = useState(false);

  const refreshData = useCallback(async () => {
    try {
      // Strict isolation:
      // - Wallet connected -> ONLY links created by this wallet
      // - Disconnected     -> ONLY built-in demo links (never leaks private wallet links)
      const url = walletAddress
        ? `${GATEWAY_URL}/api/endpoints?creator=${encodeURIComponent(walletAddress)}`
        : `${GATEWAY_URL}/api/endpoints?demoOnly=true`;
      const res = await fetch(url);
      if (res.ok) {
        const data = (await res.json()) as {
          endpoints: Omit<EndpointRecord, "originSecret">[];
        };
        setEndpoints(data.endpoints);
        setGatewayOnline(true);
        setGeneratedEndpoint((prev) => {
          if (prev && data.endpoints.some((e) => e.slug === prev.slug)) return prev;
          return data.endpoints[0] ?? null;
        });
      }
    } catch {
      setGatewayOnline(false);
    }

    if (walletAddress) {
      await refreshBalances();
    }
  }, [walletAddress, refreshBalances]);

  // Clear demo prefill whenever a real wallet connects; restore demo defaults on disconnect
  useEffect(() => {
    if (walletAddress) {
      setName((prev) => (prev === "Lagos Exchange Rates" ? "" : prev));
      setOriginUrl((prev) => (prev.includes("/mock-origin/") ? "" : prev));
      setShowExamples(false);
    } else {
      setName("Lagos Exchange Rates");
      setOriginUrl(`${GATEWAY_URL}/mock-origin/fx-rates`);
    }
    setPreflight(null);
    setFeedback(null);
    setDirectTestResult(null);
    setRecoilTestResult(null);
  }, [walletAddress]);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  function slugify(str: string) {
    return (
      str
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "my-paid-link"
    );
  }

  async function handleAutoDetect() {
    if (!originUrl.trim()) return;
    setDiscovering(true);
    setDiscoverSummary(null);
    try {
      const res = await fetch(`${GATEWAY_URL}/api/discover`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          originUrl: originUrl.trim(),
          ...(useExistingKey && !keyInUrl && authSecret.trim()
            ? { originAuthHeader: authHeader.trim(), originSecret: authSecret.trim() }
            : {}),
        }),
      });
      const data = (await res.json()) as {
        suggestedMethod?: "GET" | "POST";
        suggestedKeyInUrl?: boolean;
        suggestedSampleInput?: string;
        humanSummary?: string;
      };
      if (data.suggestedMethod) setMethod(data.suggestedMethod);
      if (data.suggestedKeyInUrl) {
        setUseExistingKey(true);
        setKeyInUrl(true);
      }
      if (data.suggestedSampleInput !== undefined) {
        setSampleInput(data.suggestedSampleInput);
      }
      if (data.humanSummary) setDiscoverSummary(data.humanSummary);
    } catch {
      setDiscoverSummary("Could not auto-detect — make sure the local gateway is running.");
    } finally {
      setDiscovering(false);
    }
  }

  async function handleCreateLink(e: React.FormEvent) {
    e.preventDefault();
    setStepLabel("1/2 Checking link protection & API response...");
    setFeedback(null);
    setGeneratedSecret(null);
    setDirectTestResult(null);
    setRecoilTestResult(null);

    try {
      const slug = slugify(name);
      const priceRaw = parseUsdc(priceUsd).toString();
      const res = await fetch(`${GATEWAY_URL}/api/endpoints`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slug,
          name: name.trim(),
          creator: walletAddress ?? RECOIL_TREASURY_ADDRESS,
          originUrl: originUrl.trim(),
          method,
          pricePerCallUsdc: priceRaw,
          keyInUrl: useExistingKey && keyInUrl,
          sampleInput: sampleInput.trim() || undefined,
          ...(useExistingKey && !keyInUrl && authSecret.trim()
            ? { originAuthHeader: authHeader.trim(), originSecret: authSecret.trim() }
            : {}),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        preflight?: PreflightResult;
        endpoint?: Omit<EndpointRecord, "originSecret">;
        generatedSecret?: string;
      };
      if (data.preflight) setPreflight(data.preflight);
      if (!res.ok || !data.endpoint) {
        setFeedback(
          data.error ??
            "This link is currently open without protection. Lock it first so visitors cannot bypass payment."
        );
        return;
      }

      if (data.generatedSecret) {
        setGeneratedSecret(data.generatedSecret);
      }

      setGeneratedEndpoint(data.endpoint);

      // Only attempt on-chain registration if wallet has Arc Testnet USDC for gas!
      if (walletAddress && usdcBalance > 0n) {
        setStepLabel("2/2 Confirm in wallet on Arc Testnet...");
        try {
          await Promise.race([
            registerEndpointOnChain({
              account: walletAddress,
              endpointId: data.endpoint.endpointId,
              pricePerCall: BigInt(priceRaw),
            }),
            new Promise((_, reject) =>
              setTimeout(() => reject(new Error("Wallet prompt timed out")), 30_000)
            ),
          ]);
          setFeedback("Link verified & registered on Arc Testnet!");
        } catch (walletErr) {
          setFeedback(
            walletErr instanceof Error
              ? `Link is live on Recoil! (On-chain step skipped: ${walletErr.message.slice(0, 75)})`
              : "Link is live on Recoil!"
          );
        }
      } else if (walletAddress && usdcBalance === 0n) {
        setFeedback(
          "Link is live on Recoil! Claim free Arc Testnet USDC from 'Get Testnet USDC' above to also register it on-chain."
        );
      } else {
        setFeedback("Your new Recoil paid link is live and ready to test!");
      }

      await refreshData();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Could not create link");
    } finally {
      setStepLabel(null);
    }
  }

  async function testWithoutRecoil() {
    setTestingDirect(true);
    try {
      const target = generatedEndpoint?.originUrl ?? originUrl;
      const res = await fetch(target);
      if (res.status === 401 || res.status === 403) {
        setDirectTestResult({
          status: res.status,
          label: "Blocked — Direct access denied",
          detail: "Good! Nobody can bypass Recoil and grab your data for free.",
        });
      } else if (res.ok) {
        setDirectTestResult({
          status: res.status,
          label: "Exposed — Free access allowed",
          detail: "Anyone with this link could access it without paying.",
        });
      } else {
        setDirectTestResult({
          status: res.status,
          label: `Responded with status ${res.status}`,
          detail: "Direct request could not complete.",
        });
      }
    } catch {
      setDirectTestResult({
        status: 0,
        label: "Could not reach link",
        detail: "Make sure the gateway is running locally.",
      });
    } finally {
      setTestingDirect(false);
    }
  }

  async function testWithRecoil() {
    if (!generatedEndpoint) return;
    setTestingRecoil(true);
    try {
      const sessRes = await fetch(`${GATEWAY_URL}/api/sessions`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          endpointSlug: generatedEndpoint.slug,
          buyer: walletAddress ?? "0x1111111111111111111111111111111111111111",
          maxSpendUsdc: "1000000",
        }),
      });
      const { session } = (await sessRes.json()) as {
        session: { subKey: string };
      };

      const isPost = generatedEndpoint.method === "POST";
      const qs =
        !isPost && generatedEndpoint.sampleInput
          ? `?${generatedEndpoint.sampleInput.replace(/^\?/, "")}`
          : "";
      const callRes = await fetch(`${GATEWAY_URL}/p/${generatedEndpoint.slug}${qs}`, {
        method: generatedEndpoint.method,
        headers: {
          Authorization: `Bearer ${session.subKey}`,
          ...(isPost ? { "content-type": "application/json" } : {}),
        },
        ...(isPost ? { body: generatedEndpoint.sampleInput || "{}" } : {}),
      });
      const raw = (await callRes.json()) as unknown;
      const summaryFields: Array<[string, string]> = [];
      if (raw && typeof raw === "object" && !Array.isArray(raw)) {
        for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, 4)) {
          summaryFields.push([
            k,
            typeof v === "object" && v !== null ? JSON.stringify(v) : String(v),
          ]);
        }
      }
      setRecoilTestResult({
        status: callRes.status,
        cost: formatUsdc(callRes.headers.get("x-recoil-cost-usdc") ?? "0"),
        summaryFields,
      });
    } catch {
      setFeedback("Could not test link — make sure the local gateway is running.");
    } finally {
      setTestingRecoil(false);
    }
  }

  async function handleCashOut() {
    if (!walletAddress) return;
    setStepLabel("Sending earnings to your wallet...");
    try {
      await withdrawCreatorEarningsOnChain(walletAddress);
      setFeedback("Earnings sent to your wallet!");
      await refreshData();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Cash out failed");
    } finally {
      setStepLabel(null);
    }
  }

  const generatedUrl = generatedEndpoint
    ? `${GATEWAY_URL}/p/${generatedEndpoint.slug}`
    : null;

  function copyLink() {
    if (!generatedUrl) return;
    navigator.clipboard?.writeText(generatedUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function copySecret() {
    if (!generatedSecret) return;
    navigator.clipboard?.writeText(generatedSecret);
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 1800);
  }

  const busy = stepLabel !== null;

  return (
    <div className="arc-daylight-bg relative min-h-screen overflow-hidden text-slate-900">
      <div
        aria-hidden="true"
        className="animate-orb pointer-events-none fixed -left-20 top-20 h-96 w-96 rounded-full bg-sky-300/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="animate-orb-reverse pointer-events-none fixed -right-20 bottom-10 h-96 w-96 rounded-full bg-indigo-300/25 blur-3xl"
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
            to verify and test live links.
          </div>
        )}

        {/* Mode Indicator Banner */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                walletAddress
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-blue-100 text-blue-800"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  walletAddress ? "bg-emerald-500" : "bg-blue-500"
                }`}
              />
              {walletAddress
                ? "Personal Creator Dashboard (Your Wallet Only)"
                : "Interactive Demo Mode — Connect Wallet for Your Personal Dashboard"}
            </span>
          </div>

          {walletAddress && (
            <button
              type="button"
              onClick={() => setShowExamples((v) => !v)}
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              {showExamples ? "Hide test examples" : "Need a test link?"}
            </button>
          )}
        </div>

        {/* Full-Width 12-Column Split Workspace */}
        <div className="grid items-start gap-7 lg:grid-cols-12">
          {/* LEFT COLUMN (5 cols): Create Your Paid Link + Earnings */}
          <div className="space-y-6 lg:col-span-5">
            <MirrorCard className="animate-pop p-7">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-100 text-blue-600">
                  <Link2 className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900">
                    Create a Paid Link
                  </h1>
                  <p className="text-xs text-slate-500">
                    We verify your API link automatically and generate a protected paid URL.
                  </p>
                </div>
              </div>

              {/* Show examples by default ONLY in Demo Mode, or if toggled in Wallet Mode */}
              {(!walletAddress || showExamples) && (
                <div className="mt-5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setName("Lagos Exchange Rates");
                      setOriginUrl(`${GATEWAY_URL}/mock-origin/fx-rates`);
                      setPreflight(null);
                      setFeedback(null);
                    }}
                    className="rounded-xl border border-blue-200 bg-blue-50/80 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                  >
                    Use Protected Example
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setName("Open Demo Link");
                      setOriginUrl(`${GATEWAY_URL}/mock-origin/unprotected`);
                      setPreflight(null);
                      setFeedback(null);
                    }}
                    className="rounded-xl border border-rose-200 bg-rose-50/80 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                  >
                    Use Open Example (Blocked)
                  </button>
                </div>
              )}

              <form onSubmit={handleCreateLink} className="mt-5 space-y-4">
                <label className="block">
                  <span className="text-xs font-semibold text-slate-700">
                    1. Name your link
                  </span>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Lagos Exchange Rates"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 shadow-2xs outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                  />
                </label>

                <label className="block">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">
                      2. Paste your API link
                    </span>
                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-semibold">
                      {(["GET", "POST"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setMethod(m)}
                          className={`rounded-md px-2 py-0.5 transition ${
                            method === m
                              ? "bg-white text-blue-700 shadow-2xs"
                              : "text-slate-500 hover:text-slate-800"
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    required
                    value={originUrl}
                    onChange={(e) => setOriginUrl(e.target.value)}
                    placeholder="https://api.yoursite.com/v1/data"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-mono text-xs text-slate-800 shadow-2xs outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                  />
                </label>

                {/* Optional Bring Your Own API Key toggle */}
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                  <label className="flex cursor-pointer items-center justify-between text-xs font-semibold text-slate-700">
                    <span className="flex items-center gap-1.5">
                      <KeyRound className="h-3.5 w-3.5 text-blue-600" />
                      My API already uses an API key
                    </span>
                    <input
                      type="checkbox"
                      checked={useExistingKey}
                      onChange={(e) => setUseExistingKey(e.target.checked)}
                      className="h-4 w-4 accent-blue-600"
                    />
                  </label>
                  {useExistingKey && (
                    <div className="mt-3 space-y-2.5">
                      <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-semibold">
                        <button
                          type="button"
                          onClick={() => setKeyInUrl(false)}
                          className={`rounded-md px-2.5 py-1 transition ${
                            !keyInUrl ? "bg-blue-600 text-white" : "text-slate-600"
                          }`}
                        >
                          Key in Header
                        </button>
                        <button
                          type="button"
                          onClick={() => setKeyInUrl(true)}
                          className={`rounded-md px-2.5 py-1 transition ${
                            keyInUrl ? "bg-blue-600 text-white" : "text-slate-600"
                          }`}
                        >
                          Key in URL (e.g. Alchemy)
                        </button>
                      </div>
                      {!keyInUrl ? (
                        <div className="grid gap-2 sm:grid-cols-2">
                          <input
                            value={authHeader}
                            onChange={(e) => setAuthHeader(e.target.value)}
                            placeholder="Header (e.g. x-recoil-secret)"
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-800 outline-none focus:border-blue-500"
                          />
                          <input
                            type="text"
                            autoComplete="off"
                            value={authSecret}
                            onChange={(e) => setAuthSecret(e.target.value)}
                            placeholder="Paste your API secret/key"
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-800 outline-none focus:border-blue-500"
                          />
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-500">
                          Your private URL key will be hidden behind your Recoil link.
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Optional Sample Input + 1-Click Auto-Detect */}
                <div className="block">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700">
                      Sample Input for Callers{" "}
                      <span className="font-normal text-slate-400">(optional)</span>
                    </span>
                    <button
                      type="button"
                      disabled={discovering || !originUrl.trim()}
                      onClick={handleAutoDetect}
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 transition hover:bg-blue-100 disabled:opacity-45"
                    >
                      <Sparkles className="h-3 w-3" />
                      {discovering ? "Detecting..." : "Auto-Detect Input"}
                    </button>
                  </div>
                  <input
                    value={sampleInput}
                    onChange={(e) => setSampleInput(e.target.value)}
                    placeholder={
                      method === "POST"
                        ? 'Click "Auto-Detect Input" or paste example JSON'
                        : "Optional, e.g. city=nairobi"
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 font-mono text-xs text-slate-800 shadow-2xs outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                  />
                  {discoverSummary && (
                    <p className="mt-1.5 text-[11px] font-medium text-blue-700">
                      {discoverSummary}
                    </p>
                  )}
                </div>

                <label className="block">
                  <span className="text-xs font-semibold text-slate-700">
                    3. Price per use (USD)
                  </span>
                  <div className="mt-1.5 flex items-center gap-2">
                    {["0.01", "0.05", "0.10"].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setPriceUsd(preset)}
                        className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold transition ${
                          priceUsd === preset
                            ? "bg-blue-600 text-white shadow-sm"
                            : "border border-slate-200 bg-white text-slate-700 hover:border-blue-300"
                        }`}
                      >
                        ${preset}
                      </button>
                    ))}
                    <input
                      value={priceUsd}
                      onChange={(e) => setPriceUsd(e.target.value)}
                      className="w-24 rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-mono text-sm text-slate-900 outline-none focus:border-blue-500"
                    />
                  </div>
                </label>

                <button
                  type="submit"
                  disabled={busy}
                  className="btn-prism mt-2 flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-semibold disabled:opacity-50"
                >
                  <Sparkles className="h-4 w-4" />
                  {stepLabel ?? "Check & Create My Paid Link"}
                </button>
              </form>

              {/* Plain-English 2-Step Verification Result */}
              {preflight && (
                <div
                  className={`animate-pop mt-5 flex items-start gap-3 rounded-2xl border p-4 text-xs ${
                    preflight.status === "passed"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : preflight.status === "blocked"
                      ? "border-rose-200 bg-rose-50 text-rose-900"
                      : "border-amber-200 bg-amber-50 text-amber-900"
                  }`}
                >
                  {preflight.status === "passed" ? (
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  ) : preflight.status === "blocked" ? (
                    <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  )}
                  <div>
                    <div className="font-semibold">
                      {preflight.status === "passed"
                        ? preflight.verifiedApi
                          ? "Real API Verified & Protected"
                          : "Link Protection Verified"
                        : preflight.status === "blocked"
                        ? "Blocked Before Publishing"
                        : "Check Needed"}
                    </div>
                    <p className="mt-0.5 opacity-90">{feedback ?? preflight.reason}</p>
                  </div>
                </div>
              )}

              {/* One-Time Generated Secret for Creators Locking a New Backend */}
              {generatedSecret && (
                <div className="animate-pop mt-4 rounded-2xl border border-blue-200 bg-blue-50/80 p-4 text-xs">
                  <div className="font-semibold text-blue-950">
                    Your Private Lock Key (Add to your backend)
                  </div>
                  <p className="mt-1 text-blue-800/80">
                    Check for header <code>x-recoil-secret</code> matching this key so only
                    paid Recoil requests can enter:
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 font-mono text-[11px] text-slate-800">
                    <span className="truncate">{generatedSecret}</span>
                    <button
                      type="button"
                      onClick={copySecret}
                      className="shrink-0 font-sans font-semibold text-blue-600 hover:underline"
                    >
                      {copiedSecret ? "Copied!" : "Copy"}
                    </button>
                  </div>
                </div>
              )}
            </MirrorCard>

            {/* Simple Earnings Card */}
            <MirrorCard className="p-6">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                    <Wallet className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-xs font-medium text-slate-500">Your Earnings</div>
                    <div className="font-display text-2xl font-bold text-slate-900">
                      ${formatUsdc(creatorEarnings)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!walletAddress || creatorEarnings === 0n || busy}
                  onClick={handleCashOut}
                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Cash Out
                </button>
              </div>
            </MirrorCard>
          </div>

          {/* RIGHT COLUMN (7 cols): Generated Link + Live Before/After Test Stage */}
          <div className="space-y-6 lg:col-span-7">
            {/* Generated Recoil Link Hero Card */}
            <MirrorCard tilt className="p-7" glowColor="rgba(6, 182, 212, 0.16)">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    Your Recoil Paid Link
                  </span>
                  <h2 className="mt-2 font-display text-2xl font-bold text-slate-900">
                    {generatedEndpoint?.name ?? "No links created yet"}
                  </h2>
                </div>
                {generatedEndpoint && (
                  <Link
                    href={`/try?link=${generatedEndpoint.slug}`}
                    className="btn-prism inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold sm:text-sm"
                  >
                    Open in Try &amp; Pay
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </div>

              {generatedUrl ? (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200/80 bg-blue-50/70 px-4 py-3.5">
                  <span className="truncate font-mono text-sm font-medium text-blue-900">
                    {generatedUrl}
                  </span>
                  <button
                    type="button"
                    onClick={copyLink}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-blue-600 hover:text-white"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Copied!" : "Copy Link"}
                  </button>
                </div>
              ) : (
                <p className="mt-4 text-sm text-slate-500">
                  Add your API link on the left to generate your personal paid Recoil link.
                </p>
              )}
            </MirrorCard>

            {/* Interactive Side-by-Side Test Stage */}
            <MirrorCard className="p-7">
              <h3 className="font-display text-xl font-bold text-slate-900">
                Test Your Link: Without vs. With Recoil
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Compare calling your original link directly vs. calling your new Recoil link.
              </p>

              <div className="mt-6 grid gap-5 md:grid-cols-2">
                {/* WITHOUT Recoil */}
                <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white/90 p-5">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <Lock className="h-4 w-4 text-rose-500" />
                      1. Without Recoil
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Calls your original link directly without going through Recoil.
                    </p>
                    {directTestResult && (
                      <div className="animate-pop mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                        <div className="font-semibold text-slate-900">
                          {directTestResult.label}
                        </div>
                        <p className="mt-1 text-slate-600">{directTestResult.detail}</p>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={testingDirect || (!generatedEndpoint && !originUrl)}
                    onClick={testWithoutRecoil}
                    className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-800 transition hover:border-slate-300 hover:bg-slate-100 disabled:opacity-45"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {testingDirect ? "Testing..." : "Test Original Link"}
                  </button>
                </div>

                {/* WITH Recoil */}
                <div className="flex flex-col justify-between rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50/80 to-cyan-50/50 p-5">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-bold text-blue-950">
                      <Coins className="h-4 w-4 text-blue-600" />
                      2. With Your Recoil Link
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Verifies payment, unlocks your link, and delivers live data.
                    </p>
                    {recoilTestResult && (
                      <div className="animate-pop mt-4 rounded-xl border border-blue-200 bg-white p-3.5 text-xs shadow-2xs">
                        <div className="flex items-center justify-between font-semibold text-emerald-700">
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {recoilTestResult.status >= 200 && recoilTestResult.status < 300
                              ? `Paid $${recoilTestResult.cost}`
                              : `Error ${recoilTestResult.status} ($0.00)`}
                          </span>
                          <span className="font-mono text-slate-400">
                            HTTP {recoilTestResult.status}
                          </span>
                        </div>
                        {recoilTestResult.summaryFields.length > 0 && (
                          <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                            {recoilTestResult.summaryFields.map(([k, v]) => (
                              <div
                                key={k}
                                className="truncate rounded-lg bg-slate-50 px-2 py-1.5"
                              >
                                <div className="text-[10px] text-slate-400">{k}</div>
                                <div className="truncate font-mono text-[11px] font-semibold text-slate-800">
                                  {v}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={testingRecoil || !generatedEndpoint}
                    onClick={testWithRecoil}
                    className="btn-prism mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold disabled:opacity-45"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {testingRecoil ? "Calling..." : "Test With Recoil Link"}
                  </button>
                </div>
              </div>
            </MirrorCard>

            {/* Your Active Links */}
            <MirrorCard className="p-6">
              <h3 className="font-display text-base font-bold text-slate-900">
                {walletAddress
                  ? `Your Published Links (${endpoints.length})`
                  : `Demo Links (${endpoints.length})`}
              </h3>
              {endpoints.length === 0 ? (
                <div className="mt-4 rounded-2xl border border-dashed border-slate-200 py-8 text-center text-sm text-slate-400">
                  You haven’t published a paid link with this wallet yet. Add one on the left!
                </div>
              ) : (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {endpoints.map((ep) => (
                    <button
                      key={ep.slug}
                      type="button"
                      onClick={() => {
                        setGeneratedEndpoint(ep);
                        setDirectTestResult(null);
                        setRecoilTestResult(null);
                      }}
                      className={`rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 ${
                        generatedEndpoint?.slug === ep.slug
                          ? "border-blue-400 bg-blue-50/70 shadow-sm"
                          : "border-slate-200 bg-white/85 hover:border-blue-200"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-slate-900">
                          {ep.name}
                        </span>
                        <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                          ${formatUsdc(ep.pricePerCallUsdc)} / use
                        </span>
                      </div>
                      <div className="mt-1 truncate font-mono text-xs text-slate-500">
                        /p/{ep.slug}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </MirrorCard>
          </div>
        </div>
      </main>
    </div>
  );
}
