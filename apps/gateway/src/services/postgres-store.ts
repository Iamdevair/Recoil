import type {
  CallReceipt,
  EndpointRecord,
  HttpMethod,
  PreflightResult,
  SessionMandate,
} from "@recoil/shared";
import {
  extractHostKey,
  type ApiCatalogEntry,
  type IRecoilStore,
} from "./store.js";

/** Minimal queryable interface satisfied by `getDatabase().pool` and `pg.Pool`. */
export interface SqlQueryable {
  query<T extends Record<string, unknown> = Record<string, unknown>>(
    text: string,
    values?: unknown[]
  ): Promise<{ rows: T[]; rowCount?: number | null }>;
}

function toIsoString(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string" && value.length > 0) return value;
  return new Date().toISOString();
}

function parseJsonValue<T>(value: unknown): T {
  if (typeof value === "string") {
    return JSON.parse(value) as T;
  }
  return value as T;
}

function mapEndpointRow(row: Record<string, unknown>): EndpointRecord {
  return {
    slug: String(row.slug),
    endpointId: String(row.endpoint_id) as `0x${string}`,
    name: String(row.name),
    description: String(row.description),
    creator: String(row.creator) as `0x${string}`,
    originUrl: String(row.origin_url),
    method: String(row.method) as HttpMethod,
    originAuthHeader: String(row.origin_auth_header),
    originSecret: String(row.origin_secret),
    keyInUrl: Boolean(row.key_in_url),
    sampleInput:
      row.sample_input !== null && row.sample_input !== undefined
        ? String(row.sample_input)
        : undefined,
    pricePerCallUsdc: String(row.price_per_call_usdc),
    active: Boolean(row.active),
    isDemo: Boolean(row.is_demo),
    mode: String(row.mode) as "edge_proxy" | "direct",
    preflight: parseJsonValue<PreflightResult>(row.preflight),
    createdAt: toIsoString(row.created_at),
    inputSchema:
      row.input_schema !== null && row.input_schema !== undefined
        ? parseJsonValue<Record<string, unknown>>(row.input_schema)
        : undefined,
  };
}

function mapSessionRow(row: Record<string, unknown>): SessionMandate {
  return {
    sessionId: String(row.session_id) as `0x${string}`,
    endpointSlug: String(row.endpoint_slug),
    endpointId: String(row.endpoint_id) as `0x${string}`,
    buyer: String(row.buyer) as `0x${string}`,
    maxSpendUsdc: String(row.max_spend_usdc),
    spentUsdc: String(row.spent_usdc),
    callsCount: Number(row.calls_count),
    expiresAt: Number(row.expires_at),
    closed: Boolean(row.closed),
    subKey: String(row.sub_key),
    onChainTxHash:
      row.on_chain_tx_hash !== null && row.on_chain_tx_hash !== undefined
        ? (String(row.on_chain_tx_hash) as `0x${string}`)
        : undefined,
    createdAt: toIsoString(row.created_at),
  };
}

function mapReceiptRow(row: Record<string, unknown>): CallReceipt {
  return {
    id: String(row.id),
    sessionId: String(row.session_id) as `0x${string}`,
    endpointSlug: String(row.endpoint_slug),
    requestHash: String(row.request_hash) as `0x${string}`,
    status: Number(row.status),
    billable: Boolean(row.billable),
    costUsdc: String(row.cost_usdc),
    timestamp: toIsoString(row.timestamp),
    settlementTxHash:
      row.settlement_tx_hash !== null && row.settlement_tx_hash !== undefined
        ? (String(row.settlement_tx_hash) as `0x${string}`)
        : undefined,
    signature: String(row.signature),
    source: String(row.source) as "http_proxy" | "mcp_tool",
  };
}

function mapCatalogRow(row: Record<string, unknown>): ApiCatalogEntry {
  return {
    hostKey: String(row.host_key),
    protocolType: String(row.protocol_type) as ApiCatalogEntry["protocolType"],
    suggestedMethod: String(row.suggested_method) as "GET" | "POST",
    keyInUrl: Boolean(row.key_in_url),
    authHeader: String(row.auth_header),
    sampleInput:
      row.sample_input !== null && row.sample_input !== undefined
        ? String(row.sample_input)
        : undefined,
    detectedFields: parseJsonValue<string[]>(row.detected_fields) ?? [],
    timesSeen: Number(row.times_seen),
    updatedAt: toIsoString(row.updated_at),
  };
}

