-- Player identity is account metadata, independent of gameplay snapshots.
CREATE TABLE player_profiles (
  player_id INTEGER PRIMARY KEY AUTOINCREMENT CHECK (player_id > 0),
  discord_id TEXT UNIQUE REFERENCES cloud_profiles(discord_id),
  name TEXT,
  name_key TEXT UNIQUE,
  avatar_url TEXT,
  name_changed_at INTEGER CHECK (name_changed_at IS NULL OR name_changed_at >= 0),
  CHECK ((name IS NULL) = (name_key IS NULL))
);
-- Reserve 1 before anyone registers; only OWNER_DISCORD_ID may claim it.
INSERT INTO player_profiles (player_id, name, name_key) VALUES (1, 'Player 1', 'player 1');
CREATE TRIGGER player_discord_identity_is_immutable
BEFORE UPDATE OF discord_id ON player_profiles
WHEN OLD.discord_id IS NOT NULL AND NEW.discord_id IS NOT OLD.discord_id
BEGIN
  SELECT RAISE(ABORT, 'Assigned player identities cannot be changed');
END;
