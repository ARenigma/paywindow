CREATE TABLE IF NOT EXISTS campaigns (
  id UUID PRIMARY KEY,
  url TEXT NOT NULL,
  title TEXT NOT NULL,
  brand_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS campaign_snapshots (
  id BIGSERIAL PRIMARY KEY,
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status_code TEXT NOT NULL,
  status_label TEXT NOT NULL,
  accepting_clips BOOLEAN NOT NULL DEFAULT FALSE,
  geo_priced BOOLEAN NOT NULL DEFAULT FALSE,
  primary_rate_cents_per_1k INTEGER NOT NULL DEFAULT 0,
  budget_total_cents BIGINT NOT NULL DEFAULT 0,
  budget_spent_cents BIGINT NOT NULL DEFAULT 0,
  budget_remaining_cents BIGINT NOT NULL DEFAULT 0,
  percent_used NUMERIC(6, 2) NOT NULL DEFAULT 0,
  creator_count INTEGER NOT NULL DEFAULT 0,
  launch_date TIMESTAMPTZ,
  payouts JSONB NOT NULL DEFAULT '[]'::jsonb,
  geo_rates JSONB
);

CREATE INDEX IF NOT EXISTS idx_campaign_snapshots_campaign_captured
  ON campaign_snapshots (campaign_id, captured_at DESC);

CREATE TABLE IF NOT EXISTS events (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  event_type TEXT NOT NULL,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  utm_content TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_events_type_created ON events (event_type, created_at DESC);

CREATE TABLE IF NOT EXISTS waitlist (
  id BIGSERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  campaign_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);