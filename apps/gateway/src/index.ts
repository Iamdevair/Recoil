import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import {
  RECOIL_TREASURY_ADDRESS,
  RECOIL_VAULT_ADDRESS,
  ARC_TESTNET_CHAIN_ID,
  ARC_TESTNET_USDC_ADDRESS,
} from "@recoil/shared";
import { createApiRoutes } from "./routes/api.js";
import { createDemoOriginRoutes } from "./routes/demo-origin.js";
import { buildMcpToolDefinition, createManifestRoutes } from "./routes/manifests.js";
import { createMcpRoutes } from "./routes/mcp.js";
import { createProxyRoutes } from "./routes/proxy.js";
import {
  PostgresRecoilStore,
  type SqlQueryable,
} from "./services/postgres-store.js";
import { ArcVaultSettler } from "./services/settler.js";
import {
  RecoilStore,
  deriveEndpointId,
  type IRecoilStore,
} from "./services/store.js";
import { X402Verifier } from "./services/x402-verifier.js";

export {
  ArcVaultSettler,
  PostgresRecoilStore,
  RecoilStore,
  deriveEndpointId,
  X402Verifier,
  type IRecoilStore,
  type SqlQueryable,
};

function loadRootEnv() {
  const candidates = [resolve(process.cwd(), ".env"), resolve(process.cwd(), "../../.env")];
  for (const p of candidates) {
    if (!existsSync(p)) continue;
    const lines = readFileSync(p, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const k = trimmed.slice(0, eq).trim();
      const v = trimmed.slice(eq + 1).trim();
      if (!(k in process.env)) {
        process.env[k] = v;
      }
    }
    break;
  }
}

export interface AppOptions {
  store?: IRecoilStore;
  storageMode?: "postgres" | "file" | "memory";
  settler?: ArcVaultSettler;
  x402Verifier?: X402Verifier;
  jwtSecret?: string;
  fetchImpl?: typeof fetch;
  seedDemoEndpoint?: boolean;
  gatewayOrigin?: string;
}

function buildDemoEndpointRecord(gatewayOrigin: string) {
  return {
    slug: "ngn-fx-rates",
    endpointId: deriveEndpointId("ngn-fx-rates"),
    name: "Africa Parallel FX & P2P Liquidity",
    description:
      "Real-time official vs. parallel P2P USDC liquidity quotes for NGN, KES, GHS, and ZAR corridors.",
    creator: RECOIL_TREASURY_ADDRESS,
    originUrl: `${gatewayOrigin}/mock-origin/fx-rates`,
    method: "GET" as const,
    originAuthHeader: "x-recoil-secret",
    originSecret:
      process.env.DEMO_ORIGIN_SECRET ?? "recoil-demo-origin-lock-secret",
    pricePerCallUsdc: "10000", // $0.01 USDC
    active: true,
    isDemo: true,
    mode: "edge_proxy" as const,
    preflight: {
      status: "passed" as const,
      httpStatus: 401,
      checkedUrl: `${gatewayOrigin}/mock-origin/fx-rates`,
      method: "GET" as const,
      reason: "Verified locked JSON API (8 fields detected).",
      checkedAt: new Date().toISOString(),
      verifiedApi: true,
      isJsonApi: true,
      detectedFields: [
        "pair",
        "officialMidRate",
        "parallelP2pBid",
        "parallelP2pAsk",
      ],
    },
    createdAt: new Date().toISOString(),
    inputSchema: {
      type: "object",
      properties: {
        pair: {
          type: "string",
          enum: ["USDC-NGN", "USDC-KES", "USDC-GHS", "USDC-ZAR"],
          description: "Stablecoin-to-local fiat corridor pair",
        },
      },
    },
  };
}

