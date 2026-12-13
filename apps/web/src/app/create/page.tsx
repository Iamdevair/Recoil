"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Link2,
  Lock,
  Play,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import {
  RECOIL_TREASURY_ADDRESS,
  formatUsdc,
  parseUsdc,
  type EndpointRecord,
  type PreflightResult,
} from "@recoil/shared";
import { SiteFooter } from "@/components/SiteFooter";
import { TopNav } from "@/components/TopNav";
import { useWallet } from "@/components/WalletProvider";
import {
  GATEWAY_URL,
  registerEndpointOnChain,
  withdrawCreatorEarningsOnChain,
} from "@/lib/arc";

export default function CreateLinkPage() {
  const { walletAddress, usdcBalance, creatorEarnings, refreshBalances } =
    useWallet();
  const [endpoints, setEndpoints] = useState<
    Omit<EndpointRecord, "originSecret">[]
  >([]);
  const [gatewayOnline, setGatewayOnline] = useState(true);

  const [name, setName] = useState("Lagos Exchange Rates");
  const [originUrl, setOriginUrl] = useState(
    `${GATEWAY_URL}/mock-origin/fx-rates`
  );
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

  const [touched, setTouched] = useState<{
    name?: boolean;
    originUrl?: boolean;
    priceUsd?: boolean;
  }>({});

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
      const url = walletAddress
        ? `${GATEWAY_URL}/api/endpoints?creator=${encodeURIComponent(
            walletAddress
          )}`
        : `${GATEWAY_URL}/api/endpoints?demoOnly=true`;
      const res = await fetch(url);
      if (res.ok) {
        const data = (await res.json()) as {
          endpoints: Omit<EndpointRecord, "originSecret">[];
        };
        setEndpoints(data.endpoints);
        setGatewayOnline(true);
        setGeneratedEndpoint((prev) => {
          if (prev && data.endpoints.some((e) => e.slug === prev.slug)) {
            return prev;
          }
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

  useEffect(() => {
    if (walletAddress) {
      setName((prev) => (prev === "Lagos Exchange Rates" ? "" : prev));
      setOriginUrl((prev) => (prev.includes("/mock-origin/") ? "" : prev));
      setShowExamples(false);
    } else {
      setName("Lagos Exchange Rates");
      setOriginUrl(`${GATEWAY_URL}/mock-origin/fx-rates`);
    }
    setTouched({});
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

  function getNameError() {
    if (!touched.name) return null;
    if (!name.trim()) return "Enter a name for your link.";
    return null;
  }

  function getUrlError() {
    if (!touched.originUrl) return null;
    const trimmed = originUrl.trim();
    if (!trimmed) return "Enter the origin API URL to protect.";
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return "URL must start with https:// or http://.";
      }
    } catch {
      return "Enter a valid URL starting with https:// or http://.";
    }
    return null;
  }

  function getPriceError() {
    if (!touched.priceUsd) return null;
    const num = Number(priceUsd);
    if (!priceUsd.trim() || Number.isNaN(num) || num <= 0) {
      return "Enter a USDC price above 0 (for example 0.01).";
    }
    return null;
  }

  const nameError = getNameError();
  const urlError = getUrlError();
  const priceError = getPriceError();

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
            ? {
                originAuthHeader: authHeader.trim(),
                originSecret: authSecret.trim(),
              }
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
      setDiscoverSummary(
        "Could not auto-detect. Confirm the local gateway is running."
      );
    } finally {
      setDiscovering(false);
    }
  }

  async function handleCreateLink(e: React.FormEvent) {
    e.preventDefault();
    setTouched({ name: true, originUrl: true, priceUsd: true });

    const trimmedName = name.trim();
    const trimmedUrl = originUrl.trim();
    const parsedPrice = Number(priceUsd);
    let urlValid = false;
    try {
      const u = new URL(trimmedUrl);
      urlValid = u.protocol === "http:" || u.protocol === "https:";
    } catch {
      urlValid = false;
    }

    if (
      !trimmedName ||
      !urlValid ||
      Number.isNaN(parsedPrice) ||
      parsedPrice <= 0
    ) {
      return;
    }

    setStepLabel("Checking origin protection…");
    setFeedback(null);
    setGeneratedSecret(null);
    setDirectTestResult(null);
    setRecoilTestResult(null);

    try {
      const slug = slugify(trimmedName);
      const priceRaw = parseUsdc(priceUsd).toString();
      const res = await fetch(`${GATEWAY_URL}/api/endpoints`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slug,
          name: trimmedName,
          creator: walletAddress ?? RECOIL_TREASURY_ADDRESS,
          originUrl: trimmedUrl,
          method,
          pricePerCallUsdc: priceRaw,
          keyInUrl: useExistingKey && keyInUrl,
          sampleInput: sampleInput.trim() || undefined,
          ...(useExistingKey && !keyInUrl && authSecret.trim()
            ? {
                originAuthHeader: authHeader.trim(),
                originSecret: authSecret.trim(),
              }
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
            "This link responded without protection. Lock the origin first so callers cannot bypass payment."
        );
        return;
      }

      if (data.generatedSecret) {
        setGeneratedSecret(data.generatedSecret);
      }

      setGeneratedEndpoint(data.endpoint);

      if (walletAddress && usdcBalance > 0n) {
        setStepLabel("Confirming on Arc Testnet…");
        try {
          await Promise.race([
            registerEndpointOnChain({
              account: walletAddress,
              endpointId: data.endpoint.endpointId,
              pricePerCall: BigInt(priceRaw),
            }),
            new Promise((_, reject) =>
              setTimeout(
                () => reject(new Error("Wallet prompt timed out")),
                30_000
              )
            ),
          ]);
          setFeedback("Link verified and registered on Arc Testnet.");
        } catch (walletErr) {
          setFeedback(
            walletErr instanceof Error
              ? `Link published on Recoil. On-chain step skipped: ${walletErr.message.slice(
                  0,
                  75
                )}`
              : "Link published on Recoil."
          );
        }
      } else if (walletAddress && usdcBalance === 0n) {
        setFeedback(
          "Link published on Recoil. Claim Arc Testnet USDC from Testnet USDC above to also register it on-chain."
        );
      } else {
        setFeedback("Your paid Recoil link is live and ready to test.");
      }

      await refreshData();
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : "Could not create link."
      );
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
          label: "Blocked at origin",
          detail:
            "Direct requests are rejected. Callers cannot bypass your Recoil link.",
        });
      } else if (res.ok) {
        setDirectTestResult({
          status: res.status,
          label: "Exposed to public",
          detail: "Anyone with this URL can read responses without paying.",
        });
      } else {
        setDirectTestResult({
          status: res.status,
          label: `Responded with HTTP ${res.status}`,
          detail: "Direct request did not return data.",
        });
      }
    } catch {
      setDirectTestResult({
        status: 0,
        label: "Origin unreachable",
        detail: "Verify the local gateway is running.",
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
      const callRes = await fetch(
        `${GATEWAY_URL}/p/${generatedEndpoint.slug}${qs}`,
        {
          method: generatedEndpoint.method,
          headers: {
            Authorization: `Bearer ${session.subKey}`,
            ...(isPost ? { "content-type": "application/json" } : {}),
          },
          ...(isPost ? { body: generatedEndpoint.sampleInput || "{}" } : {}),
        }
      );
      const raw = (await callRes.json()) as unknown;
      const summaryFields: Array<[string, string]> = [];
      if (raw && typeof raw === "object" && !Array.isArray(raw)) {
        for (const [k, v] of Object.entries(
          raw as Record<string, unknown>
        ).slice(0, 4)) {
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
      setFeedback(
        "Could not call link. Verify the local gateway is running."
      );
    } finally {
      setTestingRecoil(false);
    }
  }

  async function handleCashOut() {
    if (!walletAddress) return;
    setStepLabel("Sending earnings to wallet…");
    try {
      await withdrawCreatorEarningsOnChain(walletAddress);
      setFeedback("Earnings settled to your wallet.");
      await refreshData();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Withdrawal failed.");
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
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <TopNav />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-8 sm:px-8 sm:py-12">
        {!gatewayOnline && (
          <div className="mb-6 rounded-[var(--radius-md)] border border-line bg-notice-soft px-5 py-3.5 text-sm text-notice">
            Local gateway is offline. Run{" "}
            <code className="rounded-[var(--radius-sm)] bg-surface px-1.5 py-0.5 font-mono text-xs text-ink">
              npm run dev:gateway
            </code>{" "}
            to verify origins and test live links.
          </div>
        )}

        {/* Mode Bar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex min-h-[36px] items-center gap-2 rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink">
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${
                walletAddress ? "bg-success" : "bg-accent"
              }`}
            />
            {walletAddress
              ? "Wallet mode (showing links for your address)"
              : "Demo mode (connect wallet to publish to your own address)"}
          </div>

          {walletAddress && (
            <button
              type="button"
              onClick={() => setShowExamples((v) => !v)}
              className="btn-quiet text-xs"
            >
              {showExamples ? "Hide test examples" : "Load test examples"}
            </button>
          )}
        </div>

        {/* 12-Column Split Workspace */}
        <div className="grid items-start gap-8 lg:grid-cols-12">
          {/* LEFT COLUMN (5 cols): Create Form + Creator Earnings */}
          <div className="space-y-6 lg:col-span-5">
            <section className="animate-settle rounded-[var(--radius-lg)] border border-line bg-surface p-6 sm:p-8">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-line bg-surface-subtle text-ink">
                  <Link2 className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <div>
                  <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">
                    Create a paid link
                  </h1>
                  <p className="mt-1 text-sm text-ink-muted">
                    Recoil runs Origin-Lock preflight on your URL before issuing
                    a paid proxy endpoint.
                  </p>
                </div>
              </div>

              {(!walletAddress || showExamples) && (
                <div className="mt-5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setName("Lagos Exchange Rates");
                      setOriginUrl(`${GATEWAY_URL}/mock-origin/fx-rates`);
                      setTouched({});
                      setPreflight(null);
                      setFeedback(null);
                    }}
                    className="btn-secondary text-xs"
                  >
                    Load protected example
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setName("Open Demo Link");
                      setOriginUrl(`${GATEWAY_URL}/mock-origin/unprotected`);
                      setTouched({});
                      setPreflight(null);
                      setFeedback(null);
                    }}
                    className="btn-secondary text-xs text-danger"
                  >
                    Load open example
                  </button>
                </div>
              )}

              <form
                onSubmit={handleCreateLink}
                noValidate
                className="mt-6 space-y-5"
              >
                {/* Link Name */}
                <div>
                  <label
                    htmlFor="link-name"
                    className="block text-sm font-semibold text-ink"
                  >
                    Link name
                  </label>
                  <input
                    id="link-name"
                    type="text"
                    required
                    value={name}
                    onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Lagos Exchange Rates"
                    aria-invalid={Boolean(nameError)}
                    aria-describedby={nameError ? "link-name-error" : undefined}
                    className="mt-1.5 min-h-[44px] w-full rounded-[var(--radius-md)] border border-line-control bg-surface px-3.5 py-2.5 text-sm text-ink transition-colors duration-150 focus:border-accent"
                  />
                  {nameError && (
                    <p
                      id="link-name-error"
                      className="mt-1.5 text-xs font-semibold text-danger"
                    >
                      {nameError}
                    </p>
                  )}
                </div>

                {/* Origin URL + HTTP Method */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="origin-url"
                      className="block text-sm font-semibold text-ink"
                    >
                      Origin API URL
                    </label>
                    <div
                      role="group"
                      aria-label="HTTP method"
                      className="inline-flex rounded-[var(--radius-md)] border border-line-control bg-surface-subtle p-1"
                    >
                      {(["GET", "POST"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          aria-pressed={method === m}
                          onClick={() => setMethod(m)}
                          className={`min-h-[36px] min-w-[48px] rounded-[var(--radius-sm)] px-2.5 font-mono text-xs font-semibold transition-colors duration-150 ${
                            method === m
                              ? "bg-surface text-ink"
                              : "text-ink-muted hover:text-ink"
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    id="origin-url"
                    type="url"
                    required
                    value={originUrl}
                    onBlur={() =>
                      setTouched((t) => ({ ...t, originUrl: true }))
                    }
                    onChange={(e) => setOriginUrl(e.target.value)}
                    placeholder="https://api.example.com/v1/data"
                    aria-invalid={Boolean(urlError)}
                    aria-describedby={urlError ? "origin-url-error" : undefined}
                    className="mt-1.5 min-h-[44px] w-full rounded-[var(--radius-md)] border border-line-control bg-surface px-3.5 py-2.5 font-mono text-xs text-ink transition-colors duration-150 focus:border-accent"
                  />
                  {urlError && (
                    <p
                      id="origin-url-error"
                      className="mt-1.5 text-xs font-semibold text-danger"
                    >
                      {urlError}
                    </p>
                  )}
                </div>

                {/* Optional Existing Key */}
                <div className="rounded-[var(--radius-md)] border border-line bg-surface-subtle p-4">
                  <label
                    htmlFor="existing-key-toggle"
                    className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 text-sm font-semibold text-ink"
                  >
                    <span className="flex items-center gap-2">
                      <KeyRound
                        className="h-4 w-4 text-ink-muted"
                        strokeWidth={1.75}
                      />
                      My API already uses an API key
                    </span>
                    <input
                      id="existing-key-toggle"
                      type="checkbox"
                      checked={useExistingKey}
                      onChange={(e) => setUseExistingKey(e.target.checked)}
                      className="h-5 w-5 accent-[var(--accent)]"
                    />
                  </label>

                  {useExistingKey && (
                    <div className="mt-3 space-y-3 border-t border-line pt-3">
                      <div
                        role="group"
                        aria-label="Key placement"
                        className="inline-flex rounded-[var(--radius-md)] border border-line-control bg-surface p-1"
                      >
                        <button
                          type="button"
                          aria-pressed={!keyInUrl}
                          onClick={() => setKeyInUrl(false)}
                          className={`min-h-[36px] rounded-[var(--radius-sm)] px-3 text-xs font-semibold ${
                            !keyInUrl
                              ? "bg-accent text-white"
                              : "text-ink-muted hover:text-ink"
                          }`}
                        >
                          Key in header
                        </button>
                        <button
                          type="button"
                          aria-pressed={keyInUrl}
                          onClick={() => setKeyInUrl(true)}
                          className={`min-h-[36px] rounded-[var(--radius-sm)] px-3 text-xs font-semibold ${
                            keyInUrl
                              ? "bg-accent text-white"
                              : "text-ink-muted hover:text-ink"
                          }`}
                        >
                          Key in URL
                        </button>
                      </div>

                      {!keyInUrl ? (
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="auth-header"
                              className="block text-xs font-semibold text-ink"
                            >
                              Header name
                            </label>
                            <input
                              id="auth-header"
                              type="text"
                              value={authHeader}
                              onChange={(e) => setAuthHeader(e.target.value)}
                              placeholder="x-recoil-secret"
                              className="mt-1 min-h-[44px] w-full rounded-[var(--radius-sm)] border border-line-control bg-surface px-3 py-2 font-mono text-xs text-ink"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="auth-secret"
                              className="block text-xs font-semibold text-ink"
                            >
                              API secret or key
                            </label>
                            <input
                              id="auth-secret"
                              type="text"
                              autoComplete="off"
                              value={authSecret}
                              onChange={(e) => setAuthSecret(e.target.value)}
                              placeholder="sk_live_..."
                              className="mt-1 min-h-[44px] w-full rounded-[var(--radius-sm)] border border-line-control bg-surface px-3 py-2 font-mono text-xs text-ink"
                            />
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs leading-relaxed text-ink-muted">
                          Your URL-embedded key stays on the Recoil gateway and
                          is stripped from buyer-facing links.
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Sample Input + Auto-Detect */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="sample-input"
                      className="block text-sm font-semibold text-ink"
                    >
                      Sample input{" "}
                      <span className="font-normal text-ink-muted">
                        (optional)
                      </span>
                    </label>
                    <button
                      type="button"
                      disabled={discovering || !originUrl.trim()}
                      onClick={handleAutoDetect}
                      className="btn-secondary min-h-[36px] px-3 py-1 text-xs"
                    >
                      <ScanSearch className="h-3.5 w-3.5" strokeWidth={1.75} />
                      {discovering ? "Detecting…" : "Auto-detect input"}
                    </button>
                  </div>
                  <input
                    id="sample-input"
                    type="text"
                    value={sampleInput}
                    onChange={(e) => setSampleInput(e.target.value)}
                    placeholder={
                      method === "POST" ? '{"city":"Lagos"}' : "city=nairobi"
                    }
                    className="mt-1.5 min-h-[44px] w-full rounded-[var(--radius-md)] border border-line-control bg-surface px-3.5 py-2.5 font-mono text-xs text-ink transition-colors duration-150 focus:border-accent"
                  />
                  {discoverSummary && (
                    <p className="mt-1.5 text-xs font-semibold text-ink-muted">
                      {discoverSummary}
                    </p>
                  )}
                </div>

                {/* Price per 2xx call */}
                <div>
                  <label
                    htmlFor="price-usdc"
                    className="block text-sm font-semibold text-ink"
                  >
                    Price per 2xx call (USDC)
                  </label>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    {["0.01", "0.05", "0.10"].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        aria-pressed={priceUsd === preset}
                        onClick={() => {
                          setPriceUsd(preset);
                          setTouched((t) => ({ ...t, priceUsd: true }));
                        }}
                        className={`min-h-[44px] rounded-[var(--radius-md)] border px-4 font-mono text-xs font-semibold tabular-nums transition-colors duration-150 ${
                          priceUsd === preset
                            ? "border-accent bg-accent text-white"
                            : "border-line-control bg-surface text-ink hover:bg-surface-subtle"
                        }`}
                      >
                        ${preset}
                      </button>
                    ))}
                    <input
                      id="price-usdc"
                      type="text"
                      inputMode="decimal"
                      value={priceUsd}
                      onBlur={() =>
                        setTouched((t) => ({ ...t, priceUsd: true }))
                      }
                      onChange={(e) => setPriceUsd(e.target.value)}
                      placeholder="0.01"
                      aria-invalid={Boolean(priceError)}
                      aria-describedby={
                        priceError ? "price-usdc-error" : undefined
                      }
                      className="min-h-[44px] w-28 rounded-[var(--radius-md)] border border-line-control bg-surface px-3 py-2 font-mono text-sm tabular-nums text-ink focus:border-accent"
                    />
                  </div>
                  {priceError && (
                    <p
                      id="price-usdc-error"
                      className="mt-1.5 text-xs font-semibold text-danger"
                    >
                      {priceError}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="btn-primary w-full text-sm"
                >
                  <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
                  {stepLabel ?? "Verify and create paid link"}
                </button>
              </form>

              {/* Preflight Banner */}
              {preflight && (
                <div
                  aria-live="polite"
                  className={`animate-settle mt-5 flex items-start gap-3 rounded-[var(--radius-md)] border p-4 text-sm ${
                    preflight.status === "passed"
                      ? "border-success/30 bg-success-soft text-success"
                      : preflight.status === "blocked"
                      ? "border-danger/30 bg-danger-soft text-danger"
                      : "border-line bg-notice-soft text-notice"
                  }`}
                >
                  {preflight.status === "passed" ? (
                    <ShieldCheck
                      className="mt-0.5 h-5 w-5 shrink-0"
                      strokeWidth={1.75}
                    />
                  ) : preflight.status === "blocked" ? (
                    <ShieldAlert
                      className="mt-0.5 h-5 w-5 shrink-0"
                      strokeWidth={1.75}
                    />
                  ) : (
                    <AlertTriangle
                      className="mt-0.5 h-5 w-5 shrink-0"
                      strokeWidth={1.75}
                    />
                  )}
                  <div>
                    <div className="font-semibold">
                      {preflight.status === "passed"
                        ? preflight.verifiedApi
                          ? "API verified and protected"
                          : "Link protection verified"
                        : preflight.status === "blocked"
                        ? "Blocked before publishing"
                        : "Review required"}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-ink">
                      {feedback ?? preflight.reason}
                    </p>
                  </div>
                </div>
              )}

              {!preflight && feedback && (
                <div
                  aria-live="polite"
                  className="animate-settle mt-5 rounded-[var(--radius-md)] border border-line bg-notice-soft p-4 text-xs font-semibold text-notice"
                >
                  {feedback}
                </div>
              )}

              {/* Generated Secret */}
              {generatedSecret && (
                <div className="animate-settle mt-4 rounded-[var(--radius-md)] border border-line bg-surface-subtle p-4">
                  <div className="text-sm font-semibold text-ink">
                    Origin lock key (add to your backend)
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                    Verify the{" "}
                    <code className="rounded-[var(--radius-sm)] bg-surface px-1 py-0.5 font-mono text-ink">
                      x-recoil-secret
                    </code>{" "}
                    header matches this value so direct unbilled traffic returns
                    HTTP 401.
                  </p>
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-2">
                    <span className="truncate font-mono text-xs text-ink">
                      {generatedSecret}
                    </span>
                    <button
                      type="button"
                      onClick={copySecret}
                      className="btn-secondary min-h-[36px] shrink-0 px-3 py-1 text-xs"
                    >
                      {copiedSecret ? "Copied" : "Copy"}
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Creator Earnings Card */}
            <section className="rounded-[var(--radius-lg)] border border-line bg-surface p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-line bg-surface-subtle text-ink">
                    <Wallet className="h-5 w-5" strokeWidth={1.75} />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-ink-muted">
                      Available creator earnings
                    </div>
                    <div className="font-mono text-2xl font-semibold tabular-nums text-ink">
                      ${formatUsdc(creatorEarnings)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!walletAddress || creatorEarnings === 0n || busy}
                  onClick={handleCashOut}
                  className="btn-secondary text-sm"
                >
                  Withdraw earnings
                </button>
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN (7 cols): Generated Link + Test Comparison + Published Links */}
          <div className="space-y-6 lg:col-span-7">
            {/* Generated Link Box */}
            <section className="rounded-[var(--radius-lg)] border border-line bg-surface p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-success">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full bg-success"
                    />
                    Published Recoil endpoint
                  </span>
                  <h2 className="mt-1.5 font-display text-2xl font-semibold text-ink">
                    {generatedEndpoint?.name ?? "No links created yet"}
                  </h2>
                </div>
                {generatedEndpoint && (
                  <Link
                    href={`/try?link=${generatedEndpoint.slug}`}
                    className="btn-primary text-sm"
                  >
                    Open in try and pay
                    <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                  </Link>
                )}
              </div>

              {generatedUrl ? (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-line bg-surface-subtle p-3">
                  <span className="min-w-0 flex-1 truncate font-mono text-sm text-ink">
                    {generatedUrl}
                  </span>
                  <button
                    type="button"
                    onClick={copyLink}
                    className="btn-secondary min-h-[44px] shrink-0 text-xs"
                  >
                    {copied ? (
                      <Check className="h-4 w-4 text-success" strokeWidth={1.75} />
                    ) : (
                      <Copy className="h-4 w-4" strokeWidth={1.75} />
                    )}
                    {copied ? "Copied" : "Copy link"}
                  </button>
                </div>
              ) : (
                <p className="mt-4 text-sm text-ink-muted">
                  Submit an API link on the left to generate a protected Recoil
                  URL.
                </p>
              )}
            </section>

            {/* Side-by-Side Test Stage */}
            <section className="rounded-[var(--radius-lg)] border border-line bg-surface p-6 sm:p-8">
              <h2 className="font-display text-xl font-semibold text-ink">
                Verify direct access versus Recoil
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                Confirm your origin blocks unauthenticated requests while your
                Recoil URL pays and delivers live JSON.
              </p>

              <div className="mt-6 grid gap-5 md:grid-cols-2">
                {/* Direct */}
                <div className="flex flex-col justify-between rounded-[var(--radius-md)] border border-line bg-surface-subtle p-5">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                      <Lock
                        className="h-4 w-4 text-danger"
                        strokeWidth={1.75}
                      />
                      Direct to origin
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                      Calls your underlying URL directly with no payment token.
                    </p>
                    {directTestResult && (
                      <div className="animate-settle mt-4 rounded-[var(--radius-sm)] border border-line bg-surface p-3.5 text-xs">
                        <div className="flex items-center justify-between font-semibold text-ink">
                          <span>{directTestResult.label}</span>
                          <span className="font-mono tabular-nums text-ink-muted">
                            HTTP {directTestResult.status}
                          </span>
                        </div>
                        <p className="mt-1 text-ink-muted">
                          {directTestResult.detail}
                        </p>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={
                      testingDirect || (!generatedEndpoint && !originUrl)
                    }
                    onClick={testWithoutRecoil}
                    className="btn-secondary mt-5 w-full text-xs"
                  >
                    <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {testingDirect ? "Testing origin…" : "Test direct access"}
                  </button>
                </div>

                {/* With Recoil */}
                <div className="flex flex-col justify-between rounded-[var(--radius-md)] border border-line bg-surface p-5">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                      <CheckCircle2
                        className="h-4 w-4 text-success"
                        strokeWidth={1.75}
                      />
                      Through Recoil link
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                      Opens a temporary session, authorizes payment, and unlocks
                      the upstream response.
                    </p>
                    {recoilTestResult && (
                      <div className="animate-settle mt-4 rounded-[var(--radius-sm)] border border-line bg-surface-subtle p-3.5 text-xs">
                        <div className="flex items-center justify-between font-semibold">
                          <span
                            className={
                              recoilTestResult.status >= 200 &&
                              recoilTestResult.status < 300
                                ? "text-success"
                                : "text-notice"
                            }
                          >
                            {recoilTestResult.status >= 200 &&
                            recoilTestResult.status < 300
                              ? `Paid $${recoilTestResult.cost}`
                              : `Error ${recoilTestResult.status} ($0.00)`}
                          </span>
                          <span className="font-mono tabular-nums text-ink-muted">
                            HTTP {recoilTestResult.status}
                          </span>
                        </div>
                        {recoilTestResult.summaryFields.length > 0 && (
                          <div className="mt-2.5 grid grid-cols-2 gap-2">
                            {recoilTestResult.summaryFields.map(([k, v]) => (
                              <div
                                key={k}
                                className="truncate rounded-[var(--radius-sm)] border border-line bg-surface px-2.5 py-1.5"
                              >
                                <div className="text-xs text-ink-muted">
                                  {k}
                                </div>
                                <div className="truncate font-mono text-xs font-semibold text-ink">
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
                    className="btn-primary mt-5 w-full text-xs"
                  >
                    <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {testingRecoil ? "Calling Recoil…" : "Test Recoil link"}
                  </button>
                </div>
              </div>
            </section>

            {/* Published Links List */}
            <section className="rounded-[var(--radius-lg)] border border-line bg-surface p-6">
              <h2 className="text-base font-semibold text-ink">
                {walletAddress
                  ? `Your published links (${endpoints.length})`
                  : `Demo links (${endpoints.length})`}
              </h2>
              {endpoints.length === 0 ? (
                <div className="mt-4 rounded-[var(--radius-md)] border border-dashed border-line p-8 text-center text-sm text-ink-muted">
                  No paid links published for this wallet yet. Add one using the
                  form on the left.
                </div>
              ) : (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {endpoints.map((ep) => {
                    const selected = generatedEndpoint?.slug === ep.slug;
                    return (
                      <button
                        key={ep.slug}
                        type="button"
                        onClick={() => {
                          setGeneratedEndpoint(ep);
                          setDirectTestResult(null);
                          setRecoilTestResult(null);
                        }}
                        className={`min-h-[44px] rounded-[var(--radius-md)] border p-4 text-left transition-colors duration-150 ${
                          selected
                            ? "border-accent bg-accent-soft"
                            : "border-line bg-surface hover:bg-surface-subtle"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-ink">
                            {ep.name}
                          </span>
                          <span className="font-mono text-xs font-semibold tabular-nums text-ink">
                            ${formatUsdc(ep.pricePerCallUsdc)} / call
                          </span>
                        </div>
                        <div className="mt-1 truncate font-mono text-xs text-ink-muted">
                          /p/{ep.slug}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
