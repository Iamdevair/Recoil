import { randomBytes } from "node:crypto";
import { Hono } from "hono";
import {
  signRecoilJwt,
  type EndpointRecord,
  type HttpMethod,
  type SessionMandate,
} from "@recoil/shared";
import { runOriginLockPreflight } from "../services/preflight.js";
import { deriveEndpointId, type IRecoilStore } from "../services/store.js";

export function createApiRoutes(opts: {
  store: IRecoilStore;
  jwtSecret: string;
  fetchImpl?: typeof fetch;
}) {
  const router = new Hono();

  router.post("/preflight", async (c) => {
    const body = (await c.req.json()) as {
      originUrl?: string;
      method?: HttpMethod;
      originAuthHeader?: string;
      originSecret?: string;
    };
    if (!body.originUrl) {
      return c.json({ error: "originUrl is required" }, 400);
    }
    const result = await runOriginLockPreflight({
      originUrl: body.originUrl,
      method: body.method ?? "GET",
      authHeader: body.originAuthHeader,
      authSecret: body.originSecret,
      fetchImpl: opts.fetchImpl,
    });
    return c.json(result, 200);
  });

  // Optional Smart Auto-Discovery: probes the pasted API link to detect protocol/method/sample input
  router.post("/discover", async (c) => {
    const body = (await c.req.json()) as {
      originUrl?: string;
      originAuthHeader?: string;
      originSecret?: string;
    };
    if (!body.originUrl) {
      return c.json({ error: "originUrl is required" }, 400);
    }

    const url = body.originUrl.trim();

    // 0. Check self-learning API catalog first for instant recall on repeat hosts/providers
    const cached = await opts.store.lookupApiProfile(url);
    if (cached) {
      return c.json({
        fromCatalog: true,
        detectedType: cached.protocolType,
        suggestedMethod: cached.suggestedMethod,
        suggestedKeyInUrl: cached.keyInUrl,
        suggestedAuthHeader: cached.authHeader,
        suggestedSampleInput: cached.sampleInput ?? "",
        previewFields: cached.detectedFields,
        humanSummary: `Recognized API host (${cached.hostKey}) from Recoil catalog — auto-filled method (${cached.suggestedMethod}) & sample input!`,
      });
    }

    const fetchFn = opts.fetchImpl ?? fetch;
    const headers: Record<string, string> = {
      "user-agent": "Recoil-Discover/1.0",
    };
    if (body.originSecret?.trim()) {
      headers[body.originAuthHeader?.trim() || "x-recoil-secret"] =
        body.originSecret.trim();
    }

    // 1. Check if it's an EVM Blockchain JSON-RPC (Alchemy, Infura, QuickNode, rpc.*, etc.)
    const looksLikeRpc =
      /alchemy\.com|infura\.io|quicknode|ankr\.com|\/rpc|rpc\./i.test(url);
    if (looksLikeRpc) {
      const rpcSample = JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "eth_blockNumber",
        params: [],
      });
      try {
        const rpcRes = await fetchFn(url, {
          method: "POST",
          headers: { ...headers, "content-type": "application/json" },
          body: rpcSample,
          signal: AbortSignal.timeout(4000),
        });
        if (rpcRes.ok) {
          const json = (await rpcRes.json()) as { result?: string };
          if (json?.result !== undefined) {
            await opts.store.indexApiProfile(url, {
              protocolType: "blockchain_rpc",
              suggestedMethod: "POST",
              keyInUrl: true,
              authHeader: "x-recoil-secret",
              sampleInput: rpcSample,
              detectedFields: ["jsonrpc", "id", "result"],
            });
            return c.json({
              fromCatalog: false,
              detectedType: "blockchain_rpc",
              suggestedMethod: "POST",
              suggestedKeyInUrl: true,
              suggestedSampleInput: rpcSample,
              previewFields: ["jsonrpc", "id", "result"],
              humanSummary: `Detected & indexed live Blockchain RPC (latest block: ${json.result}). Pre-filled a working query for you.`,
            });
          }
        }
      } catch {
        // fall through to generic REST discovery
      }
    }

    // 2. Probe as standard REST GET API
    try {
      const getRes = await fetchFn(url, {
        method: "GET",
        headers,
        signal: AbortSignal.timeout(4000),
      });
      if (getRes.ok) {
        const text = await getRes.text();
        try {
          const parsed = JSON.parse(text) as unknown;
          const fields =
            parsed && typeof parsed === "object" && !Array.isArray(parsed)
              ? Object.keys(parsed as Record<string, unknown>).slice(0, 6)
              : [];
          await opts.store.indexApiProfile(url, {
            protocolType: "rest_get",
            suggestedMethod: "GET",
            keyInUrl: !body.originSecret?.trim(),
            authHeader: body.originAuthHeader?.trim() || "x-recoil-secret",
            sampleInput: "",
            detectedFields: fields,
          });
          return c.json({
            fromCatalog: false,
            detectedType: "rest_get",
            suggestedMethod: "GET",
            suggestedKeyInUrl: !body.originSecret?.trim(),
            suggestedSampleInput: "",
            previewFields: fields,
            humanSummary: fields.length
              ? `Detected & indexed JSON API returning: ${fields.join(", ")}. No extra input required!`
              : "Detected & indexed live REST API. Ready to use!",
          });
        } catch {
          // non-JSON
        }
      }
      if (getRes.status === 401 || getRes.status === 403) {
        return c.json({
          fromCatalog: false,
          detectedType: "locked_api",
          suggestedMethod: "GET",
          suggestedKeyInUrl: false,
          suggestedSampleInput: "",
          previewFields: [],
          humanSummary:
            "This API is locked (401/403). Paste your API key above and click Auto-Detect again to inspect & index its live fields.",
        });
      }
    } catch {
      // network error
    }

    // 3. Probe as generic REST POST API
    try {
      const postRes = await fetchFn(url, {
        method: "POST",
        headers: { ...headers, "content-type": "application/json" },
        body: "{}",
        signal: AbortSignal.timeout(4000),
      });
      const text = await postRes.text();
      if (postRes.ok) {
        let fields: string[] = [];
        try {
          const parsed = JSON.parse(text) as unknown;
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            fields = Object.keys(parsed as Record<string, unknown>).slice(0, 6);
          }
        } catch {
          // ignore
        }
        await opts.store.indexApiProfile(url, {
          protocolType: "rest_post",
          suggestedMethod: "POST",
          keyInUrl: !body.originSecret?.trim(),
          authHeader: body.originAuthHeader?.trim() || "x-recoil-secret",
          sampleInput: "{}",
          detectedFields: fields,
        });
        return c.json({
          fromCatalog: false,
          detectedType: "rest_post",
          suggestedMethod: "POST",
          suggestedKeyInUrl: !body.originSecret?.trim(),
          suggestedSampleInput: "{}",
          previewFields: fields,
          humanSummary: fields.length
            ? `Detected & indexed POST JSON API returning: ${fields.join(", ")}.`
            : "Detected & indexed POST API.",
        });
      }
      if (postRes.status === 400 || postRes.status === 422) {
        return c.json({
          fromCatalog: false,
          detectedType: "rest_post",
          suggestedMethod: "POST",
          suggestedKeyInUrl: false,
          suggestedSampleInput: "{}",
          previewFields: [],
          humanSummary: `POST API requires specific fields — server hint: ${text.slice(0, 120)}`,
        });
      }
    } catch {
      // ignore
    }

    return c.json({
      fromCatalog: false,
      detectedType: "unknown",
      suggestedMethod: "GET",
      suggestedKeyInUrl: false,
      suggestedSampleInput: "",
      previewFields: [],
      humanSummary:
        "Could not auto-detect parameters. You can leave Sample Input blank or enter a short example manually.",
    });
  });

  router.get("/endpoints", async (c) => {
    const creator = c.req.query("creator");
    const excludeDemo = c.req.query("excludeDemo") === "true";
    const demoOnly = c.req.query("demoOnly") === "true";
    const list = (
      await opts.store.listEndpoints({ creator, excludeDemo, demoOnly })
    ).map(({ originSecret: _s, ...pub }) => pub);
    return c.json({ endpoints: list });
  });

  router.post("/endpoints", async (c) => {
    const body = (await c.req.json()) as {
      slug?: string;
      name?: string;
      description?: string;
      creator?: `0x${string}`;
      originUrl?: string;
      method?: HttpMethod;
      originAuthHeader?: string;
      originSecret?: string;
      keyInUrl?: boolean;
      sampleInput?: string;
      pricePerCallUsdc?: string;
      mode?: "edge_proxy" | "direct";
      inputSchema?: Record<string, unknown>;
    };

    if (!body.slug || !body.originUrl || !body.creator || !body.pricePerCallUsdc) {
      return c.json(
        { error: "slug, originUrl, creator, and pricePerCallUsdc are required" },
        400
      );
    }

    const method = body.method ?? "GET";
    const isBuiltInDemoOrigin = body.originUrl.includes("/mock-origin/");
    const authHeader = body.originAuthHeader?.trim() || "x-recoil-secret";
    const resolvedSecret =
      body.originSecret?.trim() ||
      (isBuiltInDemoOrigin
        ? process.env.DEMO_ORIGIN_SECRET ?? "recoil-demo-origin-lock-secret"
        : `ag_sec_${randomBytes(18).toString("hex")}`);

    const preflight = await runOriginLockPreflight({
      originUrl: body.originUrl,
      method,
      authHeader,
      authSecret: body.originSecret?.trim() || (isBuiltInDemoOrigin ? resolvedSecret : undefined),
      keyInUrl: Boolean(body.keyInUrl),
      sampleInput: body.sampleInput?.trim() || undefined,
      fetchImpl: opts.fetchImpl,
    });

    // Strict gate: NEVER create/show a Recoil link unless verification passes!
    if (preflight.status !== "passed") {
      return c.json(
        {
          error: preflight.reason,
          preflight,
        },
        422
      );
    }

    const record: EndpointRecord = {
      slug: body.slug,
      endpointId: deriveEndpointId(body.slug),
      name: body.name ?? body.slug,
      description: body.description ?? `Pay-per-call endpoint ${body.slug}`,
      creator: body.creator,
      originUrl: body.originUrl,
      method,
      originAuthHeader: authHeader,
      originSecret: resolvedSecret,
      keyInUrl: Boolean(body.keyInUrl),
      sampleInput: body.sampleInput?.trim() || undefined,
      pricePerCallUsdc: body.pricePerCallUsdc,
      active: true,
      isDemo: false,
      mode: body.mode ?? "edge_proxy",
      preflight,
      createdAt: new Date().toISOString(),
      inputSchema: body.inputSchema,
    };

    await opts.store.upsertEndpoint(record);

    // Continuously index every verified API host into Recoil's self-learning catalog
    await opts.store.indexApiProfile(record.originUrl, {
      protocolType: record.sampleInput?.includes('"jsonrpc"')
        ? "blockchain_rpc"
        : record.method === "POST"
        ? "rest_post"
        : "rest_get",
      suggestedMethod: record.method === "POST" ? "POST" : "GET",
      keyInUrl: Boolean(record.keyInUrl),
      authHeader: record.originAuthHeader || "x-recoil-secret",
      sampleInput: record.sampleInput,
      detectedFields: preflight.detectedFields ?? [],
    });

    const { originSecret: _hidden, ...pub } = record;
    return c.json(
      {
        endpoint: pub,
        preflight,
        generatedSecret:
          body.keyInUrl || body.originSecret?.trim() ? undefined : resolvedSecret,
      },
      201
    );
  });

  router.get("/sessions", async (c) => {
    const buyer = c.req.query("buyer");
    return c.json({ sessions: await opts.store.listSessions({ buyer }) });
  });

  router.post("/sessions", async (c) => {
    const body = (await c.req.json()) as {
      sessionId?: `0x${string}`;
      endpointSlug?: string;
      buyer?: `0x${string}`;
      maxSpendUsdc?: string;
      ttlSeconds?: number;
      expiresAt?: number;
      onChainTxHash?: `0x${string}`;
    };

    if (!body.endpointSlug || !body.buyer || !body.maxSpendUsdc) {
      return c.json(
        { error: "endpointSlug, buyer, and maxSpendUsdc are required" },
        400
      );
    }

    const endpoint = await opts.store.getEndpoint(body.endpointSlug);
    if (!endpoint) {
      return c.json({ error: `Endpoint '${body.endpointSlug}' not found` }, 404);
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const expiresAt = body.expiresAt ?? nowSec + (body.ttlSeconds ?? 86_400);
    const sessionId =
      body.sessionId ?? (`0x${randomBytes(32).toString("hex")}` as `0x${string}`);

    const subKey = await signRecoilJwt(
      {
        iss: "recoil",
        sub: body.buyer,
        sid: sessionId,
        eid: endpoint.endpointId,
        slug: endpoint.slug,
        max: body.maxSpendUsdc,
        iat: nowSec,
        exp: expiresAt,
      },
      opts.jwtSecret
    );

    const mandate: SessionMandate = {
      sessionId,
      endpointSlug: endpoint.slug,
      endpointId: endpoint.endpointId,
      buyer: body.buyer,
      maxSpendUsdc: body.maxSpendUsdc,
      spentUsdc: "0",
      callsCount: 0,
      expiresAt,
      closed: false,
      subKey,
      onChainTxHash: body.onChainTxHash,
      createdAt: new Date().toISOString(),
    };

    await opts.store.upsertSession(mandate);
    return c.json({ session: mandate }, 201);
  });

  router.post("/sessions/:sessionId/refund", async (c) => {
    const sessionId = c.req.param("sessionId");
    const { session, unspentUsdc } = await opts.store.closeSession(sessionId);
    if (!session) {
      return c.json({ error: "Session not found" }, 404);
    }
    return c.json({
      session,
      refundedUsdc: unspentUsdc.toString(),
    });
  });

  router.get("/receipts", async (c) => {
    const sessionId = c.req.query("sessionId");
    const buyer = c.req.query("buyer");
    return c.json({
      receipts: await opts.store.listReceipts({ sessionId, buyer }),
    });
  });

  return router;
}
