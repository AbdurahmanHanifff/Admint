-- AdMint initial PostgreSQL domain schema (design artifact only).
-- Not wired into the demo app. Apply only after review in a disposable database.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE app_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_subject text NOT NULL UNIQUE,
  email_hash text UNIQUE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','closed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE advertiser_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES app_users(id),
  legal_name text NOT NULL,
  verification_status text NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending','verified','rejected','suspended')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  advertiser_id uuid NOT NULL REFERENCES advertiser_accounts(id),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','review','approved','paused','completed','rejected')),
  currency text NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD')),
  budget_minor bigint NOT NULL CHECK (budget_minor > 0),
  spent_minor bigint NOT NULL DEFAULT 0 CHECK (spent_minor >= 0 AND spent_minor <= budget_minor),
  start_at timestamptz,
  end_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_at IS NULL OR start_at IS NULL OR end_at > start_at)
);

CREATE TABLE wallet_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users(id),
  address text NOT NULL CHECK (address ~ '^0x[0-9a-fA-F]{40}$'),
  chain_id bigint NOT NULL CHECK (chain_id > 0),
  nonce_hash text NOT NULL UNIQUE,
  domain text NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  CHECK (expires_at > issued_at)
);
CREATE INDEX wallet_challenges_user_idx ON wallet_challenges(user_id, issued_at DESC);

CREATE TABLE verified_wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users(id),
  address text NOT NULL CHECK (address ~ '^0x[0-9a-fA-F]{40}$'),
  chain_id bigint NOT NULL CHECK (chain_id > 0),
  verified_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  UNIQUE(user_id,address,chain_id)
);

CREATE TABLE reward_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users(id),
  campaign_id uuid REFERENCES campaigns(id),
  event_type text NOT NULL CHECK (event_type IN ('earned','adjustment','reversal','redeemed')),
  amount_minor bigint NOT NULL CHECK (amount_minor <> 0),
  asset_code text NOT NULL DEFAULT 'POINT' CHECK (asset_code IN ('POINT','USDT')),
  idempotency_key text NOT NULL UNIQUE,
  reference_id text,
  created_by text NOT NULL CHECK (created_by IN ('system','admin','payout_service')),
  created_at timestamptz NOT NULL DEFAULT now(),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX reward_ledger_user_time_idx ON reward_ledger(user_id, created_at DESC);
CREATE INDEX reward_ledger_campaign_idx ON reward_ledger(campaign_id, created_at DESC);

-- Prevent mutation of financial history; corrections must be compensating entries.
CREATE FUNCTION admint_reject_ledger_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'reward_ledger is append-only; insert a compensating entry';
END;
$$;
CREATE TRIGGER reward_ledger_immutable
BEFORE UPDATE OR DELETE ON reward_ledger
FOR EACH ROW EXECUTE FUNCTION admint_reject_ledger_mutation();

CREATE TABLE payout_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES app_users(id),
  wallet_id uuid NOT NULL REFERENCES verified_wallets(id),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  asset_code text NOT NULL CHECK (asset_code = 'USDT'),
  network text NOT NULL CHECK (network IN ('ethereum','polygon','arbitrum','base')),
  status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','review','approved','processing','paid','rejected','failed','cancelled')),
  idempotency_key text NOT NULL UNIQUE,
  provider_reference text UNIQUE,
  reviewer_user_id uuid REFERENCES app_users(id),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payout_requests_user_time_idx ON payout_requests(user_id,created_at DESC);

CREATE TABLE audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES app_users(id),
  action text NOT NULL,
  target_type text NOT NULL,
  target_id uuid,
  request_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  details jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX audit_events_target_idx ON audit_events(target_type,target_id,created_at DESC);

-- Important: application service must enforce transactions, balance reservation,
-- row-level access controls, rate limits, admin MFA, and payout state transitions.
-- This schema alone is not a security boundary and must not be connected to live funds.
