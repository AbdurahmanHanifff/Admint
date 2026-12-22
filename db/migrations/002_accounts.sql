ALTER TABLE users ADD COLUMN recovery_hash text;
ALTER TABLE users ADD COLUMN closed_at timestamptz;
