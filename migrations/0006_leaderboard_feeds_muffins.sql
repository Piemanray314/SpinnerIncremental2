-- Add lifetime Feed/Muffin rankings without replacing existing reports.
ALTER TABLE leaderboard_stats ADD COLUMN feeds_m TEXT NOT NULL DEFAULT '0' CHECK (length(feeds_m) BETWEEN 1 AND 64);
ALTER TABLE leaderboard_stats ADD COLUMN feeds_e INTEGER NOT NULL DEFAULT 0 CHECK (feeds_e BETWEEN -1000000000000000 AND 1000000000000000);
ALTER TABLE leaderboard_stats ADD COLUMN muffins_m TEXT NOT NULL DEFAULT '0' CHECK (length(muffins_m) BETWEEN 1 AND 64);
ALTER TABLE leaderboard_stats ADD COLUMN muffins_e INTEGER NOT NULL DEFAULT 0 CHECK (muffins_e BETWEEN -1000000000000000 AND 1000000000000000);
CREATE INDEX leaderboard_feeds ON leaderboard_stats ((feeds_m <> '0') DESC, feeds_e DESC, feeds_m COLLATE BINARY DESC, player_id ASC);
CREATE INDEX leaderboard_muffins ON leaderboard_stats ((muffins_m <> '0') DESC, muffins_e DESC, muffins_m COLLATE BINARY DESC, player_id ASC);
UPDATE leaderboard_cache_epoch SET generation=generation+1 WHERE id=1;
