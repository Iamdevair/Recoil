import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { keccak256, toBytes } from "viem";
import type {
  CallReceipt,
  EndpointRecord,
  SessionMandate,
} from "@recoil/shared";

export interface ApiCatalogEntry {
  hostKey: string;
  protocolType: "blockchain_rpc" | "rest_get" | "rest_post" | "custom";
  suggestedMethod: "GET" | "POST";
  keyInUrl: boolean;
  authHeader: string;
  sampleInput?: string;
  detectedFields: string[];
  timesSeen: number;
  updatedAt: string;
}

export type MaybePromise<T> = T | Promise<T>;

export interface IRecoilStore {
  indexApiProfile(
    originUrl: string,
    profile: Omit<ApiCatalogEntry, "hostKey" | "timesSeen" | "updatedAt">
  ): MaybePromise<ApiCatalogEntry | null>;
  lookupApiProfile(originUrl: string): MaybePromise<ApiCatalogEntry | undefined>;
  upsertEndpoint(record: EndpointRecord): MaybePromise<EndpointRecord>;
  getEndpoint(slug: string): MaybePromise<EndpointRecord | undefined>;
  listEndpoints(filter?: {
    creator?: string;
    excludeDemo?: boolean;
    demoOnly?: boolean;
  }): MaybePromise<EndpointRecord[]>;
  upsertSession(mandate: SessionMandate): MaybePromise<SessionMandate>;
  getSession(sessionId: string): MaybePromise<SessionMandate | undefined>;
  listSessions(filter?: { buyer?: string }): MaybePromise<SessionMandate[]>;
  addReceipt(receipt: CallReceipt): MaybePromise<CallReceipt>;
  listReceipts(
    filter?: string | { sessionId?: string; buyer?: string }
  ): MaybePromise<CallReceipt[]>;
  chargeSession(
    sessionId: string,
    amountUsdc: bigint
  ): MaybePromise<{ ok: boolean; remainingUsdc: bigint }>;
  closeSession(
    sessionId: string
  ): MaybePromise<{ session?: SessionMandate; unspentUsdc: bigint }>;
  hasX402Nonce(nonceKey: string): MaybePromise<boolean>;
  claimX402Nonce(
    nonceKey: string,
    meta?: { payer?: string; endpointSlug?: string; txHash?: string }
  ): MaybePromise<boolean>;
}

interface PersistedState {
  endpoints: EndpointRecord[];
  sessions: SessionMandate[];
  receipts: CallReceipt[];
  apiCatalog?: ApiCatalogEntry[];
  x402Nonces?: string[];
}

export function extractHostKey(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    return u.host.toLowerCase();
  } catch {
    return null;
  }
}

export class RecoilStore implements IRecoilStore {
  private endpoints = new Map<string, EndpointRecord>();
  private sessions = new Map<string, SessionMandate>();
  private receipts: CallReceipt[] = [];
  private apiCatalog = new Map<string, ApiCatalogEntry>();
  private x402Nonces = new Set<string>();
  private readonly persistPath?: string;

  constructor(opts?: { persistPath?: string }) {
    this.persistPath = opts?.persistPath;
    if (this.persistPath) {
      this.load();
    }
  }

  private load() {
    if (!this.persistPath || !existsSync(this.persistPath)) return;
    try {
      const raw = readFileSync(this.persistPath, "utf8");
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      for (const ep of parsed.endpoints ?? []) {
        this.endpoints.set(ep.slug, ep);
      }
      for (const s of parsed.sessions ?? []) {
        this.sessions.set(s.sessionId.toLowerCase(), s);
      }
      this.receipts = parsed.receipts ?? [];
      for (const item of parsed.apiCatalog ?? []) {
        this.apiCatalog.set(item.hostKey.toLowerCase(), item);
      }
      for (const nonce of parsed.x402Nonces ?? []) {
        this.x402Nonces.add(nonce);
      }
    } catch {
      // Corrupt or empty snapshot; start clean
    }
  }

  private save() {
    if (!this.persistPath) return;
    try {
      mkdirSync(dirname(this.persistPath), { recursive: true });
      const payload: PersistedState = {
        endpoints: Array.from(this.endpoints.values()),
        sessions: Array.from(this.sessions.values()),
        receipts: this.receipts,
        apiCatalog: Array.from(this.apiCatalog.values()),
        x402Nonces: Array.from(this.x402Nonces.values()),
      };
      writeFileSync(this.persistPath, JSON.stringify(payload, null, 2), "utf8");
    } catch {
      // Best-effort persistence
    }
  }

