import { describe, expect, it } from "vitest";
import { createApp } from "../index.js";
import { runOriginLockPreflight } from "./preflight.js";

describe("Origin-Lock Preflight Validator", () => {
  it("BLOCKS activation when origin returns 200 OK without x-recoil-secret", async () => {
    const res = await runOriginLockPreflight({
      originUrl: "https://api.example.com/v1/fx",
      method: "GET",
      fetchImpl: async () => new Response('{"ok":true}', { status: 200 }),
    });
    expect(res.status).toBe("blocked");
    expect(res.httpStatus).toBe(200);
  });

  it("PASSES when origin returns 401 Unauthorized without x-recoil-secret", async () => {
    const res = await runOriginLockPreflight({
      originUrl: "https://api.example.com/v1/fx",
      method: "POST",
      fetchImpl: async (_url, init) => {
        expect(init?.method).toBe("POST");
        return new Response('{"error":"unauthorized"}', { status: 401 });
      },
    });
    expect(res.status).toBe("passed");
    expect(res.httpStatus).toBe(401);
  });

  it("PASSES when origin returns 403 Forbidden without x-recoil-secret", async () => {
    const res = await runOriginLockPreflight({
      originUrl: "https://api.example.com/v1/fx",
      method: "GET",
      fetchImpl: async () => new Response("Forbidden", { status: 403 }),
    });
    expect(res.status).toBe("passed");
    expect(res.httpStatus).toBe(403);
  });

  it("WARNS when origin returns 500 or 404", async () => {
    const res500 = await runOriginLockPreflight({
      originUrl: "https://api.example.com/v1/fx",
      method: "GET",
      fetchImpl: async () => new Response("Server Error", { status: 500 }),
    });
    expect(res500.status).toBe("warning");
    expect(res500.httpStatus).toBe(500);
  });

  it("integrates with live demo origin routes (blocks unprotected, passes locked FX origin)", async () => {
    const app = createApp();
    const localFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      const parsed = new URL(url);
      return app.request(parsed.pathname + parsed.search, init);
    };

    const blocked = await runOriginLockPreflight({
      originUrl: "http://localhost:4020/mock-origin/unprotected",
      method: "GET",
      fetchImpl: localFetch,
    });
    expect(blocked.status).toBe("blocked");

    const passed = await runOriginLockPreflight({
      originUrl: "http://localhost:4020/mock-origin/fx-rates",
      method: "GET",
      fetchImpl: localFetch,
    });
    expect(passed.status).toBe("passed");
    expect(passed.httpStatus).toBe(401);

    // Calling with the valid secret returns 200 with NGN FX corridor quote
    const authed = await app.request("/mock-origin/fx-rates?pair=USDC-NGN", {
      headers: { "x-recoil-secret": "recoil-demo-origin-lock-secret" },
    });
    expect(authed.status).toBe(200);
    const data = (await authed.json()) as {
      pair: string;
      parallelP2pBid: number;
      parallelP2pAsk: number;
    };
    expect(data.pair).toBe("USDC-NGN");
    expect(data.parallelP2pAsk).toBeGreaterThan(data.parallelP2pBid);
  });

  it("verifies real JSON API on Probe 2 and blocks HTML webpages", async () => {
    const htmlRes = await runOriginLockPreflight({
      originUrl: "https://example.com/landing",
      method: "GET",
      authHeader: "x-api-key",
      authSecret: "sk_live_123",
      fetchImpl: async (_url, init) => {
        const headers = init?.headers as Record<string, string> | undefined;
        if (!headers?.["x-api-key"]) return new Response("Locked", { status: 401 });
        return new Response("<!DOCTYPE html><html><body>Hi</body></html>", {
          status: 200,
          headers: { "content-type": "text/html" },
        });
      },
    });
    expect(htmlRes.status).toBe("blocked");
    expect(htmlRes.isJsonApi).toBe(false);

    const jsonRes = await runOriginLockPreflight({
      originUrl: "https://api.example.com/rates",
      method: "GET",
      authHeader: "x-api-key",
      authSecret: "sk_live_123",
      fetchImpl: async (_url, init) => {
        const headers = init?.headers as Record<string, string> | undefined;
        if (headers?.["x-api-key"] !== "sk_live_123") {
          return new Response("Unauthorized", { status: 401 });
        }
        return new Response(JSON.stringify({ pair: "USDC-NGN", rate: 1620 }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      },
    });
    expect(jsonRes.status).toBe("passed");
    expect(jsonRes.verifiedApi).toBe(true);
    expect(jsonRes.detectedFields).toEqual(["pair", "rate"]);
  });

  it("indexes verified API hosts in apiCatalog and recalls them on repeat discover calls", async () => {
    let probeCalls = 0;
    const app = createApp({
      fetchImpl: async () => {
        probeCalls += 1;
        return new Response(JSON.stringify({ city: "Lagos", tempC: 30 }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      },
    });

    const first = await app.request("/api/discover", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ originUrl: "https://weather.example.com/v1/now" }),
    });
    const firstJson = (await first.json()) as { fromCatalog: boolean; previewFields: string[] };
    expect(firstJson.fromCatalog).toBe(false);
    expect(firstJson.previewFields).toEqual(["city", "tempC"]);
    expect(probeCalls).toBe(1);

    // Second call to another path on the same host recalls instantly from apiCatalog!
    const second = await app.request("/api/discover", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ originUrl: "https://weather.example.com/v1/forecast" }),
    });
    const secondJson = (await second.json()) as { fromCatalog: boolean; previewFields: string[] };
    expect(secondJson.fromCatalog).toBe(true);
    expect(secondJson.previewFields).toEqual(["city", "tempC"]);
    expect(probeCalls).toBe(1);
  });
});
