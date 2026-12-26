-- Records of advertiser payments that an admin checks against the bank by hand.
-- No money moves through the app. The ledger is written only by the trigger below,
-- so the runtime role cannot invent or unbalance an entry.
CREATE TABLE public.sponsor_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.users(id),
  amount_gyd integer NOT NULL CHECK (amount_gyd BETWEEN 1 AND 100000000),
  reference text NOT NULL CHECK (length(reference) BETWEEN 1 AND 80),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','received','rejected','refunded')),
  note text CHECK (length(note) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  decided_by uuid REFERENCES public.users(id)
);
CREATE INDEX sponsor_payments_owner_idx ON public.sponsor_payments (owner_id, created_at);
-- One bank reference can only be credited once.
CREATE UNIQUE INDEX sponsor_payments_reference_uidx ON public.sponsor_payments (lower(reference)) WHERE status IN ('received','refunded');

CREATE TABLE public.money_entries (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  payment_id uuid NOT NULL REFERENCES public.sponsor_payments(id),
  account text NOT NULL CHECK (account IN ('bank','advertiser_credit')),
  amount_gyd integer NOT NULL CHECK (amount_gyd <> 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (payment_id, account, amount_gyd)
);
CREATE TRIGGER money_entries_immutable BEFORE UPDATE OR DELETE ON public.money_entries
  FOR EACH ROW EXECUTE FUNCTION public.reject_mutation();

CREATE FUNCTION public.apply_payment_status() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  sign integer;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'pending' THEN RAISE EXCEPTION 'a payment record starts as pending'; END IF;
    RETURN NEW;
  END IF;
  IF (NEW.owner_id, NEW.amount_gyd, NEW.reference) IS DISTINCT FROM (OLD.owner_id, OLD.amount_gyd, OLD.reference) THEN
    RAISE EXCEPTION 'payment details cannot change';
  END IF;
  IF OLD.status = 'pending' AND NEW.status = 'received' THEN sign := 1;
  ELSIF OLD.status = 'received' AND NEW.status = 'refunded' THEN sign := -1;
  ELSIF OLD.status = 'pending' AND NEW.status = 'rejected' THEN RETURN NEW;
  ELSE RAISE EXCEPTION 'payment cannot go from % to %', OLD.status, NEW.status;
  END IF;
  INSERT INTO public.money_entries (payment_id, account, amount_gyd)
  VALUES (NEW.id, 'bank', sign * NEW.amount_gyd), (NEW.id, 'advertiser_credit', -sign * NEW.amount_gyd);
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION public.apply_payment_status() FROM PUBLIC;
CREATE TRIGGER sponsor_payments_status BEFORE INSERT OR UPDATE ON public.sponsor_payments
  FOR EACH ROW EXECUTE FUNCTION public.apply_payment_status();

ALTER TABLE public.sponsor_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.money_entries ENABLE ROW LEVEL SECURITY;
DO $admint$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'admint_app') THEN
    EXECUTE 'GRANT SELECT ON public.sponsor_payments, public.money_entries TO admint_app';
    EXECUTE 'GRANT INSERT (owner_id, amount_gyd, reference) ON public.sponsor_payments TO admint_app';
    EXECUTE 'GRANT UPDATE (status, note, decided_at, decided_by) ON public.sponsor_payments TO admint_app';
    EXECUTE 'CREATE POLICY app_access ON public.sponsor_payments TO admint_app USING (true) WITH CHECK (true)';
    EXECUTE 'CREATE POLICY app_access ON public.money_entries TO admint_app USING (true) WITH CHECK (true)';
  END IF;
END
$admint$;
