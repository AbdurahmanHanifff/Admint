-- Ties an admin's decision to the exact submission they read, and orders the queue fairly.
ALTER TABLE campaigns ADD COLUMN revision integer NOT NULL DEFAULT 0;
ALTER TABLE campaigns ADD COLUMN submitted_at timestamptz;
UPDATE campaigns SET submitted_at = created_at WHERE status = 'review';
