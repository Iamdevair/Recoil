import { Hono } from "hono";
import {
  RECOIL_VAULT_ADDRESS,
  ARC_TESTNET_CHAIN_ID,
  formatUsdc,
  type EndpointRecord,
  type McpToolDefinition,
} from "@recoil/shared";
import type { IRecoilStore } from "../services/store.js";

export function buildMcpToolDefinition(ep: EndpointRecord): McpToolDefinition {
  const priceUsd = formatUsdc(ep.pricePerCallUsdc);
  return {
    name: ep.slug,
    description: `${ep.name} — ${ep.description} ($${priceUsd} USDC/call on Arc Testnet)`,
    inputSchema: ep.inputSchema ?? {
      type: "object",
      properties: {
        pair: {
          type: "string",
          description: "Optional query parameter",
        },
      },
    },
    annotations: {
      pricePerCallUsdc: ep.pricePerCallUsdc,
      endpointSlug: ep.slug,
      vaultAddress: RECOIL_VAULT_ADDRESS,
    },
  };
}

export function buildOpenApiSpec(ep: EndpointRecord, gatewayOrigin: string) {
  const methodKey = ep.method.toLowerCase();
  return {
    openapi: "3.1.0",
    info: {
      title: `Recoil — ${ep.name}`,
      version: "1.0.0",
      description: `${ep.description} Metered at $${formatUsdc(ep.pricePerCallUsdc)} USDC per 2xx call on Arc Testnet (Chain ${ARC_TESTNET_CHAIN_ID}).`,
    },
    servers: [{ url: gatewayOrigin }],
    components: {
      securitySchemes: {
        RecoilSessionKey: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "Scoped Recoil Session Sub-Key bound to an on-chain USDC spending mandate.",
        },
      },
    },
    paths: {
      [`/p/${ep.slug}`]: {
        [methodKey]: {
          operationId: ep.slug,
          summary: ep.name,
          security: [{ RecoilSessionKey: [] }],
          responses: {
            "200": {
              description: "Successful 2xx response (billable)",
            },
            "402": {
              description:
                "Payment Required — returns x402 challenge headers pointing to RecoilVault on Arc Testnet",
            },
          },
        },
      },
    },
  };
}

export function createManifestRoutes(opts: {
  store: IRecoilStore;
  gatewayOrigin: string;
}) {
  const router = new Hono();

  router.get("/:slug/openapi.json", async (c) => {
    const ep = await opts.store.getEndpoint(c.req.param("slug"));
    if (!ep) return c.json({ error: "Endpoint not found" }, 404);
    return c.json(buildOpenApiSpec(ep, opts.gatewayOrigin));
  });

  router.get("/:slug/mcp-manifest.json", async (c) => {
    const ep = await opts.store.getEndpoint(c.req.param("slug"));
    if (!ep) return c.json({ error: "Endpoint not found" }, 404);
    return c.json({
      server: {
        name: "recoil-mcp-gateway",
        url: `${opts.gatewayOrigin}/mcp`,
        transport: "streamable-http",
        authHeader: "Authorization: Bearer <RECOIL_SESSION_SUBKEY>",
      },
      tool: buildMcpToolDefinition(ep),
    });
  });

  return router;
}
