-- Independent client-reported lifetime totals. Never modifies cloud snapshots.
CREATE TABLE leaderboard_stats (
  player_id INTEGER PRIMARY KEY REFERENCES player_profiles(player_id),
  pies_m TEXT NOT NULL CHECK (length(pies_m) BETWEEN 1 AND 64),
  pies_e INTEGER NOT NULL CHECK (pies_e BETWEEN -1000000000000000 AND 1000000000000000),
  rotations_m TEXT NOT NULL CHECK (length(rotations_m) BETWEEN 1 AND 64),
  rotations_e INTEGER NOT NULL CHECK (rotations_e BETWEEN -1000000000000000 AND 1000000000000000),
  scraps_m TEXT NOT NULL CHECK (length(scraps_m) BETWEEN 1 AND 64),
  scraps_e INTEGER NOT NULL CHECK (scraps_e BETWEEN -1000000000000000 AND 1000000000000000),
  updated_at INTEGER NOT NULL CHECK (updated_at >= 0)
);
-- Normalized positive mantissas sort exactly as BINARY text; zero sorts last,
-- including below fractional positives. Never cast an entire economic amount to REAL.
CREATE INDEX leaderboard_pies ON leaderboard_stats ((pies_m <> '0') DESC, pies_e DESC, pies_m COLLATE BINARY DESC, player_id ASC);
CREATE INDEX leaderboard_rotations ON leaderboard_stats ((rotations_m <> '0') DESC, rotations_e DESC, rotations_m COLLATE BINARY DESC, player_id ASC);
CREATE INDEX leaderboard_scraps ON leaderboard_stats ((scraps_m <> '0') DESC, scraps_e DESC, scraps_m COLLATE BINARY DESC, player_id ASC);
