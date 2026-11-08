Your favorite spinner incremental game :)

## Run locally

Tested with Node 24 and npm:

```powershell
cd D:\Projects\SpinnerIncremental2
npm ci
npm run dev
```

Open **http://127.0.0.1:5173/**. On Play, click a noninteractive area or press Space/Enter. Controls, dragging, text selection, and other screens do not start spins.

- **Inventory:** inspect/filter owned Slots and Wheels by owned quality/purity, comparison condition, type/subtype and availability, upgrade individual levels or Buy Max, scrap unequipped slots after Slotcha unlocks, and navigate to their Build position with Equip/Equipped.
- **Build:** unlock it with Another one? for 100 pies in Upgrades → Wheels. Choose Wheels, select the granted inactive support, and Add Support. Slot replacement/removal is free; inactive wheels retain mounted slots. Multipliers! costs 150 pies and grants the blue second support. Additional Wheel Slot increases active support capacity up to six.
- **Upgrades:** Slots/Wheels global upgrades with Buy 1/10/100/Max and saved Hide Maxed (On by default). Costs sum consecutive levels. Completed one-time unlocks never grant twice.
- **Glossary:** entity parameters, currencies, and calculations, with support/build details revealed by their unlocks.
- **Leaderboards:** unlock with Slotcha; three simple top-100 lists show Discord-linked players’ reported lifetime pies, rotations and scraps. Initial sign-in, automatic 15-minute updates, and manual Refresh publish stats separately from cloud saves. Refresh waits one minute. See [Leaderboard Contract](docs/objects/LEADERBOARDS.md).
- **Slotcha:** unlock with Spinning for Slots (10,000 pies), receiving four introductory T1/Q1/P1 slots, then Purchase Slot for four sequential three-second rolls: type, quality, purity, base value, each followed by a one-second landing hold. New results receive weighted random colors and generated names. Claim adds the result to inventory; Reroll? replaces the unclaimed result through all four stages for 1/2/4/8/... Scraps per purchase. Refresh preserves the choice. The first roll is Free; then 1000/1100/1300/1600… rotations. Testing cooldown remains disabled.
- **Automatic:** Infinite Energy Glitch (10,000 rotations) reveals Manual/Automatic at the bottom right. Starts Manual; Automatic runs across tabs with a one-second gap after each saved result, without offline catch-up.
- **Settings:** confirmed GUI scale (85% default; 50–125% slider for landscape desktop viewports≥1280×720), Hide Quest Highlights, reduced motion, per-wheel result boxes, new-item notifications, and saved Standard/Scientific/Letters/Silly number display. Selecting each new item clears its own Inventory/Build source dot; parent dots persist until all sources are seen.

Individual wheels begin at Level 0 / ×1. Maximum capacity adds 1,1,2,2,3,3,… with successive levels; position count stays fixed. Initial supports have 5/6 positions and base capacity 5/6, retaining one granted slot each. Resource wheels scale pies by `2^level`; non-pies use the true factor `1 + 0.5 × level`, with all other applicable factors combined inside `1 + log10(M)`. Support wheels retain raw `1.4^level` inside the non-pie factor product. The first individual wheel level costs 300 rotations at current base/quality/purity 1, retaining ×100 after flooring. Global upgrades begin at 0. Fresh games start with no supports. Higher-tier slots use a manual Prestige purchase at each 100-level boundary; Buy Max stops before it. Wheels remain uncapped without prestige. Tier acquisition remains undefined; higher-tier prestige is verified through isolated fixtures. Owned slots/wheels have quality and purity 1..20, currently default 1; intrinsic values, derived capacity and prices follow FORMULAS.md. Slotcha now rolls quality/purity 1..5 and owned base values; Tier 1 remains the default; older owned names/colors stay unchanged. Clear Notifications clears unread items for the current Inventory or Build screen.

## Local-only tools

