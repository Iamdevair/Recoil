import { createHmac, randomUUID } from "node:crypto";
import { Hono } from "hono";
import { keccak256, toBytes } from "viem";
import {
  RECOIL_VAULT_ADDRESS,
  ARC_TESTNET_CHAIN_ID,
  ARC_TESTNET_USDC_ADDRESS,
  verifyRecoilJwt,
  type CallReceipt,
  type EndpointRecord,
  type X402Challenge,
} from "@recoil/shared";
import type { RecoilStore } from "../services/store.js";
import type { ArcVaultSettler } from "../services/settler.js";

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

export function buildX402Headers(challenge: X402Challenge): Record<string, string> {
  return {
    "X-Payment-Required": "true",
    "X-402-Scheme": challenge.scheme,
    "X-402-Network": challenge.network,
    "X-402-Chain-Id": String(challenge.chainId),
    "X-402-Asset": challenge.asset,
    "X-402-Vault": challenge.vaultAddress,
    "X-402-Endpoint-Id": challenge.endpointId,
    "X-402-Amount": challenge.pricePerCallUsdc,
  };
}

export interface MeteredCallInput {
  slug: string;
  token?: string;
  method?: string;
  queryString?: string;
  bodyText?: string;
  source: "http_proxy" | "mcp_tool";
  store: RecoilStore;
  settler: ArcVaultSettler;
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

export async function executeMeteredCall(
  input: MeteredCallInput
): Promise<MeteredCallOutput> {
  const {
    slug,
    token,
    queryString = "",
    bodyText,
    source,
    store,
    settler,
    jwtSecret,
    fetchImpl = fetch,
  } = input;

  const endpoint = store.getEndpoint(slug);
  if (!endpoint || !endpoint.active) {
    return {
      status: 404,
      headers: {},
      body: { error: `Endpoint '${slug}' not found or inactive` },
      isJson: true,
    };
  }

  // 1. Missing token -> x402 Payment Required challenge
  if (!token) {
    const challenge = buildX402Challenge(
      endpoint,
      "Missing Recoil Session Sub-Key. Fund a capped USDC mandate on RecoilVault and pass Authorization: Bearer <subKey>."
    );
    return {
      status: 402,
      headers: buildX402Headers(challenge),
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
  const session = store.getSession(jwt.sid);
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
  const remainingBefore = BigInt(session.maxSpendUsdc) - BigInt(session.spentUsdc);
  if (remainingBefore < price) {
    const challenge = buildX402Challenge(
      endpoint,
      `Mandate spend cap reached (${session.spentUsdc}/${session.maxSpendUsdc} raw USDC). Create a new capped session to continue.`
    );
    return {
      status: 402,
      headers: buildX402Headers(challenge),
      body: { error: "Spend cap exceeded", x402: challenge },
      isJson: true,
    };
  }

  // 4. Forward to creator's locked origin with x-recoil-secret
  const targetUrl = queryString
    ? `${endpoint.originUrl}${endpoint.originUrl.includes("?") ? "&" : "?"}${queryString}`
    : endpoint.originUrl;
  const method = (input.method ?? endpoint.method).toUpperCase();
  const hasBody =
    bodyText !== undefined &&
    bodyText.length > 0 &&
    method !== "GET" &&
    method !== "HEAD";

  let upstreamStatus = 502;
  let upstreamBody: unknown = { error: "Upstream origin unreachable" };
  let upstreamIsJson = true;

  try {
    const authHeaderName = endpoint.originAuthHeader || "x-recoil-secret";
    const upstreamRes = await fetchImpl(targetUrl, {
      method,
      headers: {
        [authHeaderName]: endpoint.originSecret,
        "x-recoil-session-id": session.sessionId,
        "x-recoil-buyer": session.buyer,
        ...(hasBody ? { "content-type": "application/json" } : {}),
      },
      ...(hasBody ? { body: bodyText } : {}),
    });

    upstreamStatus = upstreamRes.status;
    const ct = upstreamRes.headers.get("content-type") ?? "";
    const text = await upstreamRes.text();
    if (ct.includes("application/json")) {
      try {
        upstreamBody = JSON.parse(text);
        upstreamIsJson = true;
      } catch {
        upstreamBody = text;
        upstreamIsJson = false;
      }
    } else {
      upstreamBody = text;
      upstreamIsJson = false;
    }
  } catch (err) {
    upstreamStatus = 502;
    upstreamBody = {
      error: "Upstream timeout or network error — $0.00 charged",
      detail: err instanceof Error ? err.message : "unknown",
    };
    upstreamIsJson = true;
  }

  // 5. 2xx-Only Metering + Signed Call Receipt
  const billable = upstreamStatus >= 200 && upstreamStatus < 300;
  let costUsdc = "0";
  let remainingAfter = remainingBefore;
  let settlementTxHash: `0x${string}` | undefined;

  const requestHash = keccak256(
    toBytes(`${session.sessionId}:${endpoint.slug}:${method}:${Date.now()}:${randomUUID()}`)
  );

  if (billable) {
    const charge = store.chargeSession(session.sessionId, price);
    if (!charge.ok) {
      const challenge = buildX402Challenge(endpoint, "Spend cap exceeded");
      return {
        status: 402,
        headers: buildX402Headers(challenge),
        body: { error: "Spend cap exceeded", x402: challenge },
        isJson: true,
      };
    }
    costUsdc = price.toString();
    remainingAfter = charge.remainingUsdc;

    const settled = await settler.settleSingleCall(session.sessionId, requestHash);
    if (settled.settledOnChain && settled.txHash) {
      settlementTxHash = settled.txHash;
    }
  }

  const unsignedReceipt: Omit<CallReceipt, "signature"> = {
    id: randomUUID(),
    sessionId: session.sessionId,
    endpointSlug: endpoint.slug,
    requestHash,
    status: upstreamStatus,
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

  store.addReceipt(receipt);

  return {
    status: upstreamStatus,
    headers: {
      "x-recoil-receipt-id": receipt.id,
      "x-recoil-billable": String(billable),
      "x-recoil-cost-usdc": costUsdc,
      "x-recoil-remaining-usdc": remainingAfter.toString(),
      ...(settlementTxHash ? { "x-recoil-settlement-tx": settlementTxHash } : {}),
    },
    body: upstreamBody,
    isJson: upstreamIsJson,
    receipt,
  };
}

export function createProxyRoutes(opts: {
  store: RecoilStore;
  settler: ArcVaultSettler;
  jwtSecret: string;
  fetchImpl?: typeof fetch;
}) {
  const router = new Hono();

  router.all("/:slug", async (c) => {
    const slug = c.req.param("slug");
    const authHeader = c.req.header("authorization");
    const token =
      authHeader?.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : c.req.header("x-recoil-key")?.trim();

    const url = new URL(c.req.url);
    const queryString = url.search.startsWith("?") ? url.search.slice(1) : "";
    const bodyText =
      c.req.method !== "GET" && c.req.method !== "HEAD"
        ? await c.req.text()
        : undefined;

    const result = await executeMeteredCall({
      slug,
      token,
      method: c.req.method,
      queryString,
      bodyText,
      source: "http_proxy",
      store: opts.store,
      settler: opts.settler,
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
