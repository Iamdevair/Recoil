import type { Config, Context } from "@netlify/functions";
import {
  ArcVaultSettler,
  RecoilStore,
  X402Verifier,
  createApp,
} from "@recoil/gateway";

function getEnv(key: string): string | undefined {
  const netlifyGlobal = (
    globalThis as {
      Netlify?: { env?: { get(name: string): string | undefined } };
    }
  ).Netlify;
  const fromNetlify =
    netlifyGlobal?.env ? netlifyGlobal.env.get(key) : undefined;
  return fromNetlify ?? process.env[key];
}

let cachedApp: ReturnType<typeof createApp> | null = null;
let cachedOrigin: string | null = null;

function getApp(origin: string): ReturnType<typeof createApp> {
  if (cachedApp && cachedOrigin === origin) {
    return cachedApp;
  }

  const demoSecret = getEnv("DEMO_ORIGIN_SECRET");
  if (demoSecret && !process.env.DEMO_ORIGIN_SECRET) {
    process.env.DEMO_ORIGIN_SECRET = demoSecret;
  }

  const store = new RecoilStore({ persistPath: "/tmp/recoil-store.json" });
  const settler = new ArcVaultSettler({
    rpcUrl: getEnv("ARC_TESTNET_RPC_URL"),
    vaultAddress: getEnv("RECOIL_VAULT_ADDRESS") as `0x${string}` | undefined,
    privateKey: getEnv("SETTLER_PRIVATE_KEY"),
  });

  let createdApp!: ReturnType<typeof createApp>;

  const fetchImpl: typeof fetch = async (input, init) => {
    const rawUrl =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

    if (rawUrl.startsWith(`${origin}/mock-origin/`)) {
      const req = input instanceof Request ? input : new Request(rawUrl, init);
      return createdApp.fetch(req);
    }

    return fetch(input, init);
  };

  const x402Verifier = new X402Verifier({
    facilitatorUrl: getEnv("X402_FACILITATOR_URL"),
    fetchImpl,
  });

  createdApp = createApp({
    store,
    settler,
    x402Verifier,
    jwtSecret: getEnv("RECOIL_JWT_SECRET"),
    fetchImpl,
    seedDemoEndpoint: true,
    gatewayOrigin: origin,
  });

  cachedApp = createdApp;
  cachedOrigin = origin;
  return createdApp;
}

export default async (req: Request, _context: Context): Promise<Response> => {
  const origin = new URL(req.url).origin;
  return getApp(origin).fetch(req);
};

export const config: Config = {
  path: [
    "/health",
    "/.well-known/mcp.json",
    "/api/*",
    "/p/*",
    "/mcp",
    "/mock-origin/*",
  ],
};
