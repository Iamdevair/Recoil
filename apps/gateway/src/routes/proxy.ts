import { createHmac, randomUUID } from "node:crypto";
import { Hono } from "hono";
import { keccak256, toBytes } from "viem";
import {
  ARC_TESTNET_CAIP2,
  ARC_TESTNET_CHAIN_ID,
  ARC_TESTNET_USDC_ADDRESS,
  RECOIL_VAULT_ADDRESS,
  X402_HEADERS,
  buildX402PaymentRequired,
  decodeX402Header,
  encodeX402Header,
  verifyRecoilJwt,
  type CallReceipt,
  type EndpointRecord,
  type X402Challenge,
  type X402PaymentPayload,
  type X402RecoilVaultPayload,
  type X402SettlementResponse,
} from "@recoil/shared";
import type { IRecoilStore } from "../services/store.js";
import type { ArcVaultSettler } from "../services/settler.js";
import { X402Verifier } from "../services/x402-verifier.js";

const RECEIPT_SECRET =
  process.env.RECOIL_RECEIPT_SECRET ?? "dev-recoil-receipt-secret-change-me";

function signReceipt(payload: Omit<CallReceipt, "signature">): string {
  return createHmac("sha256", RECEIPT_SECRET)
    .update(JSON.stringify(payload))
    .digest("hex");
}

export function buildX402Challenge(
  endpoint: EndpointRecord,
  reason: string
): X402Challenge {
  return {
    scheme: "recoil-vault-v1",
    network: "arc-testnet",
    chainId: ARC_TESTNET_CHAIN_ID,
    vaultAddress: RECOIL_VAULT_ADDRESS,
    asset: ARC_TESTNET_USDC_ADDRESS,
    endpointId: endpoint.endpointId,
    endpointSlug: endpoint.slug,
    pricePerCallUsdc: endpoint.pricePerCallUsdc,
    reason,
  };
}

export function buildX402Headers(
  challenge: X402Challenge,
  endpoint?: EndpointRecord,
  resourceUrl?: string
): Record<string, string> {
  const headers: Record<string, string> = {
    "X-Payment-Required": "true",
    "X-402-Scheme": challenge.scheme,
    "X-402-Network": challenge.network,
    "X-402-Chain-Id": String(challenge.chainId),
    "X-402-Asset": challenge.asset,
    "X-402-Vault": challenge.vaultAddress,
    "X-402-Endpoint-Id": challenge.endpointId,
    "X-402-Amount": challenge.pricePerCallUsdc,
  };

  if (endpoint) {
    const paymentRequired = buildX402PaymentRequired({
      resourceUrl: resourceUrl ?? `/p/${endpoint.slug}`,
      description: endpoint.description,
      endpointId: endpoint.endpointId,
      endpointSlug: endpoint.slug,
      creator: endpoint.creator,
      pricePerCallUsdc: endpoint.pricePerCallUsdc,
      vaultAddress: challenge.vaultAddress,
      asset: challenge.asset,
      chainId: challenge.chainId,
      error: challenge.reason,
    });
    headers[X402_HEADERS.PAYMENT_REQUIRED] = encodeX402Header(paymentRequired);
  }

  return headers;
}

async function forwardToOrigin(params: {
  endpoint: EndpointRecord;
  method: string;
  queryString: string;
  bodyText?: string;
  buyerAddress: string;
  sessionIdHeader?: string;
  fetchImpl: typeof fetch;
}): Promise<{
  status: number;
  body: unknown;
  isJson: boolean;
}> {
  const {
    endpoint,
    method,
    queryString,
    bodyText,
    buyerAddress,
    sessionIdHeader,
    fetchImpl,
  } = params;

  const targetUrl = queryString
    ? `${endpoint.originUrl}${
        endpoint.originUrl.includes("?") ? "&" : "?"
      }${queryString}`
    : endpoint.originUrl;

  const hasBody =
    bodyText !== undefined &&
    bodyText.length > 0 &&
    method !== "GET" &&
    method !== "HEAD";

  try {
    const authHeaderName = endpoint.originAuthHeader || "x-recoil-secret";
    const upstreamRes = await fetchImpl(targetUrl, {
      method,
      headers: {
        [authHeaderName]: endpoint.originSecret,
        "x-recoil-buyer": buyerAddress,
        ...(sessionIdHeader ? { "x-recoil-session-id": sessionIdHeader } : {}),
        ...(hasBody ? { "content-type": "application/json" } : {}),
      },
      ...(hasBody ? { body: bodyText } : {}),
    });

    const ct = upstreamRes.headers.get("content-type") ?? "";
    const text = await upstreamRes.text();
    if (ct.includes("application/json")) {
      try {
        return {
          status: upstreamRes.status,
          body: JSON.parse(text) as unknown,
          isJson: true,
        };
      } catch {
        return { status: upstreamRes.status, body: text, isJson: false };
      }
    }
    return { status: upstreamRes.status, body: text, isJson: false };
  } catch (err) {
    return {
      status: 502,
      body: {
        error: "Upstream timeout or network error — $0.00 charged",
        detail: err instanceof Error ? err.message : "unknown",
      },
      isJson: true,
    };
  }
}