On this working copy, npm run dev loads the Git-ignored .local-dev/ panel on loopback. It includes Exact Balances, a currency/amount/Set Balance editor, text/file save transfer, and a two-click Reset Progress control. Reset archives the previous local checkpoints and starts fresh without touching cloud data. Slotcha also shows a private Simulate 100 Slots button, requiring room for the full batch and no pending spins or unclaimed result. It uses the same generator and atomically archives/replaces local checkpoints. None of these private controls ships in production or clean Git checkouts.

## Checks and production preview

```powershell
npm test
npm run typecheck
npm run lint
npm run build
npm run preview
```

Production preview: **http://127.0.0.1:4173/**. Both ports are fixed. Different ports, hostnames, and browser profiles have separate saves. Output is `dist`.

Gameplay and IndexedDB saves run locally without per-spin network traffic. Schema 19 / encoding 1 keeps compact JSON, canonical amount tuples and permanent six-digit upgrade IDs. The owner approved resetting prior development gameplay for this guide/balance update: normal startup archives recognized pre-13 current/backup records before one atomic fresh start, while protecting unknown newer data. Schema-13 progress now transitions without a reset: supports expand with empty positions, current levels gain capacity, old wheel payments and accepted payouts stay frozen, and combo histories/new upgrades start at zero. Current pending spins save frozen outcomes and settle once; completed explanations remain session-only. Future released price changes still use recorded actual spending and explicit rules migrations. See [Save Schema](docs/SAVE_SCHEMA.md) and [Compatibility](docs/SAVE_COMPATIBILITY.md).

The expanded breakdown stays open and updates after each spin. Both views traverse the actual reward tree, using stable term IDs and explicit parentheses; only complete subtrees collapse, and independent flats/scales are not regrouped. Runtime start/stop disposes timers, listeners, channels, and lock requests, with HMR cleanup guarded against stale callbacks.

Local recovery keeps the previous save plus two older checkpoints spaced five minutes apart. A known legacy support-layout error offers Repair Support Wheel Layout without resetting progress; originals are archived before replacement. Private save tools remain available on error screens for raw diagnostic export, validated import and confirmed reset.

Catalog validation runs once before loading progress and in automated tests. Missing/invalid prices disable purchases; free levels require an explicit declaration. Rejected actions show dismissible feedback. Storage failures, changed save revisions, and internal game/configuration failures have distinct paused states; none implies cheating.

Shared presentation formatting keeps compact balances/prices consistent, with central currency names and honest nonzero fractions. Use balance/calculation titles for unrounded amounts and Exact Cost on rounded quotes. Exact Balances is now local-dev-only. Breakdown operands use six significant digits below one million and three from it; final totals round to whole quantities from 1. Build/Play wheel labels and Play results round above 99 to whole values, above 9 to tenths, otherwise three significant figures. Compact upgrade factors aggregate while details retain their original terms. Build navigation stays visible at the bottom while its content scrolls. Display options do not affect arithmetic or saves. See [Formatting Contract](docs/FORMATTING.md) for the pure API and future notation boundary.

See [Formulas](docs/FORMULAS.md), [Slot Object](docs/objects/SLOTS.md), and [Wheel Object](docs/objects/WHEELS.md) for maintained math/parameter references. See [Prototype Status](docs/PROTOTYPE_STATUS.md) for verification, provisional rules, and limitations; [Game Design](docs/GAME_DESIGN.md) for gameplay decisions; and [Architecture](docs/ARCHITECTURE.md) for implementation contracts. No online services or deployment are required.

## Cloud progress

Settings now contains Discord sign-in, a persistent Player ID/name/avatar and a unique-name editor with a rolling 24-hour limit. Player 1 is reserved for the configured owner; other players receive increasing IDs. The supplied production D1 binding and additive migrations are connected. The sidebar retains explicit Cloud Save / Cloud Load with its unchanged shared one-hour cooldown. Profile metadata is separate from gameplay saves and resets. See [Cloud Setup](docs/CLOUD_SETUP.md) and [Player Contract](docs/objects/PLAYERS.md).

