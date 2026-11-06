CREATE TABLE IF NOT EXISTS cloud_profiles (
  discord_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  payload TEXT,
  backup_payload TEXT,
  cloud_revision INTEGER NOT NULL DEFAULT 0 CHECK (cloud_revision >= 0),
  saved_at INTEGER,
  next_allowed_at INTEGER NOT NULL DEFAULT 0 CHECK (next_allowed_at >= 0),
  last_request_id TEXT,
  last_kind TEXT CHECK (last_kind IN ('save', 'load')),
  last_hash TEXT,
  last_expected INTEGER
);
CREATE TABLE IF NOT EXISTS cloud_sessions (
  token_hash TEXT PRIMARY KEY,
  discord_id TEXT NOT NULL REFERENCES cloud_profiles(discord_id),
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS cloud_sessions_expiry ON cloud_sessions(expires_at);
