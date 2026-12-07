-- Forge3D Studio v4.0 — Production PostgreSQL Schema
-- Compatible with PostgreSQL 16, Supabase, Neon, and Railway Postgres.

CREATE TABLE IF NOT EXISTS users (
  id             TEXT PRIMARY KEY,
  username       TEXT NOT NULL,
  email          TEXT NOT NULL UNIQUE,
  password_hash  TEXT,
  google_id      TEXT UNIQUE,
  avatar_url     TEXT,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id TEXT UNIQUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;

CREATE TABLE IF NOT EXISTS workspaces (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  invite_code TEXT NOT NULL UNIQUE,
  owner_id    TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS workspace_members (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role         TEXT NOT NULL DEFAULT 'member',
  joined_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (workspace_id, user_id)
);

CREATE TABLE IF NOT EXISTS assets (
  id                TEXT PRIMARY KEY,
  workspace_id      TEXT NOT NULL DEFAULT 'ws_default' REFERENCES workspaces(id) ON DELETE CASCADE,
  created_by        TEXT,
  name              TEXT NOT NULL,
  engine            TEXT NOT NULL,
  quality           TEXT NOT NULL,
  polycount         INTEGER NOT NULL DEFAULT 0,
  topology          TEXT DEFAULT 'quad',
  view_count        INTEGER NOT NULL DEFAULT 1,
  storage_key       TEXT NOT NULL,
  model_url         TEXT NOT NULL,
  preview_image_url TEXT,
  byte_size         BIGINT NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS share_links (
  share_id   TEXT PRIMARY KEY,
  asset_id   TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  created_by TEXT,
  views      INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Phase 4 SaaS Credits & Billing Tables
CREATE TABLE IF NOT EXISTS credit_wallets (
  owner_key  TEXT PRIMARY KEY,
  balance    INTEGER NOT NULL DEFAULT 100,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS credit_orders (
  id                TEXT PRIMARY KEY,
  owner_key         TEXT NOT NULL REFERENCES credit_wallets(owner_key) ON DELETE CASCADE,
  package_id        TEXT NOT NULL,
  price_thb         INTEGER NOT NULL,
  credits           INTEGER NOT NULL,
  method            TEXT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'pending',
  promptpay_payload TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  paid_at           TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS credit_ledger (
  id         TEXT PRIMARY KEY,
  owner_key  TEXT NOT NULL REFERENCES credit_wallets(owner_key) ON DELETE CASCADE,
  delta      INTEGER NOT NULL,
  reason     TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assets_workspace ON assets(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_share_links_asset ON share_links(asset_id);
CREATE INDEX IF NOT EXISTS idx_credit_ledger_owner ON credit_ledger(owner_key, created_at DESC);
