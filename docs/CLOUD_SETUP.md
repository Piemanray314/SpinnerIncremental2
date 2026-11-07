# Cloud Progress: Existing Worker, Discord and D1

The confirmed deployment is **Workers Static Assets**, Worker **`spinnerincremental2`**, connected to GitHub with deploy command **`npx wrangler deploy`**, with production deployments now manually approved/performed by the owner. Keep that existing Worker and custom domain. `wrangler.jsonc` now declares `server/worker.ts` as its entrypoint, binds `dist` as ASSETS, preserves dashboard variables, and runs `/api/cloud` paths before SPA fallback. The owner has also supplied the staging Worker and separate database described below; no new service or OAuth application was provisioned by this change.

Gameplay continues to save locally in IndexedDB without per-spin network traffic. Settings provides Discord sign-in and player-profile editing; the right sidebar retains explicit Cloud Save / Cloud Load.

## Staging workflow and isolation

Work and push on the **staging** Git branch. The owner controls production releases; a staging push does not update main. The staging Worker is **spinnerincremental2-staging**, URL https://spinnerincremental2-staging.piemanray.workers.dev, D1 **spinnerincremental-staging**, ID **2fbb402e-c1ee-49df-ae91-42ef0ec1c171**. Its dedicated **wrangler.staging.jsonc** sets that exact Worker/database/origin. Never use the production config with just --name staging: that retains production's D1 binding. Initial inspection found exactly this unsafe binding on the owner's new staging Worker; it has been replaced without touching production.

Commands:

- npm run cloud:build:staging: dry-run staging bundle.
- npm run cloud:db:staging: additive remote migrations against staging only (0001/0002 already applied).
- npm run cloud:deploy:staging: build the app then deploy staging only.
- git push origin staging: publish reviewable staging code; do not push main without owner instruction.

For Cloudflare Git integration, use staging as this Worker's deploy branch, npm run build as build command, and npx wrangler deploy --config wrangler.staging.jsonc as deploy command. The current checkout cannot verify dashboard build-branch configuration; explicit CLI staging deployment is tested. Production remains spinnerincremental2 with its existing config/domain and owner-controlled manual deployment.

Runtime variables are independent per Worker. Staging needs CLOUD_ORIGIN=https://spinnerincremental2-staging.piemanray.workers.dev (no trailing slash; declared in config), DISCORD_CLIENT_ID, OWNER_DISCORD_ID, and secret DISCORD_CLIENT_SECRET. The owner configured them. keep_vars preserves dashboard values on deployment; secrets never enter source or browser bundles. Discord's application must allow this additional redirect exactly: https://spinnerincremental2-staging.piemanray.workers.dev/api/cloud/callback. Production's redirect remains registered separately. No production credentials were copied by tooling.

Staging accounts, numeric IDs, rename/cloud cooldowns and cloud snapshots are independent from production. Host-only OAuth/session cookies and origin-specific IndexedDB keep browser progress isolated. Do not load production snapshots or create fixture routes on the public Worker. Synthetic staging D1 tests may leave gaps in monotonically increasing player numbers; fixture rows are removed without resetting/reusing IDs. Player 1 remains reserved for the configured owner.

## Callback failure and safe diagnostics

The reported generic storage error was reproduced in native workerd with a deliberately invalid fixture OAuth code. The default dependency object stored native fetch directly and invoked it as dependencies.fetch, causing Illegal invocation before Discord could respond. Default dispatch now wraps globalThis.fetch(input, init), preserving the native receiver. Receiver-sensitive regression tests cover both provider calls; the same native fixture now correctly returns the expected OAuth rejection rather than a storage failure. The owner confirmed successful real Discord consent and Player 1 display on staging on November 6, 2026. This confirms the staging flow only; production release remains manual and owner-controlled. Injected fetch remains supported for deterministic provider tests.

Unexpected failures still preserve local/cloud progress. Responses include a random reference; server diagnostics contain only that reference, the allowlisted action and a coarse category (schema, bindings, constraints, D1 storage, network, native invocation, internal). Raw exceptions, SQL, credentials, callback query strings, cookies and snapshots are not application-logged. Known rule/OAuth errors retain their existing codes. Staging observability is enabled; inspect console diagnostic entries without copying request URLs or headers, which can contain OAuth codes/cookies. Unauthenticated session availability confirms configuration only, not a successful account write.

## Connected production resources

The owner supplied D1 database **spinnerincremental-production**, ID **612480c5-d1d0-4325-8ada-29385c0515d7**. Its SPINNER_DB binding is now declared in wrangler.jsonc. Migrations 0001_cloud_saves.sql and 0002_player_profiles.sql were applied non-destructively to this exact database. Inspection found no gameplay tables before initialization; afterwards Player 1 was reserved with no Discord identity and zero cloud accounts. No synthetic profile or gameplay data was written to production.

The owner has created the Discord application and configured runtime CLOUD_ORIGIN, DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET and OWNER_DISCORD_ID. Keep the client secret in Cloudflare, never in Git or VITE_* variables. OWNER_DISCORD_ID is now required to guarantee the Player 1 reservation and still controls only the separate cloud-save cooldown exemption; it does not bypass rename cooldowns.

