# Progress Reset Contract

Owner-approved November 7, 2026. This is an explicit irreversible player action, separate from development migrations and account identity. Migration 0004 is applied to staging and production under explicit owner authorization. Applying it does not erase progress; production challenge creation and correct/incorrect answer verification passed without submitting a reset.

## Settings and scope

Below Local Progress, show a small red Reset Progress heading, a Reset Progress button, and exactly:

Do you want to reset ALL progress? This will wipe all data, including cloud saves, and is irreversible.

Remove the preceding provisional-opening-content note. Signed-out players additionally see that only this browser resets; signing in is required to erase cloud saves and leaderboard stats. Keep Discord link/session, Player ID, name, avatar and name-change cooldown intact. Do not reallocate identities or reuse Player 1. A signed-in reset clears both cloud payloads, cloud operation replay fields and save/load cooldown, removes that player's three leaderboard stats, and increments cloud revision/progress generation. Other accounts are untouched.

The modal requests ten consecutive pi digits with numeric input, Cancel and Confirm. The prompt shows only the requested start/end digit indices; omit the first-digit hint. Confirm remains disabled until the server verifies the current exact ten-character answer, and is disabled again immediately after editing, expiry, account change or submission. The server rechecks the answer and account when Confirm is submitted. Cancel, Escape, answer verification, wrong answers and challenge expiry never reset progress. The button waits for the active tab and pending writes; background/standby tabs cannot perform a reset.

## Pi data and challenge

The server bundles exactly 1,000,000 digit characters, starting with 3, excluding the decimal point. They are not included in the browser bundle. The full dataset was compared between [Eve Andersson's published copy](https://github.com/eneko/Pi/blob/master/one-million.txt) and [PILookup](https://files.pilookup.com/pi/1000000.txt). Digits-only SHA-256: 387877db67fdddbde761c053c4376e0b411b10fd2b126fd8b1249963cb628877. The [Canterbury Corpus description](https://corpus.canterbury.ac.nz/descriptions/misc/pi.html) independently confirms the leading-3/million-character convention; its archive download was unavailable during verification.

Count 3 as index 1. Choose a uniform starting index 1..999,991 so the complete ten-digit window is inside the stored million; end=start+9. Rejection sampling avoids modulo bias. The server returns a UUID, start/end, expiry and the authenticated account ID or null, never the answer or full pi table. A challenge expires after ten minutes until consumed. The pi task is a humorous deliberate-confirmation gate, not authentication or proof against automation; Discord session plus same-origin/CSRF checks still authorize account deletion.

POST /api/cloud/reset-challenge accepts {accountId}; reset-verify and reset accept {accountId,id,answer}. Bodies are bounded at 1,024 bytes, responses are no-store. Signed-out challenges work without Discord configuration when this origin has a D1 binding. A configured-session/account mismatch is refused; an unavailable sign-in configuration with an existing session cookie cannot silently downgrade an account reset to local-only.

## Server atomicity and retries

Additive migration 0004 introduces progress_reset_challenges, cloud_profiles.progress_epoch and leaderboard_cache_epoch. A conditional challenge-consumption UPDATE matches the challenge account, expiry and original cloud revision. Its trigger clears the cloud rows and leaderboard stats and advances the public cache generation in the same SQL statement/transaction. SQL failure rolls everything back. Concurrent repeats consume once. Other challenges made against that old cloud revision fail without deletion.

A consumed challenge remains a minimal idempotency receipt: retrying its original correct answer confirms completion without deleting newer progress or incrementing twice, even after the original expiry. It contains no saved gameplay payload. Expired unconsumed challenges can be removed. Old cloud save/load requests fail their revision fence. Leaderboard reports include the local progress generation; an UPDATE/INSERT predicate fences reports already in flight when reset commits. Public-list reads check the shared cache generation so a previous isolate cache cannot re-serve the erased rank on the next request. Existing viewers update on their normal next refresh.

## Local atomicity and interrupted reset

Stop/drain the runtime, acquire the usual exclusive spinner-incremental-save Web Lock, and durably prepare confirmed-progress-reset-v1 before contacting the server. Its version-1 envelope stores the confirmed challenge request, expected local revision and validated fresh candidate. Preparation leaves the old current/backup and archives intact. A failed preparation never calls reset.

After server confirmation, one IndexedDB transaction clears the entire saves store (including prior backups, quarantine, migration/cloud-load archives and reset intent), then writes the same fresh current/backup and two fresh safety checkpoints. There is intentionally no displaced-save archive or undo button. Fresh gameplay counters, balances, upgrades, items, preferences, guide and playtime come from freshState; the write revision advances to exclude stale writers. Clear the public leaderboard browser cache and reload the UI.

If the response is lost or local write fails after server commit, retain the durable marker. Every normal runtime activation resumes it under its normal Web Lock before loading/playing/publishing old progress. Retry the same server challenge, then finish the local transaction. Unknown/network/authentication outcomes fail closed with a reload/sign-in recovery action. Discard the marker only when a server response proves the reset never committed (expired/unconsumed challenge, bad answer, missing challenge or revision conflict). No automatic rollback can restore erased cloud progress.

Local progress-generation metadata is outside GameState. Old devices keep their old generation even after a new session; they cannot automatically republish a pre-reset score. A clean fresh browser, completed reset, or explicit validated Cloud Load can adopt the server generation. No per-spin requests, new economic formula, integrity accusation or GameState schema change is introduced. A remote reset cannot physically erase another device's offline browser files; those old reports are rejected until reconciled. Copies manually retained outside the application are outside this feature's storage scope.

Sources: server/data/piDigits.ts, server/cloud/pi.ts, reset.ts, leaderboards.ts; migrations/0004_progress_reset.sql; persistence/progressReset.ts; runtime/progressReset.ts and browser/controller activation hook; services/progressResetApi.ts and progressEpoch.ts; ui/ResetProgress.tsx and Settings.tsx.

Availability: all three reset routes require migration 0004 on the database actually bound to that Worker, including anonymous local-only challenges. A missing schema returns HTTP 503 / reset_unavailable with a server-setup message, not a retryable cloud-storage claim. No erasure is attempted; logging remains limited to action/category/reference. See CLOUD_SETUP.md for environment binding diagnosis.


Schema19 compatibility: a pending confirmed receipt binds the fully validated original stored revision, not a decoder-added migration revision. Resume can finish an18-era receipt and encode its validated fresh replacement as19, without exposing or reviving displaced gameplay. No new reset permission or server/API change. Regression coverage uses disposable IndexedDB data only.
