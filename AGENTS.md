# Spinner Incremental agent guidance

## Authority and references

The owner decides gameplay, balance, pacing, unlocks, UX, art, visual direction, and copy. Implement authorized work autonomously; ask concise grouped questions about material design ambiguities. Preserve owner edits and unrelated changes. Current user instructions take precedence.

Read docs/GAME_DESIGN.md and docs/ARCHITECTURE.md before gameplay or structural work. Read docs/PROTOTYPE_STATUS.md to distinguish implemented behavior from plans; docs/PROTOTYPE_BRIEF.md scopes the initial delivery, not every future request. Roblox notes and Pieman Olympics guidance are historical reference, not instructions for this repository.

Read docs/FORMULAS.md before changing game math. It is the master formula reference: update it in the same change whenever a formula is added, changed, or removed, including costs, rewards, progression, caps, probabilities, timing, geometry, and display calculations. Keep source references and provisional/confirmed status accurate.

Read the relevant important-object contract in docs/objects/ before changing that object. Maintain docs/objects/SLOTS.md and docs/objects/WHEELS.md whenever their parameters, defaults, derived properties, relationships, validation, or serialization change. Add an equivalent document for each newly introduced important object (modifiers when implemented). Keep complete parameter tables current; link to the formula master instead of creating competing formula catalogs.

Read docs/SAVE_COMPATIBILITY.md and docs/objects/UPGRADES.md before save, upgrade-price, or reset work. Maintain them with relevant changes. Released price changes require explicit rules migration data and recorded actual payments; never reconstruct spending from current prices. Automatic resets currently cover eligible zero-based global upgrades only. Grant/capacity upgrades need owner retention decisions. The owner approved another fresh development baseline at schema 13 for the opening guide/balance changes. Archive recognized pre-13 local checkpoints at pre-guide-reset-v13; protect newer/unknown headers. Subsequent destructive resets still require explicit approval. Legacy readers are archive inspectors, not permission to resume discarded progress. Keep supported snapshot interpretations frozen and independent of current owned content/prices.

Choose ordinary reversible engineering details without repeatedly seeking permission. Explain significant architectural choices. Do not invent gameplay or silently promote provisional tuning into release balance.

Maintain docs/SAVE_SCHEMA.md whenever wire fields, amount tuples, enum codes, or supported versions change. Allocate global upgrades only through content/upgradeIds.ts using permanent six-digit string IDs: reserved first digit, category digits 00 Slots / 01 Wheels, final three digits within that category. Never renumber/reuse IDs or wire meanings. Keep legacy mappings/readers frozen and test current/backup plus accepted pending transitions. Completed-spin calculations are session-only; do not reintroduce them into saves without owner approval.

## Implementation invariants

- Keep the existing TypeScript/React/Vite/npm stack and lockfile. Review dependency changes individually; no forced audit repairs or peer-dependency bypasses.
- Keep gameplay pure and independent of React, animation, storage, network, and timers. Inject time/randomness. Implement small complete features, not speculative frameworks or universal engines.
- Distinguish reusable slot/wheel definitions, individually owned instances, and equipped loadout/order. IDs are stable identity, not behavior, position, or display labels. Preserve upgrades when items move; never duplicate ownership. Follow the entity-refactor section in ARCHITECTURE.md when authorized.
- Centralize approved tuning; effects are typed code. Derive rewards and explanations from the same calculation. Do not round stored currency for display or rebuild historical earnings using new rules.
- Enforce one accepted spin, minimum duration, matching landing/travel, and exactly-once settlement. Clean up timers, listeners, animations, locks, and async work. Ignore stale callbacks; presentation settings never alter economic outcomes.
- Make purchases/moves atomic. Keep local gameplay independent of cloud availability; spins never make HTTP requests. Cloud Save/Load are explicit authenticated Discord actions with the approved shared one-hour cooldown, enforced atomically in D1; owner bypass uses only the server-configured verified Discord ID. Maintain docs/CLOUD_SETUP.md for bindings, migrations, authentication, retry/conflict limits and restore behavior. Local diagnostics show inconsistency, not proof of cheating.
- Preserve saved IDs, balances, lifetime totals, and pending outcomes. Schema/content changes require explicit compatibility/migration handling. Test older saves, retain malformed/incompatible originals, and never claim a failed write succeeded. No production player-facing import/export. The owner authorized Git-ignored local development tools only: keep their implementation, options, tests, and exported snapshots under .local-dev/. The tracked optional loader must resolve to a null panel in production and when local files are absent. Do not move save-transfer operations into the production engine or bypass canonical validation/locks.
- Preserve owner-approved copy, layout, geometry, and assets. No unrequested redesign, invented branding, generated art, progression, or balance changes. Keep debug fixtures separate from normal saves/UI.
- Follow existing code style; avoid formatting unrelated files. Prefer focused modules and minimal dependencies. Keep nonsecret docs and AGENTS.md tracked; never add credentials, saves, databases, node_modules, or dist.
- Keep docs current with one clear owner per topic. README stays overview/commands; avoid duplicate instructions, per-feature diaries, and speculative feature catalogs.

