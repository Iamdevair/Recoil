import { createPublicClient, createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { erc20UsdcAbi, recoilVaultAbi } from "./abi";
import {
  ARC_TESTNET_CHAIN_ID,
  ARC_TESTNET_USDC_ADDRESS,
  RECOIL_VAULT_ADDRESS,
  createArcTestnetChain,
} from "./chain";
import type { SessionMandate, X402Challenge } from "./types";
import {
  X402_HEADERS,
  X402_VERSION,
  encodeX402Header,
  getUsdcTransferAuthTypedData,
  parseX402ChallengeFromResponse,
  type X402ExactAuthorization,
  type X402PaymentPayload,
  type X402PaymentRequirements,
} from "./x402";

const DEFAULT_DEMO_BUYER =
  "0x1111111111111111111111111111111111111111" as const;

function randomBytes32(): `0x${string}` {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  return `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    ""
  )}`;
}

function extractSlugFromUrl(urlStr: string): string | null {
  try {
    const parsed = new URL(urlStr);
    const match = /^\/p\/([^/]+)/.exec(parsed.pathname);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

export interface RecoilClientConfig {
  gatewayUrl?: string;
  mode?: "session" | "exact";
  privateKey?: `0x${string}`;
  buyerAddress?: `0x${string}`;
  rpcUrl?: string;
  onChain?: boolean;
  maxSpendPerEndpointUsdc?: string | bigint;
  maxPricePerCallUsdc?: string | bigint;
  sessionTtlSeconds?: number;
  autoRenewSession?: boolean;
  fetchImpl?: typeof fetch;
}

export interface RecoilClient {
  fetch: (input: string | URL, init?: RequestInit) => Promise<Response>;
  callMcpTool: (
    slug: string,
    args?: Record<string, unknown>,
    gatewayOverride?: string
  ) => Promise<Response>;
  refundSession: (
    slug: string
  ) => Promise<{ session: SessionMandate; refundedUsdc: string }>;
  getCachedSessions: () => Record<string, SessionMandate>;
}

export function createRecoilClient(
  config: RecoilClientConfig = {}
): RecoilClient {
  const mode = config.mode ?? "session";
  const fetchImpl = config.fetchImpl ?? globalThis.fetch.bind(globalThis);
  const rpcUrl = config.rpcUrl ?? "https://rpc.testnet.arc.network";
  const maxSpendDefault = BigInt(config.maxSpendPerEndpointUsdc ?? "1000000");
  const maxPriceGuard =
    config.maxPricePerCallUsdc !== undefined
      ? BigInt(config.maxPricePerCallUsdc)
      : null;
  const ttlSeconds = config.sessionTtlSeconds ?? 86_400;
  const autoRenewSession = config.autoRenewSession ?? false;

  const account = config.privateKey
    ? privateKeyToAccount(config.privateKey)
    : null;
  const buyerAddress =
    account?.address ?? config.buyerAddress ?? DEFAULT_DEMO_BUYER;

  const sessionCache = new Map<string, SessionMandate>();

  function resolveOrigin(urlStr: string): string {
    if (config.gatewayUrl) {
      return config.gatewayUrl.replace(/\/$/, "");
    }
    return new URL(urlStr).origin;
  }

  function enforcePriceGuard(priceRaw: string) {
    if (maxPriceGuard !== null && BigInt(priceRaw) > maxPriceGuard) {
      throw new Error(
        `Endpoint price (${priceRaw}) exceeds maxPricePerCallUsdc guardrail (${maxPriceGuard.toString()})`
      );
    }
  }

  async function createSessionForEndpoint(params: {
    origin: string;
    endpointSlug: string;
    endpointId: `0x${string}`;
    pricePerCallUsdc: string;
    vaultAddress: `0x${string}`;
    asset: `0x${string}`;
    sessionEndpoint: string;
  }): Promise<SessionMandate> {
    const price = BigInt(params.pricePerCallUsdc);
    const maxSpend = maxSpendDefault > price ? maxSpendDefault : price;
    const sessionId = randomBytes32();
    const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
    let onChainTxHash: `0x${string}` | undefined;

    if (config.onChain) {
      if (!account) {
        throw new Error(
          "privateKey is required when onChain is enabled on RecoilClient"
        );
      }
      const chain = createArcTestnetChain(rpcUrl);
      const walletClient = createWalletClient({
        account,
        chain,
        transport: http(rpcUrl),
      });
      const publicClient = createPublicClient({
        chain,
        transport: http(rpcUrl),
      });

      const approveTx = await walletClient.writeContract({
        address: params.asset,
        abi: erc20UsdcAbi,
        functionName: "approve",
        args: [params.vaultAddress, maxSpend],
      });
      await publicClient.waitForTransactionReceipt({ hash: approveTx });

      onChainTxHash = await walletClient.writeContract({
        address: params.vaultAddress,
        abi: recoilVaultAbi,
        functionName: "createSession",
        args: [sessionId, params.endpointId, maxSpend, BigInt(expiresAt)],
      });
      await publicClient.waitForTransactionReceipt({ hash: onChainTxHash });
    }

    const sessPath = params.sessionEndpoint.startsWith("/")
      ? params.sessionEndpoint
      : `/${params.sessionEndpoint}`;
    const sessRes = await fetchImpl(`${params.origin}${sessPath}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        sessionId,
        endpointSlug: params.endpointSlug,
        buyer: buyerAddress,
        maxSpendUsdc: maxSpend.toString(),
        expiresAt,
        onChainTxHash,
      }),
    });

    const data = (await sessRes.json()) as {
      session?: SessionMandate;
      error?: string;
    };
    if (!sessRes.ok || !data.session) {
      throw new Error(
        data.error ?? `Failed to create Recoil session (HTTP ${sessRes.status})`
      );
    }

    sessionCache.set(params.endpointSlug, data.session);
    return data.session;
  }

  async function resolveChallengeMeta(res: Response, fallbackSlug: string | null) {
    const { paymentRequired, legacy } = parseX402ChallengeFromResponse(res);
    let bodyChallenge: X402Challenge | undefined;

    try {
      const cloned = res.clone();
      const json = (await cloned.json()) as { x402?: X402Challenge };
      bodyChallenge = json.x402;
    } catch {
      // non-JSON 402 body
    }

    const vaultReq = paymentRequired?.accepts.find(
      (a) => a.scheme === "recoil-vault-v1"
    );

    const endpointSlug =
      vaultReq?.extra?.endpointSlug ??
      bodyChallenge?.endpointSlug ??
      fallbackSlug;
    const endpointId =
      vaultReq?.extra?.endpointId ??
      legacy?.endpointId ??
      bodyChallenge?.endpointId;
    const pricePerCallUsdc =
      vaultReq?.amount ??
      legacy?.pricePerCallUsdc ??
      bodyChallenge?.pricePerCallUsdc;
    const vaultAddress =
      vaultReq?.extra?.vaultAddress ??
      vaultReq?.payTo ??
      legacy?.vaultAddress ??
      bodyChallenge?.vaultAddress ??
      RECOIL_VAULT_ADDRESS;
    const asset =
      vaultReq?.asset ??
      legacy?.asset ??
      bodyChallenge?.asset ??
      ARC_TESTNET_USDC_ADDRESS;
    const sessionEndpoint = vaultReq?.extra?.sessionEndpoint ?? "/api/sessions";

    return {
      paymentRequired,
      endpointSlug,
      endpointId,
      pricePerCallUsdc,
      vaultAddress,
      asset,
      sessionEndpoint,
    };
  }

  async function handleExactPayment(
    urlStr: string,
    init: RequestInit | undefined,
    challengeRes: Response
  ): Promise<Response> {
    if (!account) {
      throw new Error("privateKey is required for x402 'exact' payment mode");
    }

    const { paymentRequired } = parseX402ChallengeFromResponse(challengeRes);
    const exactReq: X402PaymentRequirements | undefined =
      paymentRequired?.accepts.find((a) => a.scheme === "exact");

    if (!exactReq) {
      throw new Error(
        "Server did not advertise an x402 'exact' payment option in PAYMENT-REQUIRED"
      );
    }

    enforcePriceGuard(exactReq.amount);

    const nowSec = Math.floor(Date.now() / 1000);
    const auth: X402ExactAuthorization = {
      from: account.address,
      to: exactReq.payTo,
      value: exactReq.amount,
      validAfter: "0",
      validBefore: String(nowSec + (exactReq.maxTimeoutSeconds || 60)),
      nonce: randomBytes32(),
    };

    const chainIdNum = exactReq.network.startsWith("eip155:")
      ? Number(exactReq.network.split(":")[1])
      : ARC_TESTNET_CHAIN_ID;

    const typedData = getUsdcTransferAuthTypedData(auth, {
      asset: exactReq.asset,
      chainId: chainIdNum,
      tokenName: exactReq.extra?.name,
      tokenVersion: exactReq.extra?.version,
    });

    const signature = await account.signTypedData(typedData);

    const paymentPayload: X402PaymentPayload = {
      x402Version: X402_VERSION,
      accepted: exactReq,
      payload: {
        signature,
        authorization: auth,
      },
    };

    const headers = new Headers(init?.headers);
    headers.set(
      X402_HEADERS.PAYMENT_SIGNATURE,
      encodeX402Header(paymentPayload)
    );

    return fetchImpl(urlStr, {
      ...init,
      headers,
    });
  }

  async function recoilFetch(
    input: string | URL,
    init?: RequestInit
  ): Promise<Response> {
    const urlStr = typeof input === "string" ? input : input.toString();
    const slug = extractSlugFromUrl(urlStr);

    if (mode === "exact") {
      const initialRes = await fetchImpl(urlStr, init);
      if (initialRes.status !== 402) {
        return initialRes;
      }
      return handleExactPayment(urlStr, init, initialRes);
    }

    const cached = slug ? sessionCache.get(slug) : undefined;
    const initialHeaders = new Headers(init?.headers);
    if (cached && !initialHeaders.has("authorization")) {
      initialHeaders.set("Authorization", `Bearer ${cached.subKey}`);
    }

    const res = await fetchImpl(urlStr, {
      ...init,
      headers: initialHeaders,
    });

    if (res.status !== 402) {
      return res;
    }

    if (cached && !autoRenewSession) {
      return res;
    }

    const meta = await resolveChallengeMeta(res, slug);
    if (!meta.endpointSlug || !meta.endpointId || !meta.pricePerCallUsdc) {
      return res;
    }

    enforcePriceGuard(meta.pricePerCallUsdc);

    const session = await createSessionForEndpoint({
      origin: resolveOrigin(urlStr),
      endpointSlug: meta.endpointSlug,
      endpointId: meta.endpointId,
      pricePerCallUsdc: meta.pricePerCallUsdc,
      vaultAddress: meta.vaultAddress,
      asset: meta.asset,
      sessionEndpoint: meta.sessionEndpoint,
    });

    const retryHeaders = new Headers(init?.headers);
    retryHeaders.set("Authorization", `Bearer ${session.subKey}`);

    return fetchImpl(urlStr, {
      ...init,
      headers: retryHeaders,
    });
  }

  async function ensureSessionForSlug(
    slug: string,
    gatewayOrigin: string
  ): Promise<SessionMandate> {
    const existing = sessionCache.get(slug);
    if (existing && !existing.closed) {
      return existing;
    }

    const probe = await fetchImpl(`${gatewayOrigin}/p/${slug}`);
    const meta = await resolveChallengeMeta(probe, slug);
    if (!meta.endpointId || !meta.pricePerCallUsdc) {
      throw new Error(`Could not resolve x402 metadata for endpoint '${slug}'`);
    }
    enforcePriceGuard(meta.pricePerCallUsdc);

    return createSessionForEndpoint({
      origin: gatewayOrigin,
      endpointSlug: slug,
      endpointId: meta.endpointId,
      pricePerCallUsdc: meta.pricePerCallUsdc,
      vaultAddress: meta.vaultAddress,
      asset: meta.asset,
      sessionEndpoint: meta.sessionEndpoint,
    });
  }

  async function callMcpTool(
    slug: string,
    args: Record<string, unknown> = {},
    gatewayOverride?: string
  ): Promise<Response> {
    const origin = (gatewayOverride ?? config.gatewayUrl ?? "").replace(
      /\/$/,
      ""
    );
    if (!origin) {
      throw new Error(
        "gatewayUrl (or gatewayOverride) is required for callMcpTool"
      );
    }

    const session = await ensureSessionForSlug(slug, origin);
    const body = JSON.stringify({
      jsonrpc: "2.0",
      id: Date.now(),
      method: "tools/call",
      params: { name: slug, arguments: args },
    });

    const res = await fetchImpl(`${origin}/mcp`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        Authorization: `Bearer ${session.subKey}`,
      },
      body,
    });

    return res;
  }

  async function refundSession(
    slug: string
  ): Promise<{ session: SessionMandate; refundedUsdc: string }> {
    const cached = sessionCache.get(slug);
    if (!cached) {
      throw new Error(`No cached session found for endpoint '${slug}'`);
    }
    if (!config.gatewayUrl) {
      throw new Error("gatewayUrl is required for refundSession");
    }

    const origin = config.gatewayUrl.replace(/\/$/, "");
    const res = await fetchImpl(
      `${origin}/api/sessions/${cached.sessionId}/refund`,
      { method: "POST" }
    );
    if (!res.ok) {
      throw new Error(`Refund failed (HTTP ${res.status})`);
    }
    const data = (await res.json()) as {
      session: SessionMandate;
      refundedUsdc: string;
    };
    sessionCache.delete(slug);
    return data;
  }

  function getCachedSessions(): Record<string, SessionMandate> {
    const out: Record<string, SessionMandate> = {};
    for (const [k, v] of sessionCache.entries()) {
      out[k] = v;
    }
    return out;
  }

  return {
    fetch: recoilFetch,
    callMcpTool,
    refundSession,
    getCachedSessions,
  };
}

export function createRecoilFetch(config: RecoilClientConfig = {}) {
  return createRecoilClient(config).fetch;
}
