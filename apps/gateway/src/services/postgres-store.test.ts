import { describe, expect, it } from "vitest";
import { privateKeyToAccount } from "viem/accounts";
import {
  ARC_TESTNET_CAIP2,
  ARC_TESTNET_CHAIN_ID,
  ARC_TESTNET_USDC_ADDRESS,
  encodeX402Header,
  getUsdcTransferAuthTypedData,
  type CallReceipt,
  type EndpointRecord,
  type SessionMandate,
  type X402PaymentPayload,
} from "@recoil/shared";
import {
  PostgresRecoilStore,
  RECOIL_POSTGRES_SCHEMA_STATEMENTS,
  type SqlQueryable,
} from "./postgres-store.js";
import { deriveEndpointId } from "./store.js";
import { X402Verifier } from "./x402-verifier.js";

type Row = Record<string, unknown>;

function createMockDb(executedSql?: string[]): SqlQueryable {
  const endpoints = new Map<string, Row>();
  const sessions = new Map<string, Row>();
  const receipts: Row[] = [];
  const catalog = new Map<string, Row>();
  const nonces = new Map<string, Row>();

  return {
    async query<T extends Row = Row>(
      rawSql: string,
      values: unknown[] = []
    ): Promise<{ rows: T[]; rowCount: number }> {
      const sql = rawSql.replace(/\s+/g, " ").trim();
      executedSql?.push(sql);

      if (
        sql.startsWith("CREATE TABLE IF NOT EXISTS") ||
        sql.startsWith("CREATE INDEX IF NOT EXISTS")
      ) {
        return { rows: [], rowCount: 0 };
      }

      if (sql.startsWith("INSERT INTO recoil_endpoints")) {
        const row: Row = {
          slug: values[0],
          endpoint_id: values[1],
          name: values[2],
          description: values[3],
          creator: values[4],
          origin_url: values[5],
          method: values[6],
          origin_auth_header: values[7],
          origin_secret: values[8],
          key_in_url: values[9],
          sample_input: values[10],
          price_per_call_usdc: values[11],
          active: values[12],
          is_demo: values[13],
          mode: values[14],
          preflight: JSON.parse(String(values[15])),
          input_schema: values[16] ? JSON.parse(String(values[16])) : null,
          created_at: new Date(String(values[17])),
        };
        endpoints.set(String(row.slug), row);
        return { rows: [row as T], rowCount: 1 };
      }

      if (sql.startsWith("SELECT * FROM recoil_endpoints WHERE slug = $1")) {
        const found = endpoints.get(String(values[0]));
        return { rows: found ? [found as T] : [], rowCount: found ? 1 : 0 };
      }

      if (sql.startsWith("SELECT * FROM recoil_endpoints")) {
        let list = Array.from(endpoints.values());
        if (sql.includes("is_demo = TRUE")) {
          list = list.filter((r) => r.is_demo === true);
        }
        if (sql.includes("is_demo = FALSE")) {
          list = list.filter((r) => r.is_demo === false);
        }
        if (sql.includes("LOWER(creator) = $1")) {
          const target = String(values[0]).toLowerCase();
          list = list.filter((r) => String(r.creator).toLowerCase() === target);
        }
        return { rows: list as T[], rowCount: list.length };
      }

      if (sql.startsWith("INSERT INTO recoil_sessions")) {
        const row: Row = {
          session_id: String(values[0]).toLowerCase(),
          endpoint_slug: values[1],
          endpoint_id: values[2],
          buyer: values[3],
          max_spend_usdc: String(values[4]),
          spent_usdc: String(values[5]),
          calls_count: Number(values[6]),
          expires_at: String(values[7]),
          closed: Boolean(values[8]),
          sub_key: values[9],
          on_chain_tx_hash: values[10],
          created_at: new Date(String(values[11])),
        };
        sessions.set(String(row.session_id), row);
        return { rows: [row as T], rowCount: 1 };
      }

      if (sql.startsWith("SELECT * FROM recoil_sessions WHERE session_id = $1")) {
        const found = sessions.get(String(values[0]).toLowerCase());
        return { rows: found ? [found as T] : [], rowCount: found ? 1 : 0 };
      }

      if (sql.startsWith("UPDATE recoil_sessions SET spent_usdc")) {
        const sid = String(values[0]).toLowerCase();
        const amount = BigInt(String(values[1]));
        const found = sessions.get(sid);
        if (!found || found.closed === true) {
          return { rows: [], rowCount: 0 };
        }
        const max = BigInt(String(found.max_spend_usdc));
        const spent = BigInt(String(found.spent_usdc));
        if (max - spent < amount) {
          return { rows: [], rowCount: 0 };
        }
        const nextSpent = spent + amount;
        found.spent_usdc = nextSpent.toString();
        found.calls_count = Number(found.calls_count) + 1;
        return {
          rows: [{ remaining_usdc: (max - nextSpent).toString() } as unknown as T],
          rowCount: 1,
        };
      }

      if (sql.startsWith("UPDATE recoil_sessions SET closed = TRUE")) {
        const sid = String(values[0]).toLowerCase();
        const found = sessions.get(sid);
        if (!found) return { rows: [], rowCount: 0 };
        found.closed = true;
        return { rows: [found as T], rowCount: 1 };
      }

      if (sql.startsWith("INSERT INTO recoil_receipts")) {
        const row: Row = {
          id: values[0],
          session_id: String(values[1]).toLowerCase(),
          endpoint_slug: values[2],
          request_hash: values[3],
          status: values[4],
          billable: values[5],
          cost_usdc: values[6],
          timestamp: new Date(String(values[7])),
          settlement_tx_hash: values[8],
          signature: values[9],
          source: values[10],
        };
        if (!receipts.some((r) => r.id === row.id)) {
          receipts.unshift(row);
        }
        return { rows: [row as T], rowCount: 1 };
      }

      if (sql.startsWith("SELECT * FROM recoil_receipts")) {
        let list = [...receipts];
        let argIdx = 0;
        if (sql.includes("LOWER(session_id) = $")) {
          const sid = String(values[argIdx++]).toLowerCase();
          list = list.filter((r) => String(r.session_id).toLowerCase() === sid);
        }
        if (sql.includes("WHERE LOWER(buyer) = $")) {
          const buyer = String(values[argIdx++]).toLowerCase();
          const buyerSids = new Set(
            Array.from(sessions.values())
              .filter((s) => String(s.buyer).toLowerCase() === buyer)
              .map((s) => String(s.session_id).toLowerCase())
          );
          list = list.filter((r) =>
            buyerSids.has(String(r.session_id).toLowerCase())
          );
        }
        return { rows: list as T[], rowCount: list.length };
      }

      if (sql.startsWith("INSERT INTO recoil_api_catalog")) {
        const key = String(values[0]);
        const prev = catalog.get(key);
        const row: Row = {
          host_key: key,
          protocol_type: values[1],
          suggested_method: values[2],
          key_in_url: values[3],
          auth_header: values[4],
          sample_input: values[5] ?? prev?.sample_input ?? null,
          detected_fields: JSON.parse(String(values[6])),
          times_seen: prev ? Number(prev.times_seen) + 1 : 1,
          updated_at: new Date(),
        };
        catalog.set(key, row);
        return { rows: [row as T], rowCount: 1 };
      }

      if (sql.startsWith("SELECT 1 FROM recoil_x402_nonces")) {
        const exists = nonces.has(String(values[0]));
        return {
          rows: exists ? ([{ "?column?": 1 }] as unknown as T[]) : [],
          rowCount: exists ? 1 : 0,
        };
      }

      if (sql.startsWith("INSERT INTO recoil_x402_nonces")) {
        const key = String(values[0]);
        if (nonces.has(key)) {
          return { rows: [], rowCount: 0 };
        }
        const row: Row = {
          nonce_key: key,
          payer: values[1],
          endpoint_slug: values[2],
          tx_hash: values[3],
        };
        nonces.set(key, row);
        return { rows: [{ nonce_key: key } as unknown as T], rowCount: 1 };
      }

      throw new Error(`Unhandled mock SQL query: ${sql}`);
    },
  };
}

