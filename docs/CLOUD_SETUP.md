# Cloud Progress: Existing Worker, Discord and D1

The confirmed deployment is **Workers Static Assets**, Worker **`spinnerincremental2`**, connected to GitHub with deploy command **`npx wrangler deploy`**. Keep that existing Worker and custom domain. `wrangler.jsonc` now declares `server/worker.ts` as its entrypoint, binds `dist` as ASSETS, preserves dashboard variables, and runs `/api/cloud` paths before SPA fallback. No second service, domain, database or OAuth application was provisioned.

Gameplay continues to save locally in IndexedDB without per-spin network traffic. Settings provides Discord sign-in and player-profile editing; the right sidebar retains explicit Cloud Save / Cloud Load.

## Connected production resources

The owner supplied D1 database **spinnerincremental-production**, ID **612480c5-d1d0-4325-8ada-29385c0515d7**. Its SPINNER_DB binding is now declared in wrangler.jsonc. Migrations 0001_cloud_saves.sql and 0002_player_profiles.sql were applied non-destructively to this exact database. Inspection found no gameplay tables before initialization; afterwards Player 1 was reserved with no Discord identity and zero cloud accounts. No synthetic profile or gameplay data was written to production.

The owner has created the Discord application and configured runtime CLOUD_ORIGIN, DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET and OWNER_DISCORD_ID. Keep the client secret in Cloudflare, never in Git or VITE_* variables. OWNER_DISCORD_ID is now required to guarantee the Player 1 reservation and still controls only the separate cloud-save cooldown exemption; it does not bypass rename cooldowns.

Confirm the application's OAuth2 redirect is exactly:

`https://spinner.piemanray314.com/api/cloud/callback`

Only identify scope is requested. The existing Worker spinnerincremental2 and custom domain remain. Build is npm run build; deploy is npx wrangler deploy. keep_vars retains runtime dashboard variables and secrets remain server-side. No competing service or database was created. Future D1 changes use reviewed versioned migrations; never replace the production ID with the disposable local ID. Use isolated resources for previews.

Open **Settings → Discord Account → Sign In with Discord**. After consent, Settings displays the persistent player number, game name and verified avatar. The configured owner claims reserved Player 1 regardless of when other players join. Names default to Player N; editing is unique, normalized, 1–24 Unicode code points, once per rolling 24 hours including the owner. Full fields and concurrency rules are in [PLAYERS.md](objects/PLAYERS.md). Sign-in does not upload or replace gameplay progress.

The sidebar retains manual Cloud Save / Cloud Load and opens Settings for account access. The shared one-hour save/load cooldown remains unchanged. The profile and its rename cooldown are not part of local/cloud gameplay snapshots or resets.

Smoke check: /api/cloud/session returns JSON; available=true/account=null is expected before sign-in when all runtime settings exist. Missing settings return available=false. Live Discord consent belongs to the player; provider exchanges are tested with fixtures. No account was impersonated to verify production.