export function createApp(opts: AppOptions = {}) {
  const app = new Hono();
  const store: IRecoilStore = opts.store ?? new RecoilStore();
  const storageMode =
    opts.storageMode ??
    (store instanceof PostgresRecoilStore ? "postgres" : "memory");
  const settler = opts.settler ?? new ArcVaultSettler();
  const x402Verifier =
    opts.x402Verifier ?? new X402Verifier({ fetchImpl: opts.fetchImpl, store });
  const jwtSecret =
    opts.jwtSecret ??
    process.env.RECOIL_JWT_SECRET ??
    "dev-recoil-jwt-secret-change-me";
  const gatewayOrigin =
    opts.gatewayOrigin ?? `http://localhost:${process.env.GATEWAY_PORT ?? 4020}`;

  app.use(
    "*",
    cors({
      origin: "*",
      allowHeaders: [
        "Content-Type",
        "Authorization",
        "X-Recoil-Key",
        "PAYMENT-SIGNATURE",
        "X-PAYMENT",
      ],
      exposeHeaders: [
        "PAYMENT-REQUIRED",
        "PAYMENT-RESPONSE",
        "X-PAYMENT-RESPONSE",
        "X-Payment-Required",
        "X-402-Scheme",
        "X-402-Network",
        "X-402-Chain-Id",
        "X-402-Asset",
        "X-402-Vault",
        "X-402-Endpoint-Id",
        "X-402-Amount",
        "x-recoil-receipt-id",
        "x-recoil-billable",
        "x-recoil-cost-usdc",
        "x-recoil-remaining-usdc",
        "x-recoil-settlement-tx",
      ],
    })
  );

  if (opts.seedDemoEndpoint && store instanceof RecoilStore && !store.getEndpoint("ngn-fx-rates")) {
    store.upsertEndpoint(buildDemoEndpointRecord(gatewayOrigin));
  }

  let initPromise: Promise<void> | null = null;
  const needsAsyncInit =
    store instanceof PostgresRecoilStore ||
    (opts.seedDemoEndpoint && !(store instanceof RecoilStore));

  if (needsAsyncInit) {
    const ensureReady = async () => {
      if (!initPromise) {
        initPromise = (async () => {
          if (store instanceof PostgresRecoilStore) {
            await store.ensureSchema();
          }
          if (opts.seedDemoEndpoint) {
            const existing = await store.getEndpoint("ngn-fx-rates");
            if (!existing) {
              await store.upsertEndpoint(buildDemoEndpointRecord(gatewayOrigin));
            }
          }
        })().catch((err) => {
          initPromise = null;
          throw err;
        });
      }
      await initPromise;
    };

    app.use("*", async (_c, next) => {
      await ensureReady();
      await next();
    });
  }

  app.get("/health", (c) =>
    c.json({
      service: "recoil-gateway",
      status: "ok",
      storage: storageMode,
      chainId: ARC_TESTNET_CHAIN_ID,
      vaultAddress: RECOIL_VAULT_ADDRESS,
    })
  );

  // Machine-readable autonomous AI agent discovery manifest
  app.get("/.well-known/mcp.json", async (c) => {
    const tools = (await store.listEndpoints())
      .filter((e) => e.active)
      .map(buildMcpToolDefinition);
    return c.json({
      schemaVersion: "1.0",
      serverName: "recoil-mcp-gateway",
      mcpEndpoint: `${gatewayOrigin}/mcp`,
      transport: "streamable-http",
      payment: {
        protocol: "x402",
        x402Version: 2,
        schemes: ["recoil-vault-v1", "exact"],
        scheme: "recoil-vault-v1",
        network: "arc-testnet",
        chainId: ARC_TESTNET_CHAIN_ID,
        vaultAddress: RECOIL_VAULT_ADDRESS,
        asset: ARC_TESTNET_USDC_ADDRESS,
      },
      tools,
    });
  });

  // Built-in demo protected regional FX origin (plus unprotected & 500 test routes)
  app.route("/mock-origin", createDemoOriginRoutes());

  const fetchImpl = opts.fetchImpl;

  // Management API (Preflight, Endpoints, Sessions, Receipts)
  app.route("/api", createApiRoutes({ store, jwtSecret, fetchImpl }));

  // Auto-generated OpenAPI & MCP manifests per endpoint
  app.route("/api/endpoints", createManifestRoutes({ store, gatewayOrigin }));

  // Edge Proxy Mode (/p/:slug)
  app.route(
    "/p",
    createProxyRoutes({ store, settler, x402Verifier, jwtSecret, fetchImpl })
  );

  // MCP Tool Gateway (/mcp)
  app.route("/mcp", createMcpRoutes({ store, settler, jwtSecret, fetchImpl }));

  return app;
}

const isDirectRun =
  process.argv[1] !== undefined &&
  (process.argv[1].endsWith("index.ts") || process.argv[1].endsWith("index.js"));

if (isDirectRun) {
  loadRootEnv();
  const port = Number(process.env.PORT ?? process.env.GATEWAY_PORT ?? 4020);
  const publicOrigin =
    process.env.PUBLIC_GATEWAY_URL ??
    process.env.RENDER_EXTERNAL_URL ??
    `http://localhost:${port}`;
  const persistPath = resolve(process.cwd(), "data/recoil-store.json");
  const store = new RecoilStore({ persistPath });
  const app = createApp({
    store,
    seedDemoEndpoint: true,
    gatewayOrigin: publicOrigin,
  });
  serve({ fetch: app.fetch, port }, (info) => {
    console.log(`Recoil Gateway listening on ${publicOrigin} (port ${info.port})`);
  });
}
