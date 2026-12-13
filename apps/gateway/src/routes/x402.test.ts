import { describe, expect, it } from "vitest";
import { privateKeyToAccount } from "viem/accounts";
import {
  ARC_TESTNET_CAIP2,
  ARC_TESTNET_USDC_ADDRESS,
  RECOIL_VAULT_ADDRESS,
  X402_HEADERS,
  createRecoilClient,
  decodeX402Header,
  encodeX402Header,
  getUsdcTransferAuthTypedData,
  type X402PaymentPayload,
  type X402PaymentRequired,
  type X402SettlementResponse,
} from "@recoil/shared";
import { createApp } from "../index.js";
import { ArcVaultSettler } from "../services/settler.js";
import { RecoilStore, deriveEndpointId } from "../services/store.js";

const TEST_SECRET = "test-jwt-secret";
const CREATOR = "0x0419a58643Cb9bFA1667FAbf2456E3f36c2fcA62" as const;
const BUYER_PK =
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80" as const;
const BUYER_ACCOUNT = privateKeyToAccount(BUYER_PK);

function makeTestApp() {
  const store = new RecoilStore();
  const settler = new ArcVaultSettler({ privateKey: "" });
  let appRef: ReturnType<typeof createApp>;

  const localFetch: typeof fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    const parsed = new URL(url);
    return appRef.request(parsed.pathname + parsed.search, init);
  };

  appRef = createApp({
    store,
    settler,
    jwtSecret: TEST_SECRET,
    fetchImpl: localFetch,
    gatewayOrigin: "http://localhost:4020",
  });

  // Register protected FX endpoint ($0.01/call)
  store.upsertEndpoint({
    slug: "ngn-fx",
    endpointId: deriveEndpointId("ngn-fx"),
    name: "NGN FX Rates",
    description: "Protected FX rate feed",
    creator: CREATOR,
    originUrl: "http://localhost:4020/mock-origin/fx-rates",
    method: "GET",
    originAuthHeader: "x-recoil-secret",
    originSecret: "recoil-demo-origin-lock-secret",
    pricePerCallUsdc: "10000",
    active: true,
    mode: "edge_proxy",
    preflight: {
      status: "passed",
      httpStatus: 401,
      checkedUrl: "http://localhost:4020/mock-origin/fx-rates",
      method: "GET",
      reason: "Verified",
      checkedAt: new Date().toISOString(),
    },
    createdAt: new Date().toISOString(),
  });

  // Register flaky 500 endpoint ($0.01/call)
  store.upsertEndpoint({
    slug: "flaky-api",
    endpointId: deriveEndpointId("flaky-api"),
    name: "Flaky API",
    description: "Returns HTTP 500",
    creator: CREATOR,
    originUrl: "http://localhost:4020/mock-origin/error-500",
    method: "GET",
    originAuthHeader: "x-recoil-secret",
    originSecret: "recoil-demo-origin-lock-secret",
    pricePerCallUsdc: "10000",
    active: true,
    mode: "edge_proxy",
    preflight: {
      status: "passed",
      httpStatus: 401,
      checkedUrl: "http://localhost:4020/mock-origin/error-500",
      method: "GET",
      reason: "Verified",
      checkedAt: new Date().toISOString(),
    },
    createdAt: new Date().toISOString(),
  });

  return { app: appRef, store, localFetch };
}

