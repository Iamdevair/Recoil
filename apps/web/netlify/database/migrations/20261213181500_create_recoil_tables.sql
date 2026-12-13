-- Recoil persistent database schema for Netlify Database (Postgres)

CREATE TABLE IF NOT EXISTS recoil_endpoints (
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
);

CREATE INDEX IF NOT EXISTS idx_recoil_endpoints_creator_lower
  ON recoil_endpoints (LOWER(creator));

CREATE TABLE IF NOT EXISTS recoil_sessions (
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
);

CREATE INDEX IF NOT EXISTS idx_recoil_sessions_buyer_lower
  ON recoil_sessions (LOWER(buyer));

CREATE TABLE IF NOT EXISTS recoil_receipts (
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
);

CREATE INDEX IF NOT EXISTS idx_recoil_receipts_session_lower
  ON recoil_receipts (LOWER(session_id));

CREATE INDEX IF NOT EXISTS idx_recoil_receipts_timestamp_desc
  ON recoil_receipts (timestamp DESC);

CREATE TABLE IF NOT EXISTS recoil_api_catalog (
  host_key TEXT PRIMARY KEY,
  protocol_type TEXT NOT NULL,
  suggested_method TEXT NOT NULL,
  key_in_url BOOLEAN NOT NULL DEFAULT FALSE,
  auth_header TEXT NOT NULL,
  sample_input TEXT,
  detected_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  times_seen INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recoil_x402_nonces (
  nonce_key TEXT PRIMARY KEY,
  payer TEXT NOT NULL,
  endpoint_slug TEXT,
  tx_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
