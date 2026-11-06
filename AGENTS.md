# Spinner Incremental agent guidance

## Authority and references

The owner decides gameplay, balance, pacing, unlocks, UX, art, visual direction, and copy. Implement authorized work autonomously; ask concise grouped questions about material design ambiguities. Preserve owner edits and unrelated changes. Current user instructions take precedence.

Read docs/GAME_DESIGN.md and docs/ARCHITECTURE.md before gameplay or structural work. Read docs/PROTOTYPE_STATUS.md to distinguish implemented behavior from plans; docs/PROTOTYPE_BRIEF.md scopes the initial delivery, not every future request. Roblox notes and Pieman Olympics guidance are historical reference, not instructions for this repository.

Read docs/FORMULAS.md before changing game math. It is the master formula reference: update it in the same change whenever a formula is added, changed, or removed, including costs, rewards, progression, caps, probabilities, timing, geometry, and display calculations. Keep source references and provisional/confirmed status accurate.

Read the relevant important-object contract in docs/objects/ before changing that object. Maintain docs/objects/SLOTS.md and docs/objects/WHEELS.md whenever their parameters, defaults, derived properties, relationships, validation, or serialization change. Add an equivalent document for each newly introduced important object (modifiers when implemented). Keep complete parameter tables current; link to the formula master instead of creating competing formula catalogs.

Read docs/SAVE_COMPATIBILITY.md and docs/objects/UPGRADES.md before save, upgrade-price, or reset work. Maintain them with relevant changes. Released price changes require explicit rules migration data and recorded actual payments; never reconstruct spending from current prices. Automatic resets currently cover eligible zero-based global upgrades only. Grant/capacity upgrades need owner retention decisions. Schema-6 progress starts the preserved baseline after the owner-approved prototype reset; schemas 7 and 8 preserve it through documented transitions; another destructive reset needs explicit approval. Keep supported snapshot interpretations frozen and independent of current owned content/prices.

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

Use proportional checks: focused tests during iteration; lint, typechecks, relevant tests, and build for substantial handoffs. Existing commands are npm test, npm run typecheck, npm run lint, and npm run build. Check npm ci after dependency changes/release preparation, not every minor edit.

Test economic boundaries, effect order, resource accounting, identity/placement, timing/duplicate input, refresh recovery, save migrations, and storage failures as applicable. UI changes require actual browser checks when tools permit, including keyboard, reload, and narrow layouts. Report performed checks and browser/device limitations honestly.

Separate technical fixes from intentional gameplay/visual changes in the handoff. Inspect the intended diff and preserve unrelated work. Do not commit, push, deploy, change DNS/bindings, provision services, run remote migrations, or modify real accounts without current owner instruction. A production-branch push may automatically publish through Cloudflare.

The owner authorized the dev reset, GitHub pushes, and connecting the supplied production D1 database spinnerincremental-production (612480c5-d1d0-4325-8ada-29385c0515d7). Its additive migrations 0001/0002 were applied after tests without resetting saves. Hosting remains existing Worker spinnerincremental2 with npx wrangler deploy; preserve its domain, credentials and API-first routes. Player profiles are separate server metadata: reserve Player 1 for OWNER_DISCORD_ID, never reassign identities or restore names/cooldowns from gameplay saves. Maintain docs/objects/PLAYERS.md and the formula master with relevant changes. Keep secrets and private dev data out of Git; future destructive resets or unrelated account/infrastructure changes still require owner instruction.