/** Idempotent Postgres DDL statements matching migrations/001_create_recoil_tables.sql. */
export const RECOIL_POSTGRES_SCHEMA_STATEMENTS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS recoil_endpoints (
    slug TEXT PRIMARY KEY,
    endpoint_id TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    creator TEXT NOT NULL,
    origin_url TEXT NOT NULL,
    method TEXT NOT NULL,
    origin_auth_header TEXT NOT NULL,
    origin_secret TEXT NOT NULL,
    key_in_url BOOLEAN NOT NULL DEFAULT FALSE,
    sample_input TEXT,
    price_per_call_usdc TEXT NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    mode TEXT NOT NULL DEFAULT 'edge_proxy',
    preflight JSONB NOT NULL,
    input_schema JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_recoil_endpoints_creator_lower
    ON recoil_endpoints (LOWER(creator))`,
  `CREATE TABLE IF NOT EXISTS recoil_sessions (
    session_id TEXT PRIMARY KEY,
    endpoint_slug TEXT NOT NULL,
    endpoint_id TEXT NOT NULL,
    buyer TEXT NOT NULL,
    max_spend_usdc NUMERIC(78, 0) NOT NULL,
    spent_usdc NUMERIC(78, 0) NOT NULL DEFAULT 0,
    calls_count INTEGER NOT NULL DEFAULT 0,
    expires_at BIGINT NOT NULL,
    closed BOOLEAN NOT NULL DEFAULT FALSE,
    sub_key TEXT NOT NULL,
    on_chain_tx_hash TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_recoil_sessions_buyer_lower
    ON recoil_sessions (LOWER(buyer))`,
  `CREATE TABLE IF NOT EXISTS recoil_receipts (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    endpoint_slug TEXT NOT NULL,
    request_hash TEXT NOT NULL,
    status INTEGER NOT NULL,
    billable BOOLEAN NOT NULL,
    cost_usdc TEXT NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL,
    settlement_tx_hash TEXT,
    signature TEXT NOT NULL,
    source TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_recoil_receipts_session_lower
    ON recoil_receipts (LOWER(session_id))`,
  `CREATE INDEX IF NOT EXISTS idx_recoil_receipts_timestamp_desc
    ON recoil_receipts (timestamp DESC)`,
  `CREATE TABLE IF NOT EXISTS recoil_api_catalog (
    host_key TEXT PRIMARY KEY,
    protocol_type TEXT NOT NULL,
    suggested_method TEXT NOT NULL,
    key_in_url BOOLEAN NOT NULL DEFAULT FALSE,
    auth_header TEXT NOT NULL,
    sample_input TEXT,
    detected_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
    times_seen INTEGER NOT NULL DEFAULT 1,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS recoil_x402_nonces (
    nonce_key TEXT PRIMARY KEY,
    payer TEXT NOT NULL,
    endpoint_slug TEXT,
    tx_hash TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
];

/** Durable Postgres-backed implementation of IRecoilStore for serverless deployments. */
export class PostgresRecoilStore implements IRecoilStore {
  private schemaPromise: Promise<void> | null = null;

  constructor(private readonly db: SqlQueryable) {}

  async ensureSchema(): Promise<void> {
    if (!this.schemaPromise) {
      this.schemaPromise = (async () => {
        for (const stmt of RECOIL_POSTGRES_SCHEMA_STATEMENTS) {
          await this.db.query(stmt);
        }
      })().catch((err) => {
        this.schemaPromise = null;
        throw err;
      });
    }
    await this.schemaPromise;
  }

  async indexApiProfile(
    originUrl: string,
    profile: Omit<ApiCatalogEntry, "hostKey" | "timesSeen" | "updatedAt">
  ): Promise<ApiCatalogEntry | null> {
    const hostKey = extractHostKey(originUrl);
    if (!hostKey) return null;

    const res = await this.db.query(
      `INSERT INTO recoil_api_catalog (
         host_key,
         protocol_type,
         suggested_method,
         key_in_url,
         auth_header,
         sample_input,
         detected_fields,
         times_seen,
         updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, 1, NOW())
       ON CONFLICT (host_key) DO UPDATE SET
         protocol_type = EXCLUDED.protocol_type,
         suggested_method = EXCLUDED.suggested_method,
         key_in_url = EXCLUDED.key_in_url,
         auth_header = EXCLUDED.auth_header,
         sample_input = COALESCE(EXCLUDED.sample_input, recoil_api_catalog.sample_input),
         detected_fields = CASE
           WHEN jsonb_array_length(EXCLUDED.detected_fields) > 0
             THEN EXCLUDED.detected_fields
           ELSE recoil_api_catalog.detected_fields
         END,
         times_seen = recoil_api_catalog.times_seen + 1,
         updated_at = NOW()
       RETURNING *`,
      [
        hostKey,
        profile.protocolType,
        profile.suggestedMethod,
        profile.keyInUrl,
        profile.authHeader,
        profile.sampleInput ?? null,
        JSON.stringify(profile.detectedFields ?? []),
      ]
    );

    return res.rows[0] ? mapCatalogRow(res.rows[0]) : null;
  }

  async lookupApiProfile(
    originUrl: string
  ): Promise<ApiCatalogEntry | undefined> {
    const hostKey = extractHostKey(originUrl);
    if (!hostKey) return undefined;

    const res = await this.db.query(
      `SELECT * FROM recoil_api_catalog WHERE host_key = $1 LIMIT 1`,
      [hostKey]
    );
    return res.rows[0] ? mapCatalogRow(res.rows[0]) : undefined;
  }

  async upsertEndpoint(record: EndpointRecord): Promise<EndpointRecord> {
    const res = await this.db.query(
      `INSERT INTO recoil_endpoints (
         slug,
         endpoint_id,
         name,
         description,
         creator,
         origin_url,
         method,
         origin_auth_header,
         origin_secret,
         key_in_url,
         sample_input,
         price_per_call_usdc,
         active,
         is_demo,
         mode,
         preflight,
         input_schema,
         created_at
       )
       VALUES (
         $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15,
         $16::jsonb, $17::jsonb, $18::timestamptz
       )
       ON CONFLICT (slug) DO UPDATE SET
         endpoint_id = EXCLUDED.endpoint_id,
         name = EXCLUDED.name,
         description = EXCLUDED.description,
         creator = EXCLUDED.creator,
         origin_url = EXCLUDED.origin_url,
         method = EXCLUDED.method,
         origin_auth_header = EXCLUDED.origin_auth_header,
         origin_secret = EXCLUDED.origin_secret,
         key_in_url = EXCLUDED.key_in_url,
         sample_input = EXCLUDED.sample_input,
         price_per_call_usdc = EXCLUDED.price_per_call_usdc,
         active = EXCLUDED.active,
         is_demo = EXCLUDED.is_demo,
         mode = EXCLUDED.mode,
         preflight = EXCLUDED.preflight,
         input_schema = EXCLUDED.input_schema
       RETURNING *`,
      [
        record.slug,
        record.endpointId,
        record.name,
        record.description,
        record.creator,
        record.originUrl,
        record.method,
        record.originAuthHeader ?? "x-recoil-secret",
        record.originSecret,
        Boolean(record.keyInUrl),
        record.sampleInput ?? null,
        record.pricePerCallUsdc,
        record.active,
        Boolean(record.isDemo),
        record.mode,
        JSON.stringify(record.preflight),
        record.inputSchema ? JSON.stringify(record.inputSchema) : null,
        record.createdAt,
      ]
    );

    return res.rows[0] ? mapEndpointRow(res.rows[0]) : record;
  }

  async getEndpoint(slug: string): Promise<EndpointRecord | undefined> {
    const res = await this.db.query(
      `SELECT * FROM recoil_endpoints WHERE slug = $1 LIMIT 1`,
      [slug]
    );
    return res.rows[0] ? mapEndpointRow(res.rows[0]) : undefined;
  }

  async listEndpoints(filter?: {
    creator?: string;
    excludeDemo?: boolean;
    demoOnly?: boolean;
  }): Promise<EndpointRecord[]> {
    const clauses: string[] = [];
    const values: unknown[] = [];

    if (filter?.demoOnly) {
      clauses.push("is_demo = TRUE");
    }
    if (filter?.excludeDemo) {
      clauses.push("is_demo = FALSE");
    }
    if (filter?.creator) {
      values.push(filter.creator.toLowerCase());
      clauses.push(`LOWER(creator) = $${values.length}`);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const res = await this.db.query(
      `SELECT * FROM recoil_endpoints ${where} ORDER BY created_at DESC`,
      values
    );
    return res.rows.map(mapEndpointRow);
  }

  async upsertSession(mandate: SessionMandate): Promise<SessionMandate> {
    const normalizedId = mandate.sessionId.toLowerCase();
    const res = await this.db.query(
      `INSERT INTO recoil_sessions (
         session_id,
         endpoint_slug,
         endpoint_id,
         buyer,
         max_spend_usdc,
         spent_usdc,
         calls_count,
         expires_at,
         closed,
         sub_key,
         on_chain_tx_hash,
         created_at
       )
       VALUES (
         $1, $2, $3, $4, $5::numeric, $6::numeric, $7, $8, $9, $10, $11, $12::timestamptz
       )
       ON CONFLICT (session_id) DO UPDATE SET
         endpoint_slug = EXCLUDED.endpoint_slug,
         endpoint_id = EXCLUDED.endpoint_id,
         buyer = EXCLUDED.buyer,
         max_spend_usdc = EXCLUDED.max_spend_usdc,
         spent_usdc = EXCLUDED.spent_usdc,
         calls_count = EXCLUDED.calls_count,
         expires_at = EXCLUDED.expires_at,
         closed = EXCLUDED.closed,
         sub_key = EXCLUDED.sub_key,
         on_chain_tx_hash = EXCLUDED.on_chain_tx_hash
       RETURNING *`,
      [
        normalizedId,
        mandate.endpointSlug,
        mandate.endpointId,
        mandate.buyer,
        mandate.maxSpendUsdc,
        mandate.spentUsdc,
        mandate.callsCount,
        mandate.expiresAt,
        mandate.closed,
        mandate.subKey,
        mandate.onChainTxHash ?? null,
        mandate.createdAt,
      ]
    );

    return res.rows[0] ? mapSessionRow(res.rows[0]) : mandate;
  }

  async getSession(sessionId: string): Promise<SessionMandate | undefined> {
    const res = await this.db.query(
      `SELECT * FROM recoil_sessions WHERE session_id = $1 LIMIT 1`,
      [sessionId.toLowerCase()]
    );
    return res.rows[0] ? mapSessionRow(res.rows[0]) : undefined;
  }

  async listSessions(filter?: { buyer?: string }): Promise<SessionMandate[]> {
    if (filter?.buyer) {
      const res = await this.db.query(
        `SELECT * FROM recoil_sessions WHERE LOWER(buyer) = $1 ORDER BY created_at DESC`,
        [filter.buyer.toLowerCase()]
      );
      return res.rows.map(mapSessionRow);
    }
    const res = await this.db.query(
      `SELECT * FROM recoil_sessions ORDER BY created_at DESC`
    );
    return res.rows.map(mapSessionRow);
  }

  async addReceipt(receipt: CallReceipt): Promise<CallReceipt> {
    const res = await this.db.query(
      `INSERT INTO recoil_receipts (
         id,
         session_id,
         endpoint_slug,
         request_hash,
         status,
         billable,
         cost_usdc,
         timestamp,
         settlement_tx_hash,
         signature,
         source
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::timestamptz, $9, $10, $11)
       ON CONFLICT (id) DO NOTHING
       RETURNING *`,
      [
        receipt.id,
        receipt.sessionId.toLowerCase(),
        receipt.endpointSlug,
        receipt.requestHash,
        receipt.status,
        receipt.billable,
        receipt.costUsdc,
        receipt.timestamp,
        receipt.settlementTxHash ?? null,
        receipt.signature,
        receipt.source,
      ]
    );
    return res.rows[0] ? mapReceiptRow(res.rows[0]) : receipt;
  }

  async listReceipts(
    filter?: string | { sessionId?: string; buyer?: string }
  ): Promise<CallReceipt[]> {
    if (!filter) {
      const res = await this.db.query(
        `SELECT * FROM recoil_receipts ORDER BY timestamp DESC LIMIT 500`
      );
      return res.rows.map(mapReceiptRow);
    }

    if (typeof filter === "string") {
      const res = await this.db.query(
        `SELECT * FROM recoil_receipts WHERE LOWER(session_id) = $1 ORDER BY timestamp DESC LIMIT 500`,
        [filter.toLowerCase()]
      );
      return res.rows.map(mapReceiptRow);
    }

    const clauses: string[] = [];
    const values: unknown[] = [];

    if (filter.sessionId) {
      values.push(filter.sessionId.toLowerCase());
      clauses.push(`LOWER(session_id) = $${values.length}`);
    }

    if (filter.buyer) {
      values.push(filter.buyer.toLowerCase());
      clauses.push(
        `LOWER(session_id) IN (SELECT LOWER(session_id) FROM recoil_sessions WHERE LOWER(buyer) = $${values.length})`
      );
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const res = await this.db.query(
      `SELECT * FROM recoil_receipts ${where} ORDER BY timestamp DESC LIMIT 500`,
      values
    );
    return res.rows.map(mapReceiptRow);
  }

  async chargeSession(
    sessionId: string,
    amountUsdc: bigint
  ): Promise<{ ok: boolean; remainingUsdc: bigint }> {
    const normalizedId = sessionId.toLowerCase();
    const res = await this.db.query<{ remaining_usdc: string }>(
      `UPDATE recoil_sessions
       SET spent_usdc = spent_usdc + $2::numeric,
           calls_count = calls_count + 1
       WHERE session_id = $1
         AND closed = FALSE
         AND (max_spend_usdc - spent_usdc) >= $2::numeric
       RETURNING (max_spend_usdc - spent_usdc)::text AS remaining_usdc`,
      [normalizedId, amountUsdc.toString()]
    );

    if (res.rows[0]) {
      return {
        ok: true,
        remainingUsdc: BigInt(res.rows[0].remaining_usdc),
      };
    }

    const existing = await this.getSession(normalizedId);
    if (!existing || existing.closed) {
      return { ok: false, remainingUsdc: 0n };
    }
    const remaining = BigInt(existing.maxSpendUsdc) - BigInt(existing.spentUsdc);
    return { ok: false, remainingUsdc: remaining };
  }

  async closeSession(sessionId: string): Promise<{
    session?: SessionMandate;
    unspentUsdc: bigint;
  }> {
    const normalizedId = sessionId.toLowerCase();
    const res = await this.db.query(
      `UPDATE recoil_sessions
       SET closed = TRUE
       WHERE session_id = $1
       RETURNING *`,
      [normalizedId]
    );
    if (!res.rows[0]) {
      return { unspentUsdc: 0n };
    }
    const session = mapSessionRow(res.rows[0]);
    const unspentUsdc = BigInt(session.maxSpendUsdc) - BigInt(session.spentUsdc);
    return { session, unspentUsdc };
  }

  async hasX402Nonce(nonceKey: string): Promise<boolean> {
    const res = await this.db.query(
      `SELECT 1 FROM recoil_x402_nonces WHERE nonce_key = $1 LIMIT 1`,
      [nonceKey]
    );
    return res.rows.length > 0;
  }

  async claimX402Nonce(
    nonceKey: string,
    meta?: { payer?: string; endpointSlug?: string; txHash?: string }
  ): Promise<boolean> {
    const res = await this.db.query(
      `INSERT INTO recoil_x402_nonces (nonce_key, payer, endpoint_slug, tx_hash)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (nonce_key) DO NOTHING
       RETURNING nonce_key`,
      [
        nonceKey,
        meta?.payer ?? "",
        meta?.endpointSlug ?? null,
        meta?.txHash ?? null,
      ]
    );
    return res.rows.length > 0;
  }
}