  indexApiProfile(
    originUrl: string,
    profile: Omit<ApiCatalogEntry, "hostKey" | "timesSeen" | "updatedAt">
  ): ApiCatalogEntry | null {
    const hostKey = extractHostKey(originUrl);
    if (!hostKey) return null;
    const prev = this.apiCatalog.get(hostKey);
    const entry: ApiCatalogEntry = {
      hostKey,
      protocolType: profile.protocolType,
      suggestedMethod: profile.suggestedMethod,
      keyInUrl: profile.keyInUrl,
      authHeader: profile.authHeader,
      sampleInput: profile.sampleInput ?? prev?.sampleInput,
      detectedFields:
        profile.detectedFields.length > 0
          ? profile.detectedFields
          : (prev?.detectedFields ?? []),
      timesSeen: (prev?.timesSeen ?? 0) + 1,
      updatedAt: new Date().toISOString(),
    };
    this.apiCatalog.set(hostKey, entry);
    this.save();
    return entry;
  }

  lookupApiProfile(originUrl: string): ApiCatalogEntry | undefined {
    const hostKey = extractHostKey(originUrl);
    if (!hostKey) return undefined;
    return this.apiCatalog.get(hostKey);
  }

  upsertEndpoint(record: EndpointRecord): EndpointRecord {
    this.endpoints.set(record.slug, record);
    this.save();
    return record;
  }

  getEndpoint(slug: string): EndpointRecord | undefined {
    return this.endpoints.get(slug);
  }

  listEndpoints(filter?: {
    creator?: string;
    excludeDemo?: boolean;
    demoOnly?: boolean;
  }): EndpointRecord[] {
    let list = Array.from(this.endpoints.values());
    if (filter?.demoOnly) {
      list = list.filter((e) => Boolean(e.isDemo));
    }
    if (filter?.creator) {
      const target = filter.creator.toLowerCase();
      list = list.filter((e) => e.creator.toLowerCase() === target);
    }
    if (filter?.excludeDemo) {
      list = list.filter((e) => !e.isDemo);
    }
    return list;
  }

  upsertSession(mandate: SessionMandate): SessionMandate {
    this.sessions.set(mandate.sessionId.toLowerCase(), mandate);
    this.save();
    return mandate;
  }

  getSession(sessionId: string): SessionMandate | undefined {
    return this.sessions.get(sessionId.toLowerCase());
  }

  listSessions(filter?: { buyer?: string }): SessionMandate[] {
    let list = Array.from(this.sessions.values());
    if (filter?.buyer) {
      const target = filter.buyer.toLowerCase();
      list = list.filter((s) => s.buyer.toLowerCase() === target);
    }
    return list;
  }

  addReceipt(receipt: CallReceipt): CallReceipt {
    this.receipts.unshift(receipt);
    if (this.receipts.length > 500) {
      this.receipts.pop();
    }
    this.save();
    return receipt;
  }

  listReceipts(filter?: string | { sessionId?: string; buyer?: string }): CallReceipt[] {
    if (!filter) return [...this.receipts];
    if (typeof filter === "string") {
      const target = filter.toLowerCase();
      return this.receipts.filter((r) => r.sessionId.toLowerCase() === target);
    }
    let list = [...this.receipts];
    if (filter.sessionId) {
      const sid = filter.sessionId.toLowerCase();
      list = list.filter((r) => r.sessionId.toLowerCase() === sid);
    }
    if (filter.buyer) {
      const buyer = filter.buyer.toLowerCase();
      const buyerSessionIds = new Set(
        this.listSessions({ buyer }).map((s) => s.sessionId.toLowerCase())
      );
      list = list.filter((r) => buyerSessionIds.has(r.sessionId.toLowerCase()));
    }
    return list;
  }

  chargeSession(
    sessionId: string,
    amountUsdc: bigint
  ): { ok: boolean; remainingUsdc: bigint } {
    const s = this.getSession(sessionId);
    if (!s || s.closed) {
      return { ok: false, remainingUsdc: 0n };
    }
    const max = BigInt(s.maxSpendUsdc);
    const spent = BigInt(s.spentUsdc);
    const remaining = max - spent;
    if (amountUsdc > remaining) {
      return { ok: false, remainingUsdc: remaining };
    }
    const newSpent = spent + amountUsdc;
    s.spentUsdc = newSpent.toString();
    s.callsCount += 1;
    this.save();
    return { ok: true, remainingUsdc: max - newSpent };
  }

  closeSession(sessionId: string): {
    session?: SessionMandate;
    unspentUsdc: bigint;
  } {
    const s = this.getSession(sessionId);
    if (!s) return { unspentUsdc: 0n };
    const unspent = BigInt(s.maxSpendUsdc) - BigInt(s.spentUsdc);
    s.closed = true;
    this.save();
    return { session: s, unspentUsdc: unspent };
  }

  hasX402Nonce(nonceKey: string): boolean {
    return this.x402Nonces.has(nonceKey);
  }

  claimX402Nonce(nonceKey: string): boolean {
    if (this.x402Nonces.has(nonceKey)) {
      return false;
    }
    this.x402Nonces.add(nonceKey);
    this.save();
    return true;
  }
}

export function deriveEndpointId(slug: string): `0x${string}` {
  return keccak256(toBytes(`recoil:endpoint:${slug}`));
}
