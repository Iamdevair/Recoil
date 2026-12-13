import { Hono } from "hono";
import { RECOIL_VAULT_ADDRESS, ARC_TESTNET_CHAIN_ID } from "@recoil/shared";
import type { ArcVaultSettler } from "../services/settler.js";
import type { IRecoilStore } from "../services/store.js";
import { buildMcpToolDefinition } from "./manifests.js";
import { executeMeteredCall } from "./proxy.js";

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

export function createMcpRoutes(opts: {
  store: IRecoilStore;
  settler: ArcVaultSettler;
  jwtSecret: string;
  fetchImpl?: typeof fetch;
}) {
  const router = new Hono();

  router.get("/", async (c) =>
    c.json({
      name: "recoil-mcp-gateway",
      protocol: "MCP JSON-RPC 2.0 (Streamable HTTP)",
      chainId: ARC_TESTNET_CHAIN_ID,
      vaultAddress: RECOIL_VAULT_ADDRESS,
      toolsCount: (await opts.store.listEndpoints()).filter((e) => e.active)
        .length,
    })
  );

  router.post("/", async (c) => {
    let req: JsonRpcRequest;
    try {
      req = (await c.req.json()) as JsonRpcRequest;
    } catch {
      return c.json(
        {
          jsonrpc: "2.0",
          id: null,
          error: { code: -32700, message: "Parse error: invalid JSON" },
        },
        400
      );
    }

    const id = req.id ?? null;

    if (req.method === "initialize") {
      return c.json({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: "2024-11-05",
          serverInfo: {
            name: "recoil-mcp-gateway",
            version: "0.1.0",
          },
          capabilities: {
            tools: {},
          },
        },
      });
    }

    if (req.method === "tools/list") {
      const tools = (await opts.store.listEndpoints())
        .filter((e) => e.active)
        .map(buildMcpToolDefinition);
      return c.json({
        jsonrpc: "2.0",
        id,
        result: { tools },
      });
    }

    if (req.method === "tools/call") {
      const params = req.params ?? {};
      const toolName = typeof params.name === "string" ? params.name : "";
      const args =
        typeof params.arguments === "object" && params.arguments !== null
          ? ({ ...(params.arguments as Record<string, unknown>) })
          : {};

      const authHeader = c.req.header("authorization");
      const headerToken = authHeader?.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : c.req.header("x-recoil-key")?.trim();
      const argToken =
        typeof args._recoilKey === "string" ? args._recoilKey : undefined;
      delete args._recoilKey;

      const token = headerToken ?? argToken;
      const endpoint = await opts.store.getEndpoint(toolName);
      if (!endpoint) {
        return c.json({
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: `Unknown MCP tool '${toolName}'` },
        });
      }

      const queryParams = new URLSearchParams();
      if (endpoint.method === "GET") {
        for (const [k, v] of Object.entries(args)) {
          if (v !== undefined && v !== null) {
            queryParams.set(k, String(v));
          }
        }
      }

      const result = await executeMeteredCall({
        slug: toolName,
        token,
        method: endpoint.method,
        queryString: queryParams.toString(),
        bodyText:
          endpoint.method !== "GET" ? JSON.stringify(args) : undefined,
        source: "mcp_tool",
        store: opts.store,
        settler: opts.settler,
        jwtSecret: opts.jwtSecret,
        fetchImpl: opts.fetchImpl,
      });

      const isError = result.status < 200 || result.status >= 300;
      return c.json({
        jsonrpc: "2.0",
        id,
        result: {
          isError,
          content: [
            {
              type: "text",
              text:
                typeof result.body === "string"
                  ? result.body
                  : JSON.stringify(result.body),
            },
          ],
          _meta: {
            httpStatus: result.status,
            receipt: result.receipt,
            remainingUsdc: result.headers["x-recoil-remaining-usdc"],
            costUsdc: result.headers["x-recoil-cost-usdc"] ?? "0",
          },
        },
      });
    }

    return c.json({
      jsonrpc: "2.0",
      id,
      error: {
        code: -32601,
        message: `Method '${req.method ?? ""}' not found`,
      },
    });
  });

  return router;
}