Official references: [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/), [Discord OAuth2](https://docs.discord.com/developers/topics/oauth2), [Discord avatar formats](https://docs.discord.com/developers/reference#image-formatting).

## Save and recovery contract

- Identity is the stable Discord ID verified through the authorization-code flow and `/users/@me`. Opaque sessions last seven days. Cookies are HttpOnly/SameSite=Lax and Secure/`__Host-` on HTTPS; D1 stores token hashes only. OAuth state expires after ten minutes. Discord bearer/refresh tokens are never persisted or sent to the game.
- Same-origin POSTs require an Origin match and custom request header. There is no public cross-origin save API. Redirects are fixed to the configured origin. SQL values are bound parameters; failure responses/logs exclude tokens, credentials and snapshots.
- Each account has one current compact JSON snapshot and one previous snapshot. The schema-8/encoding-1 codec and explicit schema-6/7 reader preserve amounts, actual payments and frozen pending outcomes. No recursive traces or completed history are added. Malformed/newer stored current or backup blocks overwriting. Cloud-backup recovery remains an administrator operation, not an automatic fallback.
- Canonical cloud snapshots are bounded at **256 KiB** UTF-8, with a 4 KiB request-envelope allowance. This is an operational guard, not a progression cap; two bounded snapshots fit within D1's row limit. The private import limit remains 8 MiB. Transport is compact uncompressed JSON, separate from future transport compression.
- Expected cloud revisions prevent stale devices from overwriting newer data. Save atomically rotates backup, replaces payload, increments cloud revision, and consumes cooldown in one conditional SQL update. Load validates before atomically claiming cooldown against the same revision. Validation/conflict/failed-statement errors do not consume it. Cooldown uses server time and is shared across Save and Load; only the verified configured owner bypasses it.
- The latest request ID/kind/input digest/expected revision provides bounded idempotent retry. Retry Save uses the original captured snapshot, not later local progress. Replaying the last identical request does not advance revision/cooldown; changing its inputs is refused. A different accepted operation supersedes that receipt. This is not an unbounded ledger.
- A response may be lost after commit. Keep the panel open and use Retry. Reload, sign-out or Refresh Cloud Status discards the in-memory attempt; a committed cooldown may still apply. No timeout is reported as successful. There is no durable cross-reload outbox yet; neither cloud snapshot is deleted by response loss.
- Cloud Load confirms, stops/drains the runtime, obtains the existing exclusive Web Lock, checks local revision, archives both previous checkpoints at **`pre-cloud-load`**, then replaces both atomically. It restores rather than merges balances/lifetimes/payments and counts no new earnings. Accepted spins settle once under their frozen interpretation. Competing tabs, malformed/newer local records, cancellation and failed writes preserve originals. Late database connections are closed and stale work cannot restart a disposed runtime.
- Load currently requires a readable supported local checkpoint pair and active-tab control. It does not repair corrupt/newer IndexedDB automatically. A fresh browser with valid fresh local checkpoints can restore cloud progress normally.
- Cloud availability does not change local gameplay. This is not proof of honest play, an integrity-report service, permanent account flags, a leaderboard, offline simulation, account prestige or automatic sync. Sign-out retains local progress. Local saves are not automatically partitioned/reset by Discord identity; Save/Load are explicit choices. Backup administration and account-deletion/retention tooling remain future work.

## Local verification

```powershell
npm ci
npm run typecheck
npm test
npm run lint
npm run build
npm run cloud:build
npm run cloud:db:local
npm run cloud:dev
```

`cloud:build` is a **dry-run** Worker bundle, not a deployment. Native local Workers/D1 runs at `http://127.0.0.1:8788`; ordinary Vite stays at 5173 and production frontend preview at 4173. `wrangler.local.jsonc` has the same Worker entry/routing with an explicitly disposable local database. Local D1 files/build output are ignored.

For actual local Discord consent, register the local callback and put matching local `CLOUD_ORIGIN`, client ID/secret in ignored `.dev.vars`. Without them, the endpoint returns available=false. Do not use production player data for fixtures.

Tests execute shipped SQL with real SQLite and stub the Discord provider. Disposable workerd/D1 HTTP verification exercises session/save/retry/cooldown/load, pending outcomes and static fallback. The production binding/schema are connected; real Discord consent is not automated. Browser app approval timed out, so Settings markup and Worker HTTP verification are reported separately. `public/.assetsignore` excludes stray server bundles from static uploads, while the native Worker bundle is built outside `dist`.

## Dev reset

The Git-ignored panel has **Reset Progress → Confirm Local Reset**. The second click invokes a fresh-state replacement through the existing stop/drain, lock, revision and atomic archived-import path. It resets the entire local snapshot including presentation preferences; slots start at 1 and wheels at 0. The previous pair remains at `pre-local-dev-import`. It does not delete the database, touch D1, sign out Discord or implement a prestige. Private implementation/tests remain under `.local-dev/`, absent from production and clean Git checkouts.
