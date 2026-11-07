Your favorite spinner incremental game :)

## Run locally

Tested with Node 24 and npm:

```powershell
cd D:\Projects\SpinnerIncremental2
npm ci
npm run dev
```

Open **http://127.0.0.1:5173/**. On Play, click a noninteractive area or press Space/Enter. Controls, dragging, text selection, and other screens do not start spins.

- **Inventory:** inspect/filter owned Slots and Wheels by owned quality/purity, comparison condition, type/subtype and availability, upgrade individual levels or Buy Max, scrap unequipped items for Scraps, and navigate to their Build position with Equip/Equipped.
- **Build:** unlock it with Another one? for 25 pies in Upgrades → Wheels. Choose Wheels, select the granted inactive support, and Add Support. Slot replacement/removal is free; inactive wheels retain mounted slots. Multipliers! costs 150 pies and grants the blue second support. Additional Wheel Slot increases active support capacity up to six.
- **Upgrades:** Slots/Wheels global upgrades with Buy 1/10/100/Max and saved Hide Maxed (On by default). Costs sum consecutive levels. Completed one-time unlocks never grant twice.
- **Glossary:** entity parameters, currencies, and calculations, with support/build details revealed by their unlocks.
- **Slotcha:** unlock with Spinning for Slots (10,000 pies), then Purchase Slot for four sequential three-second rolls: type, quality, purity, base value, each followed by a one-second landing hold. New slots receive weighted random colors and generated names. Rolls are explicitly free with no cooldown during testing.
- **Automatic:** Infinite Energy Glitch (10,000 rotations) reveals Manual/Automatic at the bottom right. Starts Manual; Automatic runs across tabs with a one-second gap after each saved result, without offline catch-up.
- **Settings:** reduced motion, per-wheel result boxes, new-item notifications, and saved Standard/Scientific/Letters/Silly number display. Selecting each new item clears its own Inventory/Build source dot; parent dots persist until all sources are seen.

Individual wheels begin at Level 0 / ×1. Resource wheels scale by `2^level`; Support wheels by `1.4^level`. The first individual wheel level costs 300 rotations at current base/quality/purity 1, retaining ×100 after flooring. Global upgrades begin at 0. Fresh games start with no supports. Higher-tier slots use a manual Prestige purchase at each 100-level boundary; Buy Max stops before it. Wheels remain uncapped without prestige. Tier acquisition remains undefined; higher-tier prestige is verified through isolated fixtures. Owned slots/wheels have quality and purity 1..20, currently default 1; intrinsic values, derived capacity and prices follow FORMULAS.md. Slotcha now rolls quality/purity 1..5 and owned base values; Tier 1 remains the default; older owned names/colors stay unchanged. Clear Notifications clears unread items for the current Inventory or Build screen.

## Local-only tools

On this working copy, npm run dev loads the Git-ignored .local-dev/ panel on loopback. It includes Exact Balances, a currency/amount/Set Balance editor, text/file save transfer, and a two-click Reset Progress control. Reset archives the previous local checkpoints and starts fresh without touching cloud data. Slotcha also shows a private Simulate 100 Slots button, requiring room for the full batch and no pending spins. It uses the same generator and atomically archives/replaces local checkpoints. None of these private controls ships in production or clean Git checkouts.

## Checks and production preview

```powershell
npm test
npm run typecheck
npm run lint
npm run build
npm run preview
```

Production preview: **http://127.0.0.1:4173/**. Both ports are fixed. Different ports, hostnames, and browser profiles have separate saves. Output is `dist`.

Gameplay and IndexedDB saves run locally, without per-spin network traffic. Schema 12 / encoding 1 uses compact JSON, canonical [mantissaString, exponentNumber] amounts, short owned fields, and permanent six-digit global upgrade IDs. Existing verbose schema-6/7 and compact schema-8/9/10/11 saves migrate without resetting progress; both checkpoints convert atomically with originals retained. The approved capacity transition keeps fitting mounted slots in position order and returns overflow to inventory without losing stats. Accepted spins keep frozen inputs/totals and settle once. Completed-spin explanations remain available only until refresh, without losing earned balances or counters. Released price refunds still use recorded payments and explicit rules migrations. Unknown/newer saves are protected; storage failures pause play. See [Save Schema](docs/SAVE_SCHEMA.md), [Save Compatibility](docs/SAVE_COMPATIBILITY.md) and [Upgrade Contract](docs/objects/UPGRADES.md).

The expanded breakdown stays open and updates after each spin. Both views traverse the actual reward tree, using stable term IDs and explicit parentheses; only complete subtrees collapse, and independent flats/scales are not regrouped. Runtime start/stop disposes timers, listeners, channels, and lock requests, with HMR cleanup guarded against stale callbacks.

Catalog validation runs once before loading progress and in automated tests. Missing/invalid prices disable purchases; free levels require an explicit declaration. Rejected actions show dismissible feedback. Storage failures, changed save revisions, and internal game/configuration failures have distinct paused states; none implies cheating.

Shared presentation formatting keeps compact balances/prices consistent, with central currency names and honest nonzero fractions. Use balance/calculation titles for unrounded amounts and Exact Cost on rounded quotes. Exact Balances is now local-dev-only. Breakdown operands use six significant digits below one million and three from it; final totals round to whole quantities from 1. Play sector labels round from 100. Compact upgrade factors aggregate while details retain their original terms. Build navigation stays visible at the bottom while its content scrolls. Display options do not affect arithmetic or saves. See [Formatting Contract](docs/FORMATTING.md) for the pure API and future notation boundary.

See [Formulas](docs/FORMULAS.md), [Slot Object](docs/objects/SLOTS.md), and [Wheel Object](docs/objects/WHEELS.md) for maintained math/parameter references. See [Prototype Status](docs/PROTOTYPE_STATUS.md) for verification, provisional rules, and limitations; [Game Design](docs/GAME_DESIGN.md) for gameplay decisions; and [Architecture](docs/ARCHITECTURE.md) for implementation contracts. No online services or deployment are required.

## Cloud progress

Settings now contains Discord sign-in, a persistent Player ID/name/avatar and a unique-name editor with a rolling 24-hour limit. Player 1 is reserved for the configured owner; other players receive increasing IDs. The supplied production D1 binding and additive migrations are connected. The sidebar retains explicit Cloud Save / Cloud Load with its unchanged shared one-hour cooldown. Profile metadata is separate from gameplay saves and resets. See [Cloud Setup](docs/CLOUD_SETUP.md) and [Player Contract](docs/objects/PLAYERS.md).

For local Workers/D1: npm run cloud:db:local, npm run build, npm run cloud:dev (port 8788). npm run cloud:build verifies a dry-run Worker bundle without deployment. Node 24 is tested. The existing Git integration builds with npm run build, then runs npx wrangler deploy using wrangler.jsonc for the confirmed Worker spinnerincremental2. The server bundle stays outside static dist assets.

Staging development uses the staging branch and its isolated Worker/D1 configuration. Run npm run cloud:deploy:staging to build/deploy staging; production releases are manual and owner-controlled. See [Cloud setup](docs/CLOUD_SETUP.md) for staging Git integration, migrations and Discord redirect settings.

Scraps: slot disposal earns its derived capacity; inactive wheel disposal earns half maximum capacity, returning mounted slots intact. Equipped items cannot be scrapped. Scraps appears beside Pies/Rotations; it currently has no spending content. Existing saves gain zero Scraps without a reset. The private balance editor overwrites one currency and raises its lifetime only if needed for funding consistency; it never ships in production. See [Currency Contract](docs/objects/CURRENCIES.md).