Confirm the application's OAuth2 redirect is exactly:

`https://spinner.piemanray314.com/api/cloud/callback`

Only identify scope is requested. The existing Worker spinnerincremental2 and custom domain remain. Build is npm run build; deploy is npx wrangler deploy. keep_vars retains runtime dashboard variables and secrets remain server-side. No competing service or database was created. Future D1 changes use reviewed versioned migrations; never replace the production ID with the disposable local ID. Use isolated resources for previews.

Open **Settings → Account Settings → Sign In with Discord**. After consent, Settings displays the persistent player number, game name and verified avatar. The configured owner claims reserved Player 1 regardless of when other players join. Names default to Player N; editing is unique, normalized, 1–24 Unicode code points, once per rolling 24 hours including the owner. Full fields and concurrency rules are in [PLAYERS.md](objects/PLAYERS.md). Sign-in does not upload or replace gameplay progress.

The sidebar retains manual Cloud Save / Cloud Load and opens Settings for account access. The shared one-hour save/load cooldown remains unchanged. The profile and its rename cooldown are not part of local/cloud gameplay snapshots or resets.

Smoke check: /api/cloud/session returns JSON; available=true/account=null is expected before sign-in when all runtime settings exist. Missing settings return available=false. Live Discord consent belongs to the player; provider exchanges are tested with fixtures. No account was impersonated to verify production.

