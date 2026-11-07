ALTER TABLE cloud_profiles ADD COLUMN progress_epoch INTEGER NOT NULL DEFAULT 0 CHECK (progress_epoch >= 0);

CREATE TABLE progress_reset_challenges (
  id TEXT PRIMARY KEY,
  discord_id TEXT REFERENCES cloud_profiles(discord_id),
  start_index INTEGER NOT NULL CHECK (start_index BETWEEN 1 AND 999991),
  expected_revision INTEGER,
  expires_at INTEGER NOT NULL,
  used_at INTEGER,
  CHECK ((discord_id IS NULL) = (expected_revision IS NULL))
);
CREATE INDEX reset_challenge_expiry ON progress_reset_challenges(expires_at) WHERE used_at IS NULL;
CREATE TABLE leaderboard_cache_epoch (id INTEGER PRIMARY KEY CHECK (id=1), generation INTEGER NOT NULL);
INSERT INTO leaderboard_cache_epoch VALUES(1,0);

-- Consuming a verified challenge and erasing its account's progress is one statement/transaction.
-- Player identity, sessions, profile/name cooldown and the reserved Player 1 identity survive.
CREATE TRIGGER erase_progress_after_confirmed_reset
AFTER UPDATE OF used_at ON progress_reset_challenges
WHEN OLD.used_at IS NULL AND NEW.used_at IS NOT NULL AND NEW.discord_id IS NOT NULL
BEGIN
  UPDATE cloud_profiles SET payload=NULL, backup_payload=NULL,
    cloud_revision=cloud_revision+1, progress_epoch=progress_epoch+1,
    saved_at=NULL, next_allowed_at=0, last_request_id=NULL, last_kind=NULL, last_hash=NULL, last_expected=NULL
    WHERE discord_id=NEW.discord_id;
  DELETE FROM leaderboard_stats WHERE player_id IN (SELECT player_id FROM player_profiles WHERE discord_id=NEW.discord_id);
  UPDATE leaderboard_cache_epoch SET generation=generation+1 WHERE id=1;
END;
