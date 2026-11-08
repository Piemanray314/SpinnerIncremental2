-- Operational bounds only: no gameplay data or existing recovery receipt is erased.
ALTER TABLE progress_reset_challenges ADD COLUMN bucket_key TEXT;
ALTER TABLE progress_reset_challenges ADD COLUMN acknowledged_at INTEGER;
CREATE INDEX reset_challenge_bucket ON progress_reset_challenges(bucket_key,expires_at);
CREATE INDEX reset_receipt_ack ON progress_reset_challenges(acknowledged_at) WHERE acknowledged_at IS NOT NULL;
