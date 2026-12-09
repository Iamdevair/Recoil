import { describe, expect, it } from "vitest";
import { createApp } from "../index.js";
import { ArcVaultSettler } from "../services/settler.js";
import { RecoilStore } from "../services/store.js";

const TEST_SECRET = "mcp-test-secret";
const BUYER = "0x2222222222222222222222222222222222222222" as const;

function makeMcpTestApp() {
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
    seedDemoEndpoint: true,
    gatewayOrigin: "http://localhost:4020",
  });

  return { app: appRef, store };
}

describe("MCP Tool Gateway (/mcp) & Auto-Generated Manifests", () => {
  it("handles initialize and tools/list returning active paid tools", async () => {
    const { app } = makeMcpTestApp();

    const initRes = await app.request("/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" }),
    });
    expect(initRes.status).toBe(200);
    const initJson = (await initRes.json()) as {
      result: { serverInfo: { name: string } };
    };
    expect(initJson.result.serverInfo.name).toBe("recoil-mcp-gateway");

    const listRes = await app.request("/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
    });
    const listJson = (await listRes.json()) as {
      result: { tools: Array<{ name: string; annotations: { pricePerCallUsdc: string } }> };
    };
    expect(listJson.result.tools.length).toBe(1);
    expect(listJson.result.tools[0].name).toBe("ngn-fx-rates");
    expect(listJson.result.tools[0].annotations.pricePerCallUsdc).toBe("10000");
  });

  it("returns x402 error without a sub-key and meters tool calls with a valid sub-key", async () => {
    const { app, store } = makeMcpTestApp();

    // Unauthenticated tools/call -> isError + httpStatus 402
    const unauthRes = await app.request("/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: { name: "ngn-fx-rates", arguments: { pair: "USDC-NGN" } },
      }),
    });
    const unauthJson = (await unauthRes.json()) as {
      result: { isError: boolean; _meta: { httpStatus: number } };
    };
    expect(unauthJson.result.isError).toBe(true);
    expect(unauthJson.result._meta.httpStatus).toBe(402);

    // Mint a $1.00 capped mandate
    const sessRes = await app.request("/api/sessions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        endpointSlug: "ngn-fx-rates",
        buyer: BUYER,
        maxSpendUsdc: "1000000",
      }),
    });
    const { session } = (await sessRes.json()) as {
      session: { sessionId: string; subKey: string };
    };

    // Authenticated tools/call -> 200 OK, $0.01 deducted, signed mcp_tool receipt
    const callRes = await app.request("/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        Authorization: `Bearer ${session.subKey}`,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: { name: "ngn-fx-rates", arguments: { pair: "USDC-KES" } },
      }),
    });
    const callJson = (await callRes.json()) as {
      result: {
        isError: boolean;
        content: Array<{ text: string }>;
        _meta: {
          httpStatus: number;
          costUsdc: string;
          remainingUsdc: string;
          receipt: { source: string };
        };
      };
    };
    expect(callJson.result.isError).toBe(false);
    expect(callJson.result._meta.httpStatus).toBe(200);
    expect(callJson.result._meta.costUsdc).toBe("10000");
    expect(callJson.result._meta.remainingUsdc).toBe("990000");
    expect(callJson.result._meta.receipt.source).toBe("mcp_tool");

    const quote = JSON.parse(callJson.result.content[0].text) as { pair: string };
    expect(quote.pair).toBe("USDC-KES");
    expect(store.getSession(session.sessionId)?.spentUsdc).toBe("10000");
  });

  it("auto-generates OpenAPI 3.1 and MCP manifests per endpoint", async () => {
    const { app } = makeMcpTestApp();

    const openapiRes = await app.request("/api/endpoints/ngn-fx-rates/openapi.json");
    expect(openapiRes.status).toBe(200);
    const openapi = (await openapiRes.json()) as {
      openapi: string;
      paths: Record<string, unknown>;
    };
    expect(openapi.openapi).toBe("3.1.0");
    expect(openapi.paths["/p/ngn-fx-rates"]).toBeDefined();

    const mcpManifestRes = await app.request(
      "/api/endpoints/ngn-fx-rates/mcp-manifest.json"
    );
    expect(mcpManifestRes.status).toBe(200);
    const manifest = (await mcpManifestRes.json()) as {
      tool: { name: string };
    };
    expect(manifest.tool.name).toBe("ngn-fx-rates");

    const wellKnown = await app.request("/.well-known/mcp.json");
    expect(wellKnown.status).toBe(200);
    const wkJson = (await wellKnown.json()) as {
      mcpEndpoint: string;
      payment: { protocol: string };
      tools: Array<{ name: string }>;
    };
    expect(wkJson.payment.protocol).toBe("x402");
    expect(wkJson.tools[0].name).toBe("ngn-fx-rates");
  });
});
