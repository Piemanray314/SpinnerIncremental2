# Leaderboard Contract

Owner-approved: three independent top-100 lists for lifetime Pies, Rotations and Scraps, highest first; equal totals use increasing Player ID. Yellow navigation/page unlocks with Spinning for Slots. Anyone can view once locally unlocked, including signed-out players. Only Discord-linked accounts with a submitted report appear. The reserved unclaimed owner row and accounts without a report are excluded. No offline account backfill or gameplay reset is performed.

## Stored leaderboard_stats row (D1 migration 0003)

| Parameter | Meaning |
| --- | --- |
| player_id | Primary/foreign key to immutable player_profiles.player_id; derived from the verified Discord session, never caller-supplied. |
| pies_m / pies_e | Canonical lifetime-Pie mantissa string / bounded integer exponent. |
| rotations_m / rotations_e | Canonical lifetime-Rotation mantissa / exponent. |
| scraps_m / scraps_e | Canonical lifetime-Scrap mantissa / exponent. |
| updated_at | Server wall milliseconds of the latest accepted report; conditional UPSERT enforces a one-minute submission interval, including the owner. |

Every report replaces all three totals atomically. Latest totals may decrease after a local reset/Cloud Load; this is not a personal-best leaderboard. Reports do not change gameplay balances/lifetimes, cloud payloads/backups/revisions, save/load cooldowns, profile names/avatars or name cooldowns. Authentication verifies account identity, not earned-progress provenance; these are client-reported scores, with no cheating verdict or account flag.

## API and wire interpretation 1

GET /api/cloud/leaderboards is public, same-origin and returns {snapshot}. POST on that path requires the existing Discord session and CSRF/origin header and accepts exactly {version:1,accountId,totals:{pies,rotations,scraps}}. All totals use existing canonical [mantissaString,exponent] tuples. No full save, timestamps, player IDs, names, avatar URLs or spending records are accepted in a report. Bodies are bounded at 2048 bytes. Malformed/unknown reports fail before update. A premature POST returns 429 with retryAt; there is no owner exemption.

Snapshot = {version:1,generatedAt,boards:{pies,rotations,scraps}}. Each ordered row = {playerId,name,avatarUrl,total:AmountTuple}; each list has at most 100 unique players. Names and avatars come from player_profiles, never provider labels or report input. No separate Discord IDs, sessions, OAuth tokens, private saves or account cooldowns are returned. Canonical Discord avatar URLs may themselves include the provider's ID. Profile rendering escapes names and permits only the existing canonical CDN image URLs. Readers validate amount encodings, shape, count, identity uniqueness and numeric/tie ordering.

D1 sorts nonzero before zero, then exponent descending, normalized positive mantissa as BINARY text descending, Player ID ascending. This preserves the full supported 40-digit precision even at huge exponents; no whole value is cast to REAL/native Number. Exact sources, timing and rounding are in FORMULAS.md / FORMATTING.md.

## Refresh and lifecycle

- Initial submission when a signed-in controlling runtime loads; automatic current-stat submission and ranking refresh every 15 minutes while loaded. No per-spin traffic, offline catch-up, or request per animation update. Sign-in after anonymous play starts the initial report. Standby/error runtimes never submit.
- Manual Refresh submits the current committed lifetime totals for a signed-in active player and displays the response. Signed-out/standby viewing performs GET only. The button waits one minute between successful refreshes; public data/deadline are cached across navigation/reload when browser storage is available. Opening an expired list reads it without silently publishing extra stats.
- The server caches public lists per binding/Worker isolate for at most one minute. A successful report invalidates that isolate's cache and returns its fresh lists. Other isolates can retain the preceding minute's list. Anonymous reads have no account identity/rate gate; their UI cooldown/cache controls repeated refresh, while authenticated submissions always enforce the server minute limit.
- Service start/stop clears timers, aborts requests and ignores obsolete responses after sign-out, control changes, unmount/HMR/pagehide. Automatic timers sample the latest committed state; they do not retain stale per-spin captures. Manual spam serializes. HTTP loss after a committed report does not undo it; a minute-limit response falls back to reading the current list.
- Optional localStorage public-cache key spinner-leaderboards-v1 is separate from gameplay IndexedDB, bounded/validated, and contains no session identity. Corrupt/blocked/quota-limited storage falls back to live in-memory display. Its UI deadline is not a security claim; server-side submission gating remains authoritative. Network/storage errors retain the preceding public list and never pause gameplay or classify cheating.

No GameState schema/amount/save-compatibility change is required. The new screen does not add a saved guide-destination enum; its unlock is derived from the existing Slotcha upgrade. The glossary receives a Slotcha-gated Leaderboards section with TBA contents for the owner.

Sources: migrations/0003_leaderboard_stats.sql; server/cloud/leaderboards.ts and handler.ts; services/leaderboardTypes.ts, leaderboardCodec.ts, leaderboardApi.ts, leaderboardClient.ts; ui/useLeaderboards.ts and Leaderboards.tsx.

## Confirmed progress reset lifecycle

Migration 0004 adds cloud_profiles.progress_epoch and shared leaderboard_cache_epoch. Reports accept progressEpoch (omitted legacy value=0) and require it to match the account in the actual SQL write predicate, including in-flight requests. The pi-confirmed reset deletes that player’s report atomically with both cloud payloads and advances the shared cache generation; cached snapshots in other isolates are rebuilt on their next read. Current UI caches refresh normally; reset clears this browser’s public cache. Old local browser scores remain bound to their old generation after session refresh/reload; only fresh progress, a successful reset or explicit Cloud Load adopts the new generation. The client does not auto-submit an entirely fresh all-zero save, so reset does not immediately recreate a leaderboard row. No changes to exact numeric ranking or regular refresh deadlines. See PROGRESS_RESET.md.