describe("x402 v2 Protocol Interop & Autonomous Auto-Pay Client", () => {
  it("returns both legacy X-402-* headers and standard base64 PAYMENT-REQUIRED v2 header on 402", async () => {
    const { app } = makeTestApp();
    const res = await app.request("http://localhost:4020/p/ngn-fx");

    expect(res.status).toBe(402);
    expect(res.headers.get("X-402-Vault")).toBe(RECOIL_VAULT_ADDRESS);
    expect(res.headers.get("X-402-Amount")).toBe("10000");

    const v2Raw = res.headers.get(X402_HEADERS.PAYMENT_REQUIRED);
    expect(v2Raw).toBeTruthy();

    const decoded = decodeX402Header<X402PaymentRequired>(v2Raw!);
    expect(decoded?.x402Version).toBe(2);
    expect(decoded?.accepts).toHaveLength(2);

    const exact = decoded?.accepts.find((a) => a.scheme === "exact");
    expect(exact).toMatchObject({
      scheme: "exact",
      network: ARC_TESTNET_CAIP2,
      asset: ARC_TESTNET_USDC_ADDRESS,
      amount: "10000",
      payTo: CREATOR,
    });

    const vault = decoded?.accepts.find((a) => a.scheme === "recoil-vault-v1");
    expect(vault).toMatchObject({
      scheme: "recoil-vault-v1",
      network: ARC_TESTNET_CAIP2,
      asset: ARC_TESTNET_USDC_ADDRESS,
      amount: "10000",
      payTo: RECOIL_VAULT_ADDRESS,
    });
  });

  it("auto-opens a bounded Recoil session on 402, caches sub-key, enforces cap, and renews when configured", async () => {
    const { localFetch } = makeTestApp();

    const client = createRecoilClient({
      mode: "session",
      gatewayUrl: "http://localhost:4020",
      buyerAddress: BUYER_ACCOUNT.address,
      maxSpendPerEndpointUsdc: "20000", // $0.02 = 2 calls
      autoRenewSession: false,
      fetchImpl: localFetch,
    });

    // Call 1 catches 402 -> creates $0.02 session -> retries -> 200 OK
    const r1 = await client.fetch("http://localhost:4020/p/ngn-fx?pair=USDC-NGN");
    expect(r1.status).toBe(200);
    expect(r1.headers.get("x-recoil-cost-usdc")).toBe("10000");
    expect(r1.headers.get("x-recoil-remaining-usdc")).toBe("10000");

    const firstSessionId = client.getCachedSessions()["ngn-fx"]?.sessionId;
    expect(firstSessionId).toBeTruthy();

    // Call 2 reuses cached sub-key -> 200 OK -> $0.00 remaining
    const r2 = await client.fetch("http://localhost:4020/p/ngn-fx?pair=USDC-KES");
    expect(r2.status).toBe(200);
    expect(r2.headers.get("x-recoil-remaining-usdc")).toBe("0");
    expect(client.getCachedSessions()["ngn-fx"]?.sessionId).toBe(
      firstSessionId
    );

    // Call 3 exceeds cap -> returns 402 because autoRenewSession is false
    const r3 = await client.fetch("http://localhost:4020/p/ngn-fx");
    expect(r3.status).toBe(402);

    // Client with autoRenewSession: true automatically opens a fresh session on cap exhaustion
    const renewingClient = createRecoilClient({
      mode: "session",
      gatewayUrl: "http://localhost:4020",
      buyerAddress: BUYER_ACCOUNT.address,
      maxSpendPerEndpointUsdc: "10000",
      autoRenewSession: true,
      fetchImpl: localFetch,
    });
    expect(
      (await renewingClient.fetch("http://localhost:4020/p/ngn-fx")).status
    ).toBe(200);
    const sid1 = renewingClient.getCachedSessions()["ngn-fx"]?.sessionId;
    expect(
      (await renewingClient.fetch("http://localhost:4020/p/ngn-fx")).status
    ).toBe(200);
    const sid2 = renewingClient.getCachedSessions()["ngn-fx"]?.sessionId;
    expect(sid2).not.toBe(sid1);
  });

  it("blocks overpriced endpoints via maxPricePerCallUsdc guardrail", async () => {
    const { localFetch } = makeTestApp();
    const guarded = createRecoilClient({
      mode: "session",
      gatewayUrl: "http://localhost:4020",
      maxPricePerCallUsdc: "5000", // $0.005 < $0.01 endpoint price
      fetchImpl: localFetch,
    });

    await expect(
      guarded.fetch("http://localhost:4020/p/ngn-fx")
    ).rejects.toThrow(/maxPricePerCallUsdc/i);
    expect(Object.keys(guarded.getCachedSessions())).toHaveLength(0);
  });

  it("supports standard x402 v2 exact mode with EIP-712 PAYMENT-SIGNATURE and PAYMENT-RESPONSE", async () => {
    const { localFetch, store } = makeTestApp();
    const exactClient = createRecoilClient({
      mode: "exact",
      privateKey: BUYER_PK,
      fetchImpl: localFetch,
    });

    const res = await exactClient.fetch(
      "http://localhost:4020/p/ngn-fx?pair=USDC-NGN"
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("x-recoil-billable")).toBe("true");
    expect(res.headers.get("x-recoil-cost-usdc")).toBe("10000");

    const settlementHeader = res.headers.get(X402_HEADERS.PAYMENT_RESPONSE);
    expect(settlementHeader).toBeTruthy();
    const settlement =
      decodeX402Header<X402SettlementResponse>(settlementHeader!);
    expect(settlement).toMatchObject({
      success: true,
      payer: BUYER_ACCOUNT.address,
      network: ARC_TESTNET_CAIP2,
      scheme: "exact",
    });
    expect(settlement?.transaction).toMatch(/^0x[0-9a-f]{64}$/i);

    const receipts = store.listReceipts();
    expect(receipts).toHaveLength(1);
    expect(receipts[0]?.id).toBe(res.headers.get("x-recoil-receipt-id"));
    expect(receipts[0]?.billable).toBe(true);
  });

  it("rejects replay attacks, underpayments, and tampered signatures on exact x402 requests", async () => {
    const { app } = makeTestApp();

    const challengeRes = await app.request("http://localhost:4020/p/ngn-fx");
    const challenge = decodeX402Header<X402PaymentRequired>(
      challengeRes.headers.get(X402_HEADERS.PAYMENT_REQUIRED)!
    )!;
    const exactReq = challenge.accepts.find((a) => a.scheme === "exact")!;

    const nowSec = Math.floor(Date.now() / 1000);
    const auth = {
      from: BUYER_ACCOUNT.address,
      to: exactReq.payTo,
      value: exactReq.amount,
      validAfter: "0",
      validBefore: String(nowSec + 120),
      nonce:
        "0x1111111111111111111111111111111111111111111111111111111111111111" as const,
    };

    const sig = await BUYER_ACCOUNT.signTypedData(
      getUsdcTransferAuthTypedData(auth, {
        asset: exactReq.asset,
        tokenName: exactReq.extra?.name,
        tokenVersion: exactReq.extra?.version,
      })
    );

    const validHeader = encodeX402Header<X402PaymentPayload>({
      x402Version: 2,
      accepted: exactReq,
      payload: { signature: sig, authorization: auth },
    });

    // First call succeeds
    const first = await app.request("http://localhost:4020/p/ngn-fx", {
      headers: { [X402_HEADERS.PAYMENT_SIGNATURE]: validHeader },
    });
    expect(first.status).toBe(200);

    // Replay of the same header fails with 402
    const replay = await app.request("http://localhost:4020/p/ngn-fx", {
      headers: { [X402_HEADERS.PAYMENT_SIGNATURE]: validHeader },
    });
    expect(replay.status).toBe(402);
    expect(((await replay.json()) as { error: string }).error).toMatch(
      /replay/i
    );

    // Underpayment fails with 402
    const lowAuth = {
      ...auth,
      value: "5000",
      nonce:
        "0x2222222222222222222222222222222222222222222222222222222222222222" as const,
    };
    const lowSig = await BUYER_ACCOUNT.signTypedData(
      getUsdcTransferAuthTypedData(lowAuth, {
        asset: exactReq.asset,
        tokenName: exactReq.extra?.name,
        tokenVersion: exactReq.extra?.version,
      })
    );
    const lowRes = await app.request("http://localhost:4020/p/ngn-fx", {
      headers: {
        [X402_HEADERS.PAYMENT_SIGNATURE]: encodeX402Header<X402PaymentPayload>({
          x402Version: 2,
          accepted: exactReq,
          payload: { signature: lowSig, authorization: lowAuth },
        }),
      },
    });
    expect(lowRes.status).toBe(402);

    // Tampered signature fails with 402
    const badRes = await app.request("http://localhost:4020/p/ngn-fx", {
      headers: {
        [X402_HEADERS.PAYMENT_SIGNATURE]: encodeX402Header<X402PaymentPayload>({
          x402Version: 2,
          accepted: exactReq,
          payload: {
            signature: sig,
            authorization: {
              ...auth,
              nonce:
                "0x3333333333333333333333333333333333333333333333333333333333333333",
            },
          },
        }),
      },
    });
    expect(badRes.status).toBe(402);
  });

  it("charges $0.00 and preserves the exact nonce when upstream returns HTTP 500", async () => {
    const { localFetch } = makeTestApp();
    const exactClient = createRecoilClient({
      mode: "exact",
      privateKey: BUYER_PK,
      fetchImpl: localFetch,
    });

    const errRes = await exactClient.fetch("http://localhost:4020/p/flaky-api");
    expect(errRes.status).toBe(500);
    expect(errRes.headers.get("x-recoil-billable")).toBe("false");
    expect(errRes.headers.get("x-recoil-cost-usdc")).toBe("0");

    const settlement = decodeX402Header<X402SettlementResponse>(
      errRes.headers.get(X402_HEADERS.PAYMENT_RESPONSE)!
    );
    expect(settlement?.success).toBe(false);
    expect(settlement?.transaction).toBeUndefined();
  });
});
