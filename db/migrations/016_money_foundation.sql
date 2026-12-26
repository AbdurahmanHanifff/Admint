-- Money infrastructure foundation only. No live payment provider or payout is activated by this migration.
-- Amounts are integer minor units (e.g. cents); currency is explicit and immutable.
CREATE TABLE payment_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  advertiser_id uuid NOT NULL REFERENCES users(id),
  campaign_id uuid REFERENCES campaigns(id),
  provider text NOT NULL CHECK (length(provider) BETWEEN 1 AND 40),
  provider_order_id text,
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  status text NOT NULL DEFAULT 'created' CHECK (status IN ('created','pending','settled','failed','expired','partially_refunded','refunded','disputed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_order_id)
);
CREATE INDEX payment_orders_advertiser_created ON payment_orders(advertiser_id, created_at DESC);
CREATE INDEX payment_orders_status_created ON payment_orders(status, created_at);

-- Provider callbacks are deduplicated before any financial state mutation.
CREATE TABLE provider_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  provider text NOT NULL CHECK (length(provider) BETWEEN 1 AND 40),
  provider_event_id text NOT NULL,
  event_type text NOT NULL CHECK (length(event_type) BETWEEN 1 AND 100),
  payload_sha256 char(64) NOT NULL CHECK (payload_sha256 ~ '^[a-f0-9]{64}$'),
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  processing_status text NOT NULL DEFAULT 'received' CHECK (processing_status IN ('received','processed','ignored','failed')),
  UNIQUE(provider, provider_event_id)
);

-- Append-only balanced accounting journal. Provider integration must post both sides
-- within a transaction; this schema intentionally does not grant client/API access.
CREATE TABLE money_ledger (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  transaction_id uuid NOT NULL,
  account_code text NOT NULL CHECK (length(account_code) BETWEEN 1 AND 80),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  debit_minor bigint NOT NULL DEFAULT 0 CHECK (debit_minor >= 0),
  credit_minor bigint NOT NULL DEFAULT 0 CHECK (credit_minor >= 0),
  payment_order_id uuid REFERENCES payment_orders(id),
  provider_event_id bigint REFERENCES provider_events(id),
  memo text NOT NULL CHECK (length(memo) BETWEEN 1 AND 240),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((debit_minor > 0 AND credit_minor = 0) OR (credit_minor > 0 AND debit_minor = 0))
);
CREATE INDEX money_ledger_transaction ON money_ledger(transaction_id);
CREATE INDEX money_ledger_order ON money_ledger(payment_order_id);
CREATE INDEX money_ledger_created ON money_ledger(created_at);

ALTER TABLE payment_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE provider_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE money_ledger ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER payment_orders_no_delete BEFORE DELETE ON payment_orders FOR EACH ROW EXECUTE FUNCTION reject_mutation();
CREATE TRIGGER provider_events_no_delete BEFORE DELETE ON provider_events FOR EACH ROW EXECUTE FUNCTION reject_mutation();
CREATE TRIGGER money_ledger_immutable BEFORE UPDATE OR DELETE ON money_ledger FOR EACH ROW EXECUTE FUNCTION reject_mutation();
