export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type PreflightStatus = "passed" | "blocked" | "warning";

export interface PreflightResult {
  status: PreflightStatus;
  httpStatus: number | null;
  checkedUrl: string;
  method: HttpMethod;
  reason: string;
  checkedAt: string;
  /** True when authenticated Probe 2 confirmed a real JSON/API response (not an HTML webpage) */
  verifiedApi?: boolean;
  isJsonApi?: boolean;
  detectedFields?: string[];
}

export interface EndpointRecord {
  slug: string;
  endpointId: `0x${string}`;
  name: string;
  description: string;
  creator: `0x${string}`;
  originUrl: string;
  method: HttpMethod;
  /** Header name used to authenticate against the creator origin (e.g. x-recoil-secret, x-api-key, Authorization) */
  originAuthHeader?: string;
  /** Secret or API key sent to creator origin */
  originSecret: string;
  /** True when the creator's private API key is embedded in the originUrl itself (e.g. Alchemy RPC) */
  keyInUrl?: boolean;
  /** Optional sample query string (GET) or JSON body (POST) pre-filled for buyers on /try */
  sampleInput?: string;
  /** Raw USDC units (6 decimals), e.g. 10000 = $0.01 */
  pricePerCallUsdc: string;
  active: boolean;
  isDemo?: boolean;
  mode: "edge_proxy" | "direct";
  preflight: PreflightResult;
  createdAt: string;
  /** Optional JSON Schema for MCP tool inputs */
  inputSchema?: Record<string, unknown>;
}

export interface SessionMandate {
  sessionId: `0x${string}`;
  endpointSlug: string;
  endpointId: `0x${string}`;
  buyer: `0x${string}`;
  /** Raw USDC units (6 decimals) */
  maxSpendUsdc: string;
  spentUsdc: string;
  callsCount: number;
  expiresAt: number; // unix seconds
  closed: boolean;
  subKey: string; // scoped JWT
  onChainTxHash?: `0x${string}`;
  createdAt: string;
}

export interface SessionJwtPayload {
  iss: "recoil";
  sub: `0x${string}`; // buyer address
  sid: `0x${string}`; // sessionId
  eid: `0x${string}`; // endpointId
  slug: string;
  max: string; // maxSpendUsdc (raw 6-dec)
  exp: number; // unix seconds
  iat: number; // unix seconds
}

export interface CallReceipt {
  id: string;
  sessionId: `0x${string}`;
  endpointSlug: string;
  requestHash: `0x${string}`;
  status: number;
  billable: boolean;
  costUsdc: string;
  timestamp: string;
  signature: string;
  settlementTxHash?: `0x${string}`;
  source: "http_proxy" | "mcp_tool";
}

export interface X402Challenge {
  scheme: "recoil-vault-v1";
  network: "arc-testnet";
  chainId: 5042002;
  vaultAddress: `0x${string}`;
  asset: `0x${string}`;
  endpointId: `0x${string}`;
  endpointSlug: string;
  pricePerCallUsdc: string;
  reason: string;
}

export interface SpendVoucher {
  sessionId: `0x${string}`;
  cumulativeAmount: bigint;
  nonce: bigint;
}

export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: {
    pricePerCallUsdc: string;
    endpointSlug: string;
    vaultAddress: `0x${string}`;
  };
}