Official references: [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/), [Discord OAuth2](https://docs.discord.com/developers/topics/oauth2), [Discord avatar formats](https://docs.discord.com/developers/reference#image-formatting).

## Save and recovery contract

- Identity is the stable Discord ID verified through the authorization-code flow and `/users/@me`. Opaque sessions last seven days. Cookies are HttpOnly/SameSite=Lax and Secure/`__Host-` on HTTPS; D1 stores token hashes only. OAuth state expires after ten minutes. Discord bearer/refresh tokens are never persisted or sent to the game.
- Same-origin POSTs require an Origin match and custom request header. There is no public cross-origin save API. Redirects are fixed to the configured origin. SQL values are bound parameters; failure responses/logs exclude tokens, credentials and snapshots.
- Each account has one current compact JSON snapshot and one previous snapshot. The schema-12/encoding-1 codec and explicit schema-6/7/8/9/10/11 transitions preserve amounts, actual payments and frozen pending outcomes. No recursive traces or completed history are added. Malformed/newer stored current or backup blocks overwriting. Cloud-backup recovery remains an administrator operation, not an automatic fallback.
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

Tests execute shipped SQL with real SQLite and stub the Discord provider. Disposable workerd/D1 HTTP verification exercises session/save/retry/cooldown/load, pending outcomes and static fallback. The production binding/schema are connected; real Discord consent is not automated. The current in-app Chromium browser pass verified signed-in Settings at 1680×900 and 390×844, Refresh Account, Sign Out, explicit Cloud Save, cooldown feedback, Cloud Load, and reload persistence. This used a separate localhost origin and disposable staging D1 account, without touching owner snapshots. Only the fixture cooldown was expired between Save/Load to avoid waiting an hour; ordinary cooldown rejection remained verified. Fixture records/routes were removed afterward. `public/.assetsignore` excludes stray server bundles from static uploads, while the native Worker bundle is built outside `dist`.

## Dev reset

The Git-ignored panel has **Reset Progress → Confirm Local Reset**. The second click invokes a fresh-state replacement through the existing stop/drain, lock, revision and atomic archived-import path. It resets the entire local snapshot including presentation preferences; slots start at 1 and wheels at 0. The previous pair remains at `pre-local-dev-import`. It does not delete the database, touch D1, sign out Discord or implement a prestige. Private implementation/tests remain under `.local-dev/`, absent from production and clean Git checkouts.

Developer tools remain local-only by the owner's renewed decision: use npm run dev at http://127.0.0.1:5173/. They are present there without Discord sign-in, and excluded from staging/production/preview builds. Discord owner identity controls the cloud cooldown exemption, not access to Git-ignored local tools. No hosted developer access was added.

Quality/purity update: schema 9 requires item ratings and Hide Maxed; schema-6/7/8 uploads/load responses transition without resetting progress or recomputing accepted outcomes. Staging frontend and server validator must update together; older production safely refuses schema-9 data until the owner releases it. No D1 table migration or profile changes are needed.

Slotcha update: schema 10 adds owned base values and self-contained accepted acquisition draws. The frontend and server validator update together on staging; original schema-9 progress and Play outcomes migrate without reset. No D1 SQL migration or owner account/snapshot modification is required. Private Simulate 100 Slots is excluded from hosted assets.

Capacity/appearance update: schema 11 validates older builds under the old consumed-capacity rule, returns approved overflow to inventory, and preserves accepted Play and Slotcha-v1 outcomes. New Slotcha v2 adds holds/frozen cosmetic inputs. Deploy frontend and server validator together; no D1 SQL migration or account/snapshot mutation is needed. Cloud Load canonicalizes a supported old payload without changing its stored source bytes.

Scraps update: schema 12 adds explicit disposal funds and the s currency-map code. Deploy frontend and validator together; older snapshots gain zero funds without losing progress or accepted outcomes. No D1 SQL migration, account mutation or stored source-payload rewrite is required. Set Balance remains private local tooling and is excluded from hosted assets.

Opening-guide reset: deploy schema-13 frontend/server together. Only current-baseline saves can upload/load. Pre-13 cloud snapshots are left intact and refused on Load without consuming cooldown; an explicit schema-13 Cloud Save validates and rotates the old raw payload into backup. Malformed/newer snapshots still block replacement. Account/profile/name/cooldown metadata is unchanged; no SQL migration or remote reset is performed. Account/cloud UI follows Settings’ guide unlock.

Schema 14 is a preserving gameplay-payload transition from schema 13, not a D1 table/profile migration. Deploy its frontend and shared server validator together. Old cloud payloads migrate through the same bounded typed reader; unknown newer/malformed current or backup still blocks writes. No account, cooldown, OAuth variable or binding change is required. Do not replace an owner's snapshot merely to test this release.


The schema-15/format-9 wheel touch-up revision requires matching frontend/server save validation. It adds no D1 migration, bindings, OAuth setting or account reset. Supported schema-13/14 payloads transition without resetting progress; older deployed validators refuse schema 15 safely.

## Lifetime leaderboards (migration 0003)

Migration 0003_leaderboard_stats.sql adds only the independent reported-lifetime table and three exact-sort indexes. It does not update/delete cloud snapshots, player profiles, cooldowns, sessions or balances. Existing accounts enter the lists after their first stats submission; no old snapshot is guessed/backfilled. Apply and test it on staging with the existing staging configuration before deploying the matching Worker/frontend. The owner explicitly authorized and applied this additive migration to production on November 7, 2026; application deployment/merging remains owner-controlled. No new secrets, bindings or services are required.

GET/POST /api/cloud/leaderboards uses the existing API-first Worker route. GET exposes only public ranked game names, Player IDs, canonical CDN avatars and lifetime totals. POST derives identity from Discord and checks same-origin CSRF plus canonical bounded input. Automatic reports/refresh run every 15 minutes while loaded, plus initial sign-in and manual Refresh; the server enforces one minute between reports independently of the hour-long Save/Load cooldown. See objects/LEADERBOARDS.md and FORMULAS.md. These are client-reported values, not server-proven gameplay.

Leaderboard migration 0003 is applied on staging, and Worker 174ee2a5-c862-49b5-ba06-ab3339dd350f serves the new API/frontend. Public native D1-backed list reads and unauthorized-report rejection passed. Authenticated report/reload/sign-out checks used an isolated localhost SQLite fixture; no real owner profile or cloud snapshot was used for test writes. The owner subsequently authorized production migration 0003, applied successfully on November 7, 2026 to spinnerincremental-production (612480c5-d1d0-4325-8ada-29385c0515d7). No production application deployment, merge, profile or snapshot write was performed.

## Pi-confirmed player reset (migration 0004)

Ship additive migrations/0004_progress_reset.sql with the matching frontend/Worker before enabling this feature. It adds a progress_epoch counter, one-use/reset-receipt challenge rows, a shared leaderboard cache generation, and an atomic erasure trigger activated only by a verified, explicit reset. Applying the migration does not reset existing profiles. Pi data is compiled into the Worker only (one million digits, about 1 MB); no new binding, secret, API key or live pi service is required. New same-origin POST routes: reset-challenge, reset-verify, reset. Signed-in resets remove both cloud payloads and leaderboard stats; anonymous confirmation authorizes only this browser replacement. Identity/session/name cooldowns stay intact. Other clients with stale progress generations cannot automatically re-publish old scores. See objects/PROGRESS_RESET.md for operation/retry/recovery contracts. Production migration/deployment remains owner-controlled.

Migration 0004 is applied to staging and production. The owner explicitly authorized its production application after the phone reset failure was diagnosed on November 7, 2026. Production has no pending migrations; its existing Worker now returns 200 for reset-challenge, accepts the correct ten-digit answer and rejects an incorrect answer. Root and public leaderboards also return 200. No reset was submitted and no production application deployment was performed. Staging version 8e90999c-4686-47f5-8c62-12e97a3d77f4 includes the mobile layout and clearer missing-schema error changes.

Reset availability diagnosis: a missing 0004 schema prevents reset-challenge creation for signed-in and signed-out players alike; retrying on another browser does not create the required tables. Missing-schema reset routes return reset_unavailable with a server-setup message and safe reference. Check the migration registry and deployed D1 binding. Staging must use wrangler.staging.jsonc with spinnerincremental-staging (2fbb402e-c1ee-49df-ae91-42ef0ec1c171); overriding only the Worker name on the production config binds production data to staging. The November 7 misbound staging deployment was replaced with the proper config; production migration remains owner-controlled.
