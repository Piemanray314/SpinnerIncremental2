# Cloud Progress: Pages, Discord and D1

Cloud progress is implemented as explicit **Cloud Save** and **Cloud Load** actions in the right sidebar. Gameplay and every spin continue to save locally in IndexedDB; there is no per-spin HTTP or backend simulation. The existing Cloudflare Pages Git integration remains the deployment path. No production database, OAuth application, secret, binding, or remote migration was provisioned during implementation.

## Owner setup

1. In Cloudflare, create a D1 database named `spinner-incremental-saves` (or choose another name). Apply [migrations/0001_cloud_saves.sql](../migrations/0001_cloud_saves.sql) to that database. You can execute that file's SQL in the database console. Alternatively, after `npx wrangler login`, run this **deliberate remote command yourself**:

   ```powershell
   npx wrangler d1 execute spinner-incremental-saves --remote --file migrations/0001_cloud_saves.sql
   ```

   Do not add `--config wrangler.local.jsonc` to a remote command: that configuration identifies a disposable local database only.

2. In the existing **Pages project → Settings → Bindings**, add a **D1 database** binding named **`SPINNER_DB`**, pointing to this database. Configure the Production environment. Do not bind preview deployments to production player data.

3. Create an application in the [Discord Developer Portal](https://discord.com/developers/applications). Under OAuth2, register this exact redirect URL:

   ```text
   https://spinner.piemanray314.com/api/cloud/callback
   ```

   Only the `identify` scope is requested. No bot, email, guild, or message permissions are needed.

4. In the Pages project's Production **Variables and Secrets**, configure:

   | Variable | Value |
   | --- | --- |
   | `CLOUD_ORIGIN` | `https://spinner.piemanray314.com` (exact origin, no trailing slash) |
   | `DISCORD_CLIENT_ID` | Application's client ID |
   | `DISCORD_CLIENT_SECRET` | Application's client secret, stored as a Cloudflare secret |
   | `OWNER_DISCORD_ID` | Optional: your numeric Discord user ID, for the approved cooldown exemption |

   These are server variables, never `VITE_*` variables. Keep secrets in Cloudflare or ignored `.dev.vars`, not source or chat. The exemption checks the authenticated Discord ID on the server, not an uploaded name, save field, or browser flag.

5. Keep the Pages root at this repository, build command **`npm run build`**, output **`dist`**, and Node **24** (22+ is required by the pinned Wrangler development tool). Set the Pages Functions compatibility date to **2026-11-06** (the locally verified date); no Node compatibility flag is needed by the backend. The build bundles `functions/` into **`dist/_worker.js`** for Pages advanced mode, so an artifact-only deployment includes the API. No separate Worker project or alternative deployment is needed. Redeploy the existing Pages project after bindings/secrets are configured. The requested Git push can trigger its existing automatic deployment, but that deployment alone cannot create your database or credentials.

6. Visit the configured game origin, sign in with Discord, and test Cloud Save. Your configured owner ID can test Load immediately. Other players share a one-hour cooldown across both actions. Sign-in itself neither uploads nor replaces progress. Until configuration is complete, the panel says cloud saving is not configured and local play remains available.

Leave preview OAuth/D1 settings unset unless deliberately configuring an isolated preview database and matching origin/Discord redirect. Requests from a different origin are refused. No runtime secret is bundled into the browser assets.

Deployment smoke check: `/api/cloud/session` must return JSON (`{"available":false}` before setup), not app HTML. If it returns HTML, confirm the project is Pages and its build command is `npm run build` (not a bare Vite build) with output `dist`. The generated worker is part of that artifact; D1 bindings alone cannot fix a static-only deployment. Static assets fall back through the generated worker's ASSETS service; `_routes.json` limits function invocation to the cloud API paths.

Official references: [Pages D1 bindings](https://developers.cloudflare.com/pages/functions/bindings/#d1-databases), [Pages Git integration](https://developers.cloudflare.com/pages/configuration/git-integration/), [Discord OAuth2](https://docs.discord.com/developers/topics/oauth2).

## Save and recovery contract

- Identity is the stable Discord account ID verified through the authorization-code flow and `/users/@me`. Server-issued opaque sessions last seven days. Cookies are HttpOnly/SameSite=Lax and Secure/`__Host-` on HTTPS; only token hashes are stored in D1. OAuth state expires after ten minutes. Discord access/refresh tokens are not persisted or returned to the game.
- Same-origin POSTs require an Origin match and the custom request header; there is no public cross-origin save API. Fixed configured callback/return addresses prevent user-controlled redirects. SQL values are bound parameters. Error responses do not contain secrets, OAuth codes or snapshots.
- Each account has one current compact JSON snapshot and one previous snapshot. No recursive calculation trees or completed-spin history are added. `version:8, encoding:1` and supported schema-6/7 inputs use the existing canonical codec, frozen pending interpretation, numeric/ownership checks, and rules migrations. Unknown newer or malformed stored current/backup data blocks overwriting rather than resetting it. The current implementation does not offer automatic cloud-backup recovery; an administrator must preserve/inspect those records.
- Uploads are bounded at **256 KiB** of canonical UTF-8 JSON, with a 4 KiB request-envelope allowance. This is a cloud storage/request guard, not an economic or progression cap. The local dev import limit remains 8 MiB. Two bounded snapshots fit comfortably below D1's documented row limit. The transport is compact uncompressed JSON; future transport compression can be separately versioned.
- Explicit expected cloud revisions prevent stale devices from overwriting newer snapshots. Each accepted Save atomically rotates the previous payload into backup, writes the new payload, increments cloud revision, and consumes the shared cooldown in one conditional SQL update. Load validates the existing snapshot, then atomically claims cooldown against that same cloud revision. Failed validation/conflicts/failed database statements do not consume cooldown.
- The most recent request ID/kind/input digest/expected revision supports idempotent retries. Retry Save uses its **original captured snapshot**, not later local progress. A repeated accepted request returns the same current result without incrementing revision/cooldown again; reused IDs with changed inputs are refused. This is a bounded last-operation receipt, not an unbounded ledger. A subsequent different operation supersedes it.
- A response can be lost after the server commits. Keep the panel open and use Retry to reuse that operation ID. Reloading, signing out or refreshing cloud status discards the browser's in-memory attempt; server cooldown may already apply. No success is claimed from a timeout. This does not delete either cloud snapshot. There is no durable cross-reload request outbox yet.
- Cloud Load requires confirmation, stops/drains the local runtime, obtains the existing exclusive Web Lock, rechecks local write revision, archives the original current/backup pair at **`pre-cloud-load`**, and atomically replaces both checkpoints. It restores balances/lifetimes/ownership/spending and accepted outcomes, never merges them or counts restoration as earnings. Pending results settle once under the normal interpreter. Invalid local backups, competing tabs, cancellation and failed writes preserve original checkpoints. An obsolete operation cannot restart a disposed runtime; late IndexedDB opens are closed.
- Cloud failure leaves local gameplay independent. Nothing here proves honest play, submits cheating reports, or implements permanent account flags, leaderboards, offline spins, account prestige, or automatic synchronization. Signing out keeps local progress. Local progress is not automatically partitioned/reset by Discord account; Save/Load are explicit choices.
- Cloud Load currently requires a readable, supported local checkpoint pair and active-tab control. It refuses to overwrite malformed/newer local records; it is not a repair UI for corrupt IndexedDB. A fresh browser with a valid fresh local checkpoint can load supported cloud progress normally. Backup administration, account deletion/retention tools and automatic cross-device synchronization remain future work.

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

Local Pages runs at `http://127.0.0.1:8788`. The ordinary Vite server remains `http://127.0.0.1:5173` and has no Pages API. `wrangler.local.jsonc` is only for local D1 migration commands; Pages dev uses equivalent CLI binding flags because Pages does not accept custom config paths. No root Wrangler deployment configuration overrides the owner's dashboard bindings.

For actual local Discord sign-in, add that local callback URL to the Discord application and put the matching `CLOUD_ORIGIN`, client ID and secret in **ignored `.dev.vars`**. Without these, local cloud controls stay unconfigured. Local Wrangler databases and function build output are ignored. Do not use production credentials/data to run synthetic fixtures.

Tests execute the shipped migration/conditional SQL against real SQLite and verify OAuth responses with a stubbed Discord provider. A disposable Wrangler/workerd D1 instance additionally verified HTTP static serving, authenticated session status, save, idempotent retry, cooldown and preserved three-wheel pending load. Real Discord consent/login and production binding were not exercised without owner setup; browser UI automation was unavailable in this session.

## Dev reset

The Git-ignored local dev panel has **Reset Progress → Confirm Local Reset**. Only that second click invokes a fresh-state replacement through the existing stopped-runtime, lock, revision and atomic archived-import path. It resets the entire local game snapshot, including presentation preferences; slots start at 1 and wheels at 0. The previous pair remains at `pre-local-dev-import`. It neither deletes the database nor calls/deletes D1, logs out Discord, or creates a gameplay prestige. The implementation/tests remain under `.local-dev/` and are absent from production and clean Git checkouts, matching the owner's dev-only policy.
