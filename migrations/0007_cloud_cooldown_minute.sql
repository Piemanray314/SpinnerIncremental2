-- Retain the original operation time while shortening the shared cooldown.
-- No snapshot, account identity, revision, or idempotency receipt changes.
UPDATE cloud_profiles
SET next_allowed_at = MAX(0, next_allowed_at - 3540000)
WHERE next_allowed_at > 0;