export interface MeteredCallInput {
  slug: string;
  token?: string;
  paymentSignature?: string;
  resourceUrl?: string;
  method?: string;
  queryString?: string;
  bodyText?: string;
  source: "http_proxy" | "mcp_tool";
  store: IRecoilStore;
  settler: ArcVaultSettler;
  x402Verifier?: X402Verifier;
  jwtSecret: string;
  fetchImpl?: typeof fetch;
}

export interface MeteredCallOutput {
  status: number;
  headers: Record<string, string>;
  body: unknown;
  isJson: boolean;
  receipt?: CallReceipt;
}

function isVaultPayload(
  payload: X402PaymentPayload["payload"]
): payload is X402RecoilVaultPayload {
  return (
    typeof payload === "object" &&
    payload !== null &&
    "subKey" in payload &&
    typeof payload.subKey === "string"
  );
}

export async function executeMeteredCall(
  input: MeteredCallInput
): Promise<MeteredCallOutput> {
  const {
    slug,
    token: rawToken,
    paymentSignature,
    resourceUrl,
    queryString = "",
    bodyText,
    source,
    store,
    settler,
    x402Verifier = new X402Verifier(),
    jwtSecret,
    fetchImpl = fetch,
  } = input;

  const endpoint = await store.getEndpoint(slug);
  if (!endpoint || !endpoint.active) {
    return {
      status: 404,
      headers: {},
      body: { error: `Endpoint '${slug}' not found or inactive` },
      isJson: true,
    };
  }

  let token = rawToken;

  // Unwrap recoil-vault-v1 subKey if sent inside PAYMENT-SIGNATURE
  if (!token && paymentSignature) {
    const decoded = decodeX402Header<X402PaymentPayload>(paymentSignature);
    if (
      decoded?.accepted?.scheme === "recoil-vault-v1" &&
      isVaultPayload(decoded.payload)
    ) {
      token = decoded.payload.subKey;
    }
  }

  const method = (input.method ?? endpoint.method).toUpperCase();

  // Path A: Standard x402 v2 single-call payment via PAYMENT-SIGNATURE / X-PAYMENT
  if (!token && paymentSignature) {
    const verification = await x402Verifier.verifyExactPayment({
      headerValue: paymentSignature,
      endpoint,
    });

    if (!verification.valid) {
      const challenge = buildX402Challenge(endpoint, verification.reason);
      return {
        status: 402,
        headers: buildX402Headers(challenge, endpoint, resourceUrl),
        body: { error: verification.reason, x402: challenge },
        isJson: true,
      };
    }

    const upstream = await forwardToOrigin({
      endpoint,
      method,
      queryString,
      bodyText,
      buyerAddress: verification.payer,
      fetchImpl,
    });

    const billable = upstream.status >= 200 && upstream.status < 300;
    const requestHash = keccak256(
      toBytes(
        `${verification.nonceKey}:${endpoint.slug}:${method}:${Date.now()}:${randomUUID()}`
      )
    );

    let costUsdc = "0";
    let settlementTxHash: `0x${string}` | undefined;
    let settlementResponse: X402SettlementResponse;

    if (billable) {
      const settled = await x402Verifier.settleExactPayment({
        nonceKey: verification.nonceKey,
        payload: verification.payload,
      });
      if (!settled.settled) {
        const reason = settled.errorReason ?? "x402 settlement failed";
        const challenge = buildX402Challenge(endpoint, reason);
        return {
          status: 402,
          headers: buildX402Headers(challenge, endpoint, resourceUrl),
          body: { error: reason, x402: challenge },
          isJson: true,
        };
      }
      costUsdc = endpoint.pricePerCallUsdc;
      if (settled.txHash?.startsWith("0x")) {
        settlementTxHash = settled.txHash as `0x${string}`;
      }
      settlementResponse = {
        success: true,
        payer: verification.payer,
        network: ARC_TESTNET_CAIP2,
        transaction: settled.txHash,
        scheme: "exact",
      };
    } else {
      settlementResponse = {
        success: false,
        payer: verification.payer,
        network: ARC_TESTNET_CAIP2,
        scheme: "exact",
        errorReason: `Upstream returned HTTP ${upstream.status}; $0.00 charged`,
      };
    }

    const unsignedReceipt: Omit<CallReceipt, "signature"> = {
      id: randomUUID(),
      sessionId: keccak256(toBytes(verification.nonceKey)),
      endpointSlug: endpoint.slug,
      requestHash,
      status: upstream.status,
      billable,
      costUsdc,
      timestamp: new Date().toISOString(),
      settlementTxHash,
      source,
    };

    const receipt: CallReceipt = {
      ...unsignedReceipt,
      signature: signReceipt(unsignedReceipt),
    };

    await store.addReceipt(receipt);

    const encodedSettlement = encodeX402Header(settlementResponse);

    return {
      status: upstream.status,
      headers: {
        [X402_HEADERS.PAYMENT_RESPONSE]: encodedSettlement,
        [X402_HEADERS.LEGACY_PAYMENT_RESPONSE]: encodedSettlement,
        "x-recoil-receipt-id": receipt.id,
        "x-recoil-billable": String(billable),
        "x-recoil-cost-usdc": costUsdc,
        ...(settlementTxHash
          ? { "x-recoil-settlement-tx": settlementTxHash }
          : {}),
      },
      body: upstream.body,
      isJson: upstream.isJson,
      receipt,
    };
  }

  // 1. Missing token and no payment signature -> x402 Payment Required challenge
  if (!token) {
    const challenge = buildX402Challenge(
      endpoint,
      "Missing Recoil Session Sub-Key or x402 PAYMENT-SIGNATURE. Fund a capped USDC mandate on RecoilVault or attach a valid x402 v2 payment."
    );
    return {
      status: 402,
      headers: buildX402Headers(challenge, endpoint, resourceUrl),
      body: { error: "Payment Required", x402: challenge },
      isJson: true,
    };
  }

  // 2. Verify scoped Session JWT signature & expiry (0ms offline check)
  const verified = await verifyRecoilJwt(token, jwtSecret);
  if (!verified.valid || !verified.payload) {
    return {
      status: 401,
      headers: {},
      body: { error: verified.error ?? "Invalid session sub-key" },
      isJson: true,
    };
  }

  const jwt = verified.payload;
  if (jwt.slug !== endpoint.slug || jwt.eid !== endpoint.endpointId) {
    return {
      status: 401,
      headers: {},
      body: {
        error: `Session sub-key is scoped to '${jwt.slug}', not '${endpoint.slug}'`,
      },
      isJson: true,
    };
  }

  // 3. Check session state & remaining spend cap
  const session = await store.getSession(jwt.sid);
  if (!session) {
    return {
      status: 401,
      headers: {},
      body: { error: "Session mandate not found on gateway" },
      isJson: true,
    };
  }
  if (session.closed) {
    return {
      status: 403,
      headers: {},
      body: { error: "Session mandate has been closed/refunded" },
      isJson: true,
    };
  }

  const price = BigInt(endpoint.pricePerCallUsdc);
  const remainingBefore =
    BigInt(session.maxSpendUsdc) - BigInt(session.spentUsdc);
  if (remainingBefore < price) {
    const challenge = buildX402Challenge(
      endpoint,
      `Mandate spend cap reached (${session.spentUsdc}/${session.maxSpendUsdc} raw USDC). Create a new capped session to continue.`
    );
    return {
      status: 402,
      headers: buildX402Headers(challenge, endpoint, resourceUrl),
      body: { error: "Spend cap exceeded", x402: challenge },
      isJson: true,
    };
  }

  // 4. Forward to creator's locked origin with secret header
  const upstream = await forwardToOrigin({
    endpoint,
    method,
    queryString,
    bodyText,
    buyerAddress: session.buyer,
    sessionIdHeader: session.sessionId,
    fetchImpl,
  });

  // 5. 2xx-Only Metering + Signed Call Receipt
  const billable = upstream.status >= 200 && upstream.status < 300;
  let costUsdc = "0";
  let remainingAfter = remainingBefore;
  let settlementTxHash: `0x${string}` | undefined;

  const requestHash = keccak256(
    toBytes(
      `${session.sessionId}:${endpoint.slug}:${method}:${Date.now()}:${randomUUID()}`
    )
  );

  if (billable) {
    const charge = await store.chargeSession(session.sessionId, price);
    if (!charge.ok) {
      const challenge = buildX402Challenge(endpoint, "Spend cap exceeded");
      return {
        status: 402,
        headers: buildX402Headers(challenge, endpoint, resourceUrl),
        body: { error: "Spend cap exceeded", x402: challenge },
        isJson: true,
      };
    }
    costUsdc = price.toString();
    remainingAfter = charge.remainingUsdc;

    const settled = await settler.settleSingleCall(
      session.sessionId,
      requestHash
    );
    if (settled.settledOnChain && settled.txHash) {
      settlementTxHash = settled.txHash;
    }
  }

  const unsignedReceipt: Omit<CallReceipt, "signature"> = {
    id: randomUUID(),
    sessionId: session.sessionId,
    endpointSlug: endpoint.slug,
    requestHash,
    status: upstream.status,
    billable,
    costUsdc,
    timestamp: new Date().toISOString(),
    settlementTxHash,
    source,
  };

  const receipt: CallReceipt = {
    ...unsignedReceipt,
    signature: signReceipt(unsignedReceipt),
  };

  await store.addReceipt(receipt);

  const settlementResponse: X402SettlementResponse = {
    success: billable,
    payer: session.buyer,
    network: ARC_TESTNET_CAIP2,
    transaction: settlementTxHash,
    scheme: "recoil-vault-v1",
    ...(billable
      ? {}
      : {
          errorReason: `Upstream returned HTTP ${upstream.status}; $0.00 charged`,
        }),
  };

  const encodedSettlement = encodeX402Header(settlementResponse);

  return {
    status: upstream.status,
    headers: {
      [X402_HEADERS.PAYMENT_RESPONSE]: encodedSettlement,
      "x-recoil-receipt-id": receipt.id,
      "x-recoil-billable": String(billable),
      "x-recoil-cost-usdc": costUsdc,
      "x-recoil-remaining-usdc": remainingAfter.toString(),
      ...(settlementTxHash
        ? { "x-recoil-settlement-tx": settlementTxHash }
        : {}),
    },
    body: upstream.body,
    isJson: upstream.isJson,
    receipt,
  };
}