For local Workers/D1: npm run cloud:db:local, npm run build, npm run cloud:dev (port 8788). npm run cloud:build verifies a dry-run Worker bundle without deployment. Node 24 is tested. The existing Git integration builds with npm run build, then runs npx wrangler deploy using wrangler.jsonc for the confirmed Worker spinnerincremental2. The server bundle stays outside static dist assets.

Staging development uses the staging branch and its isolated Worker/D1 configuration. Run npm run cloud:deploy:staging to build/deploy staging; production releases are manual and owner-controlled. See [Cloud setup](docs/CLOUD_SETUP.md) for staging Git integration, migrations and Discord redirect settings.

Scraps: unlocked slot disposal earns its derived capacity. Wheel disposal remains locked pending future wheel acquisition. Equipped items and protected starter/grant items cannot be scrapped. Scraps appears beside Pies/Rotations after its unlock or a positive balance; it currently has no spending content. The private balance editor overwrites one currency and raises its lifetime only if needed for funding consistency; it never ships in production. See [Currency Contract](docs/objects/CURRENCIES.md).

The opening guide begins with only Play and a dismissible welcome popup. Quests unlock tabs/categories in order, then guide Combo Gamer!, filling equipped wheels and automation, ending at End game!!. Green dots mark required quest routes; red dots announce other unseen unlocks. Stats (purple) contains lifetimes, spins, loaded active playtime and offline-inclusive total age. Green quest highlights can be dismissed on upgrade cards even when unaffordable, hidden in Settings, and coexist with red item dots. Quests announces each new step with a dismissible New! notice. Individual/global upgrades work during spins; active build changes wait. Slot Scrap is bottom-left and unlocks with Slotcha; wheel scrapping unlocks permanently after owning four wheels. The pre-13 reset remains a historical owner-approved boundary; schema 13..18 now preserves into19 and archives both raw checkpoints. Discarded imports/cloud loads are refused; an explicit new Cloud Save can replace an old validated cloud payload while retaining it as backup. See [Guide](docs/PROGRESSION_GUIDE.md), [Playtime](docs/objects/PLAYTIME.md) and the updated compatibility policy.

Combo Gamer! appears above 20,000 lifetime pies and costs 100,000 pies. Matching consecutive slot colors builds a per-wheel combo; empty landings/unequipping reset it, while active reordering preserves it. Strongo Combo, Combo Congo and Scaling Combo tune the coefficient/effective cap/exponent. New criticals start at ×2; combo factors scale resource totals after criticals, never travel rotations. Play shows empty unlocked positions and offers Spin Results: Permanent/Brief/Never. All upgrade cards show Currently contributions. See [Combo Contract](docs/objects/COMBOS.md) and [Formulas](docs/FORMULAS.md).


Current combos give ×1.1/×1.2/×1.3 initially; Strongo and Scaling grow matches after the first, with ×1.1 kept flat. Combo Rotations is a one-time 1000-rotation Slots upgrade after Combo Gamer!: each wheel adds its capped combo count as flat rotations. New empty landings cannot be critical. Schema 14→15 preserves progress and already accepted outcomes, adds protected starter/grant metadata, and archives the original pair before migration. Slot sectors now use their own palette colors on Play and Build.


Inventory and Build retain filters, subtab and selected items while navigating during the current session. Build Open follows the last selected list item or wheel position; warm orange marks that source, with the other retained selection yellow. Explicit Open/Equip clears filters only if needed to reveal the target. Reload resets this UI memory. New individual prices use 10^max(0,q+floor(p/2)−2); historical wheel payments retain their saved formula.


Inventory Rename, beside Equip, opens a textbox with Cancel/Confirm. Item names may be duplicated and support Unicode up to the existing save limit; they persist locally/cloud as owned names. Renaming does not change gameplay or already accepted spin explanations.
