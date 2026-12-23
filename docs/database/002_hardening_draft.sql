-- AdMint hardening migration 002 (design artifact; review before applying).
-- Apply only after 001_core_schema.sql in a disposable database first.
BEGIN;

-- Enforce that the payout wallet belongs to the same user as the payout.
ALTER TABLE verified_wallets
  ADD CONSTRAINT verified_wallets_user_id_id_unique UNIQUE (user_id, id);
ALTER TABLE payout_requests
  ADD CONSTRAINT payout_wallet_owner_matches_user
  FOREIGN KEY (user_id, wallet_id)
  REFERENCES verified_wallets(user_id, id);

-- Prevent contradictory ledger signs. Reversals and adjustments may be either sign.
ALTER TABLE reward_ledger
  ADD CONSTRAINT reward_ledger_event_sign_check CHECK (
    (event_type = 'earned' AND amount_minor > 0)
    OR (event_type = 'redeemed' AND amount_minor < 0)
    OR (event_type IN ('adjustment','reversal') AND amount_minor <> 0)
  );

-- Audit events are append-only, like financial ledger history.
CREATE FUNCTION admint_reject_audit_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_events is append-only';
END;
$$;
CREATE TRIGGER audit_events_immutable
BEFORE UPDATE OR DELETE ON audit_events
FOR EACH ROW EXECUTE FUNCTION admint_reject_audit_mutation();

-- Restrict payout status changes to an explicit state machine.
CREATE FUNCTION admint_validate_payout_transition() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = OLD.status THEN
    RETURN NEW;
  END IF;

  IF NOT (
    (OLD.status = 'requested' AND NEW.status IN ('review','rejected','cancelled'))
    OR (OLD.status = 'review' AND NEW.status IN ('approved','rejected','cancelled'))
    OR (OLD.status = 'approved' AND NEW.status IN ('processing','failed','cancelled'))
    OR (OLD.status = 'processing' AND NEW.status IN ('paid','failed'))
    OR (OLD.status = 'failed' AND NEW.status IN ('review'))
  ) THEN
    RAISE EXCEPTION 'invalid payout status transition: % -> %', OLD.status, NEW.status;
  END IF;

  NEW.updated_at = now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER payout_status_transition_guard
BEFORE UPDATE OF status ON payout_requests
FOR EACH ROW EXECUTE FUNCTION admint_validate_payout_transition();

COMMIT;

-- Still required in application/database provisioning:
-- * Revoke UPDATE/DELETE privileges on reward_ledger and audit_events from app roles.
-- * Reserve balances and campaign budgets atomically in transactions with row locks.
-- * Add an explicit asset registry keyed by chain ID + token contract; ticker alone is insufficient.
-- * Add signed provider-event uniqueness and callback replay protection.
-- * Add database roles, row-level access policies, backups and restore tests.
-- * This migration does not implement payout execution or prove the schema is production-ready.