function makeEndpoint(slug: string, overrides: Partial<EndpointRecord> = {}): EndpointRecord {
  return {
    slug,
    endpointId: deriveEndpointId(slug),
    name: `Endpoint ${slug}`,
    description: "Test endpoint",
    creator: "0x1111111111111111111111111111111111111111",
    originUrl: "https://api.example.com/v1/data",
    method: "GET",
    originAuthHeader: "x-recoil-secret",
    originSecret: "secret-123",
    pricePerCallUsdc: "10000",
    active: true,
    isDemo: false,
    mode: "edge_proxy",
    preflight: {
      status: "passed",
      httpStatus: 401,
      checkedUrl: "https://api.example.com/v1/data",
      method: "GET",
      reason: "Verified locked API",
      checkedAt: new Date().toISOString(),
    },
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("PostgresRecoilStore", () => {
  it("runs schema DDL statements once and memoizes ensureSchema", async () => {
    const executed: string[] = [];
    const store = new PostgresRecoilStore(createMockDb(executed));

    await store.ensureSchema();
    await store.ensureSchema();

    expect(executed).toHaveLength(RECOIL_POSTGRES_SCHEMA_STATEMENTS.length);
    expect(executed.filter((q) => q.startsWith("CREATE TABLE IF NOT EXISTS"))).toHaveLength(5);
    expect(executed.filter((q) => q.startsWith("CREATE INDEX IF NOT EXISTS"))).toHaveLength(4);
  });

  it("persists and filters endpoints across creator and demo flags", async () => {
    const store = new PostgresRecoilStore(createMockDb());

    await store.upsertEndpoint(
      makeEndpoint("demo-fx", {
        isDemo: true,
        creator: "0xAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
      })
    );
    await store.upsertEndpoint(
      makeEndpoint("user-api", {
        isDemo: false,
        creator: "0xBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB",
      })
    );

    const demoOnly = await store.listEndpoints({ demoOnly: true });
    expect(demoOnly.map((e) => e.slug)).toEqual(["demo-fx"]);

    const byCreator = await store.listEndpoints({
      creator: "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
    });
    expect(byCreator.map((e) => e.slug)).toEqual(["user-api"]);

    const loaded = await store.getEndpoint("demo-fx");
    expect(loaded?.originSecret).toBe("secret-123");
  });

  it("enforces atomic session spend caps and refund closure", async () => {
    const store = new PostgresRecoilStore(createMockDb());

    const session: SessionMandate = {
      sessionId: "0xAbCd1234",
      endpointSlug: "user-api",
      endpointId: deriveEndpointId("user-api"),
      buyer: "0x3333333333333333333333333333333333333333",
      maxSpendUsdc: "25000",
      spentUsdc: "0",
      callsCount: 0,
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
      closed: false,
      subKey: "jwt-token",
      createdAt: new Date().toISOString(),
    };
    await store.upsertSession(session);

    const c1 = await store.chargeSession("0xabcd1234", 10_000n);
    expect(c1).toEqual({ ok: true, remainingUsdc: 15_000n });

    const c2 = await store.chargeSession("0xabcd1234", 20_000n);
    expect(c2).toEqual({ ok: false, remainingUsdc: 15_000n });

    const closed = await store.closeSession("0xabcd1234");
    expect(closed.unspentUsdc).toBe(15_000n);
    expect(closed.session?.closed).toBe(true);

    const afterClose = await store.chargeSession("0xabcd1234", 5_000n);
    expect(afterClose).toEqual({ ok: false, remainingUsdc: 0n });
  });

  it("filters receipts by sessionId and buyer", async () => {
    const store = new PostgresRecoilStore(createMockDb());

    await store.upsertSession({
      sessionId: "0xsess1",
      endpointSlug: "ep-1",
      endpointId: deriveEndpointId("ep-1"),
      buyer: "0x4444444444444444444444444444444444444444",
      maxSpendUsdc: "50000",
      spentUsdc: "10000",
      callsCount: 1,
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
      closed: false,
      subKey: "jwt",
      createdAt: new Date().toISOString(),
    });

    const r1: CallReceipt = {
      id: "rcpt-1",
      sessionId: "0xsess1",
      endpointSlug: "ep-1",
      requestHash: "0x1111",
      status: 200,
      billable: true,
      costUsdc: "10000",
      timestamp: new Date().toISOString(),
      signature: "sig-1",
      source: "http_proxy",
    };
    await store.addReceipt(r1);

    const byBuyer = await store.listReceipts({
      buyer: "0x4444444444444444444444444444444444444444",
    });
    expect(byBuyer.map((r) => r.id)).toEqual(["rcpt-1"]);

    const otherBuyer = await store.listReceipts({
      buyer: "0x5555555555555555555555555555555555555555",
    });
    expect(otherBuyer).toEqual([]);
  });

  it("claims x402 nonces once across X402Verifier verification and rejects replays", async () => {
    const store = new PostgresRecoilStore(createMockDb());
    const verifier = new X402Verifier({ store });
    const account = privateKeyToAccount(
      "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"
    );
    const endpoint = makeEndpoint("fx-test", {
      creator: account.address,
    });

    const now = Math.floor(Date.now() / 1000);
    const authorization = {
      from: account.address,
      to: endpoint.creator,
      value: "10000",
      validAfter: String(now - 60),
      validBefore: String(now + 300),
      nonce:
        "0x1111111111111111111111111111111111111111111111111111111111111111" as `0x${string}`,
    };

    const typedData = getUsdcTransferAuthTypedData(authorization, {
      asset: ARC_TESTNET_USDC_ADDRESS,
      chainId: ARC_TESTNET_CHAIN_ID,
      tokenName: "USDC",
      tokenVersion: "2",
    });
    const signature = await account.signTypedData(typedData);

    const payload: X402PaymentPayload = {
      x402Version: 2,
      accepted: {
        scheme: "exact",
        network: ARC_TESTNET_CAIP2,
        asset: ARC_TESTNET_USDC_ADDRESS,
        amount: endpoint.pricePerCallUsdc,
        payTo: endpoint.creator,
        maxTimeoutSeconds: 60,
        extra: { name: "USDC", version: "2", endpointSlug: endpoint.slug },
      },
      payload: { authorization, signature },
    };
    const headerValue = encodeX402Header(payload);

    const v1 = await verifier.verifyExactPayment({
      headerValue,
      endpoint,
      nowUnixSeconds: now,
    });
    expect(v1.valid).toBe(true);
    if (!v1.valid) return;

    const s1 = await verifier.settleExactPayment({
      nonceKey: v1.nonceKey,
      payload: v1.payload,
    });
    expect(s1.settled).toBe(true);

    // Replay check via a fresh X402Verifier instance sharing the same Postgres store
    const verifier2 = new X402Verifier({ store });
    const v2 = await verifier2.verifyExactPayment({
      headerValue,
      endpoint,
      nowUnixSeconds: now,
    });
    expect(v2.valid).toBe(false);
    if (!v2.valid) {
      expect(v2.reason).toContain("replay rejected");
    }
  });
});