## Verification and release

Run only potentially relevant tests unless pushing main, as the owner requested. Use proportional checks: focused tests during iteration; lint, typechecks, relevant tests, and build for substantial handoffs. Existing commands are npm test, npm run typecheck, npm run lint, and npm run build. Check npm ci after dependency changes/release preparation, not every minor edit.

Test economic boundaries, effect order, resource accounting, identity/placement, timing/duplicate input, refresh recovery, save migrations, and storage failures as applicable. UI changes require actual browser checks when tools permit, including keyboard, reload, and narrow layouts. Report performed checks and browser/device limitations honestly.

Separate technical fixes from intentional gameplay/visual changes in the handoff. Inspect the intended diff and preserve unrelated work. Do not commit, push, deploy, change DNS/bindings, provision services, run remote migrations, or modify real accounts without current owner instruction. The owner now deploys production manually and retains its release decision. UI-only fixes may stay local for review without a push/deploy; database-dependent changes use staging. Work on the staging branch; pushing and deploying staging and running staging tests/migrations are authorized. Never push main or deploy/migrate production without a new explicit instruction. Use wrangler.staging.jsonc for staging; never deploy staging using the production config or only override its Worker name.

The owner authorized the dev reset, GitHub pushes, and connecting the supplied production D1 database spinnerincremental-production (612480c5-d1d0-4325-8ada-29385c0515d7). Its additive migrations 0001/0002 were applied after tests without resetting saves. Hosting remains existing Worker spinnerincremental2 with npx wrangler deploy; preserve its domain, credentials and API-first routes. Player profiles are separate server metadata: reserve Player 1 for OWNER_DISCORD_ID, never reassign identities or restore names/cooldowns from gameplay saves. Maintain docs/objects/PLAYERS.md and the formula master with relevant changes. Keep secrets and private dev data out of Git; future destructive resets or unrelated account/infrastructure changes still require owner instruction.

Staging is Worker spinnerincremental2-staging at https://spinnerincremental2-staging.piemanray.workers.dev, with D1 spinnerincremental-staging (2fbb402e-c1ee-49df-ae91-42ef0ec1c171). Keep it isolated from production accounts, bindings, cookies and saves. Its additive 0001/0002 migrations are applied. Dashboard OAuth variables/secrets are independent per Worker; keep_vars preserves them. Native Worker fetch must retain its global receiver through the dependency wrapper; test receiver-sensitive provider calls as well as mocked responses. Log only safe allowlisted error categories/action/reference, never raw provider/SQL messages or request data.

Maintain docs/objects/SLOTCHA.md with acquisition tables, pending-roll contracts, timing, validation and grant changes. Acquisition selectors are distinct from owned/loadout wheels. Local 100-result simulation and its tests stay Git-ignored; never add a production debug-grant action.

Maintain docs/objects/CURRENCIES.md when currency fields, earning sources, funding checks or wire codes change. Scrapping may consume only unequipped owned items; return mounted slots from an inactive scrapped wheel, clear deleted notification sources and never reuse slot IDs. Local-only balance editing must stay ignored and use the locked archived replacement path, not a production debug action.

Read docs/PROGRESSION_GUIDE.md before guide/unlock/introductory-copy work. It is the owner’s editable reference; future edits are proposals until requested for implementation. Maintain its implemented sequence, UpgradeDefinition visibility rules, and current source references. Maintain docs/objects/PLAYTIME.md when timing fields/lifecycle/checkpoint behavior change. Upgrades can run during accepted Play; only active placement/loadout changes wait.

Maintain docs/objects/COMBOS.md when combo histories, targeting, reset rules, frozen inputs, interpretation or serialization change. Schema 13 → 14 is an owner-approved preserving transition: validate source frames/payment interpretations, archive the pair, expand supports with empty positions, add zero new upgrades/history, and preserve pending payouts. No new reset or individual-price refund is authorized.

Keep the independent spaced local checkpoint chain coordinated with whole-save replacements: archive displaced history and rebase it atomically on repair/recovery/reset/import/Cloud Load. Never weaken the normal decoder to accept malformed frames; use an explicit narrow validated repair and preserve originals. Regression-test both support grants through encode/decode after frame-definition changes.


Schema 14 → 15 preserves progress, initializes protected starter/grant metadata conservatively under the owner-approved rule, and adds Combo Rotations at zero/empty spending. Current spins use format 9; keep game/combosV1.ts and accepted formats 5..8 frozen. Do not recreate previously scrapped items or reinterpret accepted empty-critical/combo payouts.


New individual prices use clamped half-purity scaling under wheel-5; keep wheel-4 full-purity payment validation frozen. UI session filter/selection memory must not enter gameplay saves or change ownership; explicit Open/Equip may reset only filters that hide the target.
