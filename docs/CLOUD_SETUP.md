# Cloud Progress: Existing Worker, Discord and D1

The confirmed deployment is **Workers Static Assets**, Worker **`spinnerincremental2`**, connected to GitHub with deploy command **`npx wrangler deploy`**. Keep that existing Worker and custom domain. `wrangler.jsonc` now declares `server/worker.ts` as its entrypoint, binds `dist` as ASSETS, preserves dashboard variables, and runs `/api/cloud` paths before SPA fallback. No second service, domain, database or OAuth application was provisioned.

Gameplay continues to save locally in IndexedDB without per-spin network traffic. The right sidebar provides Discord sign-in and explicit Cloud Save / Cloud Load. Cloud controls stay unconfigured until the owner supplies the resources below.

## Owner setup

1. Create a D1 database named **`spinner-incremental-saves`** in Cloudflare. Copy its database ID, or the generated D1 binding snippet. This ID is not a secret; you can send the snippet to the implementer to finish the repository config.

2. Add the database to **`wrangler.jsonc`** using its real ID (or have the implementer do it):

   ```json
   "d1_databases": [{
     "binding": "SPINNER_DB",
     "database_name": "spinner-incremental-saves",
     "database_id": "REPLACE_WITH_THE_REAL_DATABASE_ID",
     "migrations_dir": "migrations"
   }]
   ```

   The shipped config deliberately omits this block until a real database exists. Do not deploy the placeholder or omit the ID to trigger automatic provisioning. The binding must remain in repository configuration: a dashboard-only D1 binding can be removed by later Wrangler deployments. No existing cloud save is created or overwritten by the unconfigured Worker.

3. Apply [migrations/0001_cloud_saves.sql](../migrations/0001_cloud_saves.sql) to that database using its console, or after adding the real binding and running `npx wrangler login`:

   ```powershell
   npx wrangler d1 migrations apply spinner-incremental-saves --remote
   ```

   This is a deliberate remote operation for the owner. Do not use `wrangler.local.jsonc` for it: that configuration identifies a disposable local database only.

4. Create an application in the [Discord Developer Portal](https://discord.com/developers/applications). Register this exact OAuth2 redirect URL:

   ```text
   https://spinner.piemanray314.com/api/cloud/callback
   ```

   Only `identify` is requested. No bot, email, guild or message permissions are needed.

5. In the existing Worker's runtime **Settings → Variables and Secrets**, configure:

   | Variable | Value |
   | --- | --- |
   | `CLOUD_ORIGIN` | `https://spinner.piemanray314.com` (exact origin, no trailing slash) |
   | `DISCORD_CLIENT_ID` | Application's client ID |
   | `DISCORD_CLIENT_SECRET` | Application's client secret, stored as a Cloudflare secret |
   | `OWNER_DISCORD_ID` | Optional: your numeric Discord user ID, for the cooldown exemption |

   These are Worker runtime variables, not `VITE_*` variables or build-only environment values. Secrets stay in Cloudflare/ignored `.dev.vars`, never source or chat. `keep_vars:true` retains dashboard text variables; Wrangler retains secrets. The exemption checks the verified account ID on the server.

6. Keep build command **`npm run build`**, deploy command **`npx wrangler deploy`**, Node **24**, and the existing custom-domain configuration. The config targets the owner-confirmed Worker name. Deploy the updated config after the real binding and runtime variables exist. No new Pages project or Worker is necessary. Use isolated D1/OAuth settings for preview branches; never attach previews to production player data.

Smoke check: `/api/cloud/session` must return JSON (`{"available":false}` before setup). HTML means the API is still reaching SPA/static fallback. After setup it returns available=true with account=null until sign-in. Sign-in itself neither uploads nor replaces local progress. Your configured owner ID can test Save then Load immediately; other players share the approved one-hour cooldown.

Official references: [Worker static assets routing](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/), [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/), [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/), [Discord OAuth2](https://docs.discord.com/developers/topics/oauth2).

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

Tests execute shipped SQL with real SQLite and stub the Discord provider. Disposable workerd/D1 HTTP verification exercises session/save/retry/cooldown/load, pending outcomes and static fallback. Live Discord consent and production D1 still require owner setup; browser UI automation was unavailable. `public/.assetsignore` excludes stray server bundles from static uploads, while the native Worker bundle is built outside `dist`.

## Dev reset

The Git-ignored panel has **Reset Progress → Confirm Local Reset**. The second click invokes a fresh-state replacement through the existing stop/drain, lock, revision and atomic archived-import path. It resets the entire local snapshot including presentation preferences; slots start at 1 and wheels at 0. The previous pair remains at `pre-local-dev-import`. It does not delete the database, touch D1, sign out Discord or implement a prestige. Private implementation/tests remain under `.local-dev/`, absent from production and clean Git checkouts.