export function createProxyRoutes(opts: {
  store: IRecoilStore;
  settler: ArcVaultSettler;
  x402Verifier?: X402Verifier;
  jwtSecret: string;
  fetchImpl?: typeof fetch;
}) {
  const router = new Hono();
  const x402Verifier = opts.x402Verifier ?? new X402Verifier();

  router.all("/:slug", async (c) => {
    const slug = c.req.param("slug");
    const authHeader = c.req.header("authorization");
    const token = authHeader?.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : c.req.header("x-recoil-key")?.trim();

    const paymentSignature =
      c.req.header(X402_HEADERS.PAYMENT_SIGNATURE)?.trim() ??
      c.req.header(X402_HEADERS.LEGACY_PAYMENT)?.trim();

    const url = new URL(c.req.url);
    const queryString = url.search.startsWith("?") ? url.search.slice(1) : "";
    const bodyText =
      c.req.method !== "GET" && c.req.method !== "HEAD"
        ? await c.req.text()
        : undefined;

    const result = await executeMeteredCall({
      slug,
      token,
      paymentSignature,
      resourceUrl: c.req.url,
      method: c.req.method,
      queryString,
      bodyText,
      source: "http_proxy",
      store: opts.store,
      settler: opts.settler,
      x402Verifier,
      jwtSecret: opts.jwtSecret,
      fetchImpl: opts.fetchImpl,
    });

    for (const [k, v] of Object.entries(result.headers)) {
      c.header(k, v);
    }

    if (result.isJson) {
      return c.json(result.body, result.status as 200);
    }
    return c.text(String(result.body), result.status as 200);
  });

  return router;
}
