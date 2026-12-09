import { Hono, type Context } from "hono";

const DEMO_SECRET =
  process.env.DEMO_ORIGIN_SECRET ?? "recoil-demo-origin-lock-secret";

interface LiveRateCache {
  rates: Record<string, number>;
  source: "live_open_er_api" | "fallback_snapshot";
  fetchedAt: string;
  expiresAtMs: number;
}

const FALLBACK_RATES: Record<string, number> = {
  NGN: 1585.0,
  KES: 129.4,
  GHS: 15.2,
  ZAR: 18.15,
};

let rateCache: LiveRateCache | null = null;

async function getRegionalUsdRates(): Promise<LiveRateCache> {
  const now = Date.now();
  if (rateCache && rateCache.expiresAtMs > now) {
    return rateCache;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", {
      signal: controller.signal,
    });
    if (res.ok) {
      const json = (await res.json()) as { rates?: Record<string, number> };
      if (json.rates?.NGN) {
        rateCache = {
          rates: {
            NGN: json.rates.NGN,
            KES: json.rates.KES ?? FALLBACK_RATES.KES,
            GHS: json.rates.GHS ?? FALLBACK_RATES.GHS,
            ZAR: json.rates.ZAR ?? FALLBACK_RATES.ZAR,
          },
          source: "live_open_er_api",
          fetchedAt: new Date().toISOString(),
          expiresAtMs: now + 60_000,
        };
        return rateCache;
      }
    }
  } catch {
    // Graceful fallback when offline or in sandboxed test runs
  } finally {
    clearTimeout(timer);
  }

  return {
    rates: FALLBACK_RATES,
    source: "fallback_snapshot",
    fetchedAt: new Date().toISOString(),
    expiresAtMs: now + 15_000,
  };
}

function buildCorridorQuote(pair: string, cache: LiveRateCache) {
  const normalized = pair.toUpperCase();
  const quoteCurrency = normalized.split("-")[1] ?? "NGN";
  const officialRate = cache.rates[quoteCurrency] ?? cache.rates.NGN;

  // Simulated exclusive regional P2P & parallel liquidity spread over official mid
  const parallelPremium = quoteCurrency === "NGN" ? 1.032 : 1.015;
  const parallelMid = Number((officialRate * parallelPremium).toFixed(2));
  const p2pBid = Number((parallelMid * 0.996).toFixed(2));
  const p2pAsk = Number((parallelMid * 1.005).toFixed(2));

  return {
    pair: `USDC-${quoteCurrency}`,
    officialMidRate: Number(officialRate.toFixed(2)),
    parallelP2pBid: p2pBid,
    parallelP2pAsk: p2pAsk,
    spreadBps: Math.round(((p2pAsk - p2pBid) / parallelMid) * 10_000),
    estimatedLiquidityDepthUsd: quoteCurrency === "NGN" ? 4_850_000 : 1_200_000,
    corridorStatus: "active",
    feedSource: cache.source,
    timestamp: cache.fetchedAt,
  };
}

export function createDemoOriginRoutes() {
  const router = new Hono();

  // 1. PROTECTED Regional FX & P2P Liquidity API (requires x-recoil-secret)
  const handleFxRates = async (c: Context) => {
    const secret = c.req.header("x-recoil-secret");
    if (secret !== DEMO_SECRET) {
      return c.json(
        { error: "Unauthorized: missing or invalid x-recoil-secret" },
        401
      );
    }

    let pair = c.req.query("pair") ?? "USDC-NGN";
    if (c.req.method === "POST") {
      try {
        const body = (await c.req.json()) as { pair?: string };
        if (body.pair) pair = body.pair;
      } catch {
        // empty body ok
      }
    }

    const cache = await getRegionalUsdRates();
    return c.json(buildCorridorQuote(pair, cache), 200);
  };

  router.get("/fx-rates", handleFxRates);
  router.post("/fx-rates", handleFxRates);

  // 2. INTENTIONALLY UNPROTECTED endpoint (for live Origin-Lock BLOCK demo)
  router.get("/unprotected", (c) =>
    c.json(
      {
        warning: "This endpoint is NOT locked with x-recoil-secret",
        sampleRate: 1635.5,
      },
      200
    )
  );

  // 3. PROTECTED 500 error endpoint (for 2xx-only $0.00 billing demo)
  const handleError500 = (c: Context) => {
    const secret = c.req.header("x-recoil-secret");
    if (secret !== DEMO_SECRET) {
      return c.json(
        { error: "Unauthorized: missing or invalid x-recoil-secret" },
        401
      );
    }
    return c.json(
      { error: "Simulated upstream 500 — must NOT bill the buyer ($0.00)" },
      500
    );
  };

  router.get("/error-500", handleError500);
  router.post("/error-500", handleError500);

  return router;
}
