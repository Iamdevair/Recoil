import { describe, expect, it } from "vitest";
import {
  RECOIL_VAULT_ADDRESS,
  getSpendVoucherTypedData,
  signRecoilJwt,
  verifyRecoilJwt,
} from "@recoil/shared";
import { createApp } from "../index.js";
import { ArcVaultSettler } from "../services/settler.js";
import { RecoilStore, deriveEndpointId } from "../services/store.js";

const TEST_SECRET = "test-jwt-secret";
const CREATOR = "0x0419a58643Cb9bFA1667FAbf2456E3f36c2fcA62" as const;
const BUYER = "0x1111111111111111111111111111111111111111" as const;

function makeTestApp() {
  const store = new RecoilStore();
  const settler = new ArcVaultSettler({ privateKey: "" }); // dry-run local mode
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
  });

  return { app: appRef, store };
}

describe("Edge Proxy (/p/:slug), x402 Challenges & Direct Mode SDK", () => {
  it("blocks registering an unprotected origin and accepts a locked origin", async () => {
    const { app } = makeTestApp();

    const blockedRes = await app.request("/api/endpoints", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        slug: "bad-open-api",
        creator: CREATOR,
        originUrl: "http://localhost:4020/mock-origin/unprotected",
        pricePerCallUsdc: "10000",
      }),
    });
    expect(blockedRes.status).toBe(422);

    const okRes = await app.request("/api/endpoints", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        slug: "ngn-fx",
        creator: CREATOR,
        originUrl: "http://localhost:4020/mock-origin/fx-rates",
        pricePerCallUsdc: "10000", // $0.01
      }),
    });
    expect(okRes.status).toBe(201);
  });

  it("returns 402 Payment Required with x402 headers when sub-key is missing", async () => {
    const { app } = makeTestApp();
    await app.request("/api/endpoints", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        slug: "ngn-fx",
        creator: CREATOR,
        originUrl: "http://localhost:4020/mock-origin/fx-rates",
        pricePerCallUsdc: "10000",
      }),
    });

    const res = await app.request("/p/ngn-fx");
    expect(res.status).toBe(402);
    expect(res.headers.get("X-Payment-Required")).toBe("true");
    expect(res.headers.get("X-402-Vault")).toBe(RECOIL_VAULT_ADDRESS);
    expect(res.headers.get("X-402-Amount")).toBe("10000");
  });

  it("meters 2xx calls, enforces spend cap (blast-radius), and charges $0.00 on 5xx", async () => {
    const { app, store } = makeTestApp();

    // Register protected FX endpoint ($0.01/call)
    await app.request("/api/endpoints", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        slug: "ngn-fx",
        creator: CREATOR,
        originUrl: "http://localhost:4020/mock-origin/fx-rates",
        pricePerCallUsdc: "10000",
      }),
    });

    // Seed a registered endpoint that later starts throwing upstream 500s
    store.upsertEndpoint({
      slug: "flaky-api",
      endpointId: deriveEndpointId("flaky-api"),
      name: "Flaky API",
      description: "Simulates an upstream 500 error",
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

    // Create a $0.02 capped mandate (2 calls max) for ngn-fx
    const sessRes = await app.request("/api/sessions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        endpointSlug: "ngn-fx",
        buyer: BUYER,
        maxSpendUsdc: "20000",
      }),
    });
    expect(sessRes.status).toBe(201);
    const { session } = (await sessRes.json()) as {
      session: { sessionId: string; subKey: string };
    };

    // Call 1 -> 200 OK, $0.01 billed, $0.01 remaining
    const call1 = await app.request("/p/ngn-fx?pair=USDC-NGN", {
      headers: { Authorization: `Bearer ${session.subKey}` },
    });
    expect(call1.status).toBe(200);
    expect(call1.headers.get("x-recoil-cost-usdc")).toBe("10000");
    expect(call1.headers.get("x-recoil-remaining-usdc")).toBe("10000");

    // Cross-tool isolation: using ngn-fx sub-key on flaky-api must fail 401
    const wrongTool = await app.request("/p/flaky-api", {
      headers: { Authorization: `Bearer ${session.subKey}` },
    });
    expect(wrongTool.status).toBe(401);

    // Call 2 -> 200 OK, $0.01 billed, $0.00 remaining
    const call2 = await app.request("/p/ngn-fx", {
      headers: { Authorization: `Bearer ${session.subKey}` },
    });
    expect(call2.status).toBe(200);
    expect(call2.headers.get("x-recoil-remaining-usdc")).toBe("0");

    // Call 3 -> Cap exhausted! Blocked with 402 Payment Required
    const call3 = await app.request("/p/ngn-fx", {
      headers: { Authorization: `Bearer ${session.subKey}` },
    });
    expect(call3.status).toBe(402);

    // Test 5xx = $0.00 billing on flaky-api
    const flakySessRes = await app.request("/api/sessions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        endpointSlug: "flaky-api",
        buyer: BUYER,
        maxSpendUsdc: "20000",
      }),
    });
    const { session: flakySess } = (await flakySessRes.json()) as {
      session: { sessionId: string; subKey: string };
    };
    const errCall = await app.request("/p/flaky-api", {
      headers: { Authorization: `Bearer ${flakySess.subKey}` },
    });
    expect(errCall.status).toBe(500);
    expect(errCall.headers.get("x-recoil-billable")).toBe("false");
    expect(errCall.headers.get("x-recoil-cost-usdc")).toBe("0");
    expect(errCall.headers.get("x-recoil-remaining-usdc")).toBe("20000");
    expect(store.getSession(flakySess.sessionId)?.spentUsdc).toBe("0");
  });

  it("verifies Mode A (Direct Mode) JWT offline in 0ms and rejects expired tokens", async () => {
    const now = Math.floor(Date.now() / 1000);
    const sid = deriveEndpointId("session-direct");
    const eid = deriveEndpointId("ngn-fx");

    const token = await signRecoilJwt(
      {
        iss: "recoil",
        sub: BUYER,
        sid,
        eid,
        slug: "ngn-fx",
        max: "1000000",
        iat: now,
        exp: now + 60,
      },
      TEST_SECRET
    );

    const valid = await verifyRecoilJwt(token, TEST_SECRET, now + 10);
    expect(valid.valid).toBe(true);
    expect(valid.payload?.sid).toBe(sid);

    const expired = await verifyRecoilJwt(token, TEST_SECRET, now + 120);
    expect(expired.valid).toBe(false);

    const typed = getSpendVoucherTypedData({
      sessionId: sid,
      cumulativeAmount: 50_000n,
      nonce: 1n,
    });
    expect(typed.domain.name).toBe("RecoilVault");
    expect(typed.domain.verifyingContract).toBe(RECOIL_VAULT_ADDRESS);
  });
});
