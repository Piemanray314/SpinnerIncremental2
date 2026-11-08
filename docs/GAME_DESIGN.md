# Spinner Incremental — Game Design and Gameplay

Design baseline from the project discussion, November 5, 2026.

## 1. Project identity and direction

- Public name: **Spinner Incremental**. This is the web game the designer considers the real Spinner Incremental; the working folder name distinguishes it from the Roblox game.
- Working directory: `D:\Projects\SpinnerIncremental2`.
- Intended eventual address: `https://spinner.piemanray314.com`.
- Pieman Olympics remains the designer's main project. This is a side project developed over time.
- The designer owns game design, balance, art, visual references, and design direction. Codex implements those decisions.
- Inspiration: the designer's Roblox SpinnerIncremental, Antimatter Dimensions, Revolution Idle, Cookie Clicker, and lessons from Pattern Incremental.
- Primarily a locally saved browser idle game, with modest online services for leaderboards and validation later.
- Wheel and spinner mean the same thing. Additional wheels are called **support wheels**. Alternate activities/worlds are called **dimensions**.

This document records the current web-game discussion. Roblox notes are historical reference, not instructions to copy every mechanic or implement the Roblox architecture. Current explicit decisions supersede those notes. Suggestions and unresolved details below are labeled accordingly. This is a design baseline, not authorization to implement every future feature immediately.

## 2. Core gameplay loop

1. The player initiates a spin, manually at first.
2. The main wheel and all equipped support wheels spin together.
3. Each wheel lands, resolving its slot and applicable effects.
4. Support effects chain with the main wheel and other support wheels according to their rules and order.
5. The game awards currencies and rotations and displays how the result was calculated.
6. The player spends resources on slots, wheels, upgrades, and unlocks, and experiments with builds.
7. Automation, dimensions, and later progression layers expand the loop.

Every spin must take at least **one second**, even at end game. Additional clicks cannot start overlapping spins or bypass this limit. The limit constrains auto-clicker throughput; it does not by itself prevent automated input.

### Starting main wheel

- Four slots, all equal in angular size.
- Clockwise/cyclic values alternate **1, 3, 1, 3 pies**.
- A main-wheel slot contains a set amount of a particular currency. Pies are the opening currency.
- These are base values. Current wheel levels and global upgrades apply separately; Section 15 records the authorized timing, travel, and costs.

## 3. Currencies and statistics

### Pies

Pies are the principal growing currency and replace the ordinary upgrade-currency role of the Roblox concept. They fund wheel improvements, individual slot improvements, additional slots, and related ordinary progression; exact shop contents and prices remain open.

Maintain current spendable pies separately from **lifetime cumulative pies earned**. Prestige may reset current pies, but lifetime earned pies persist. Spending is not negative lifetime earning. Loading a save must not earn the same pies again. Prestige rewards or other special grants need explicit definitions of whether they count toward lifetime pies.

### Rotations

Rotations are a **spendable currency**, earned from the actual angular travel of wheels, not simply from the number of spin actions.

The Roblox prototype reference formula was:

`rotations earned = total travel degrees / 360 * rotation reward multiplier`

Fractional rotations are supported by that reference. The web game retains actual-travel-based earning, with final aggregation and modifier rules to be specified. More revolutions within a fixed spin duration can increase rotations without breaking the one-second floor.

Current rotation purchases are individual wheel levels, Economic Boom, and Power Wheels; see Section 15.

### Shards and later currencies

Shards occupy a higher-value progression role: obtaining/unlocking wheels, dimensions or progression stages, challenges, and other larger features. Calling them premium does not establish them as a paid currency.

Later currencies can support stronger systems, but their names and mechanics are deferred.

## 4. Main wheel, support wheels, and chaining

The main wheel is the central reward generator. Smaller support wheels appear beneath it, generally with fewer slots.

Support wheels may:

- Award a flat amount of a currency.
- Multiply the main wheel or other eligible results.
- Expand awarded slots, such as also awarding slots within 10 degrees of the landing position.
- Apply other triggers, buffs, conditions, and interactions introduced through design.

Support wheels can be rearranged, and their order can change the calculation. Effects can stack across support wheels and the main wheel. Exact targeting and execution rules must be defined per effect; not every effect necessarily modifies every wheel or every currency.

The calculation must use explicit grouping. A historical left-to-right evaluation convention is not sufficient by itself to define every future effect. An expression displayed to the player must match the actual execution order, including global effects.

Unresolved interaction details include repeated triggers, overlapping angle effects, whether a slot can pay more than once, reroll limits, and which wheels an effect can target. These should be decided when the relevant effect is introduced.

## 5. Building wheels and owning slots

Players own **individual slots**. Unlocking a type does not automatically establish unlimited copies.

Wheel builds can be edited freely. Experimentation should not require destroying slots or paying an irreversible insertion cost. Rebuilding is constrained by:

- Wheel frames the player owns or can use.
- Wheel-specific constraints and capacity.
- Available slot positions and compatibility rules.
- Individually owned slots and their unlocks/upgrades.

The Roblox restriction on permanent slot insertion is explicitly discarded.

Upgrades can target:

1. One individual slot.
2. A group selected by a trait, such as a color, all pie slots, or slots with landing chance below 5%.
3. A wheel, improving the slots equipped within it.

Keep individual progression distinct from group and wheel bonuses so rebuilding does not accidentally duplicate or erase upgrades.

### Systems of continuing interest

Capacity budgets, basic critical hits, and slot tier metadata now have the explicit rules in Section 15. Color synergies remain future options. Quality/purity parameters and their formulas are confirmed in Section 15; Slotcha acquisition is now defined below. They are not all required in the first prototype. **Tier metadata is now confirmed for slot level caps:** slots default to tier 1, and maximum level is tier × 100. Tier acquisition remains deferred; Slotcha now generates the approved quality/purity ranges.

Historical Roblox formulas, including factorial color bonuses, geometric tier probabilities, and quality multipliers, are not confirmed web-game balance rules.

## 6. Screen layout and feedback

### Center

- Large main wheel.
- Pointer/hand at the top, keeping the landing slot visible.
- Smaller support wheels beneath the main wheel.
- Wheels will be drawn/rendered for the web game; the designer supplies frame art and visual direction.

After each spin, a small temporary text box near each wheel's center shows that wheel's result. Relevant conditions affecting that result also appear there. The text should avoid covering the top landing slot.

A compact, color-coded overall result can appear above the wheels. Each wheel has a consistent identifying color.

### Left sidebar

Navigation for gameplay, upgrades/shop, wheel building, future prestige systems, settings, achievements, and other unlocked features.

Below the navigation buttons, show **Spin breakdown:** with color-coded wheel contributions and an explicit expression. Illustrative syntax:

`X1 + (X2 + X3) * X4 + ...`

A global 10% multiplier should be shown around the entire relevant expression, for example:

`1.1 * (X1 + (X2 + X3) * X4)`

These examples illustrate grouping, not a fixed formula for every build.

As calculations become complex, subexpressions can collapse into a single displayed value. Those values act as small buttons. Selecting one displays its expanded calculation in one shared detail area below. Selecting another replaces the previous expanded detail to save space.

The breakdown should make upgrade effects understandable. Recommendation: generate the reward and its displayed explanation from the same calculation structure so they remain consistent.

### Right sidebar

Profile and currency/level information at the top. Buttons for dimensions and alternate activities beneath. A level display is intended, but the leveling system is not yet defined.

### Glossary/dictionary

Provide descriptions and small illustrations for triggers, buffs, and chain effects. The glossary teaches build interactions; per-spin text explains the result that just occurred.

## 7. Idle, active, automation, and dimensions

The game is designed for idle play while rewarding active engagement. The designer's provisional target is that an active player might finish the available game about **three times faster** than an idle player. This is a balance target, not a fixed universal production multiplier. What counts as active play and the exact rewards remain open.

Main-wheel automatic spinning should unlock relatively early, potentially a few hours into gameplay. The exact timing and automation efficiency remain open.

Dimensions replace the earlier informal names for alternate worlds/stages on the right sidebar. They can be variations on spinner gameplay, sources of unique materials, or automation systems.

Some dimensions generate resources continuously and predictably, approximately linearly, making offline production practical. The planned offline model credits those predictable systems rather than simulating random main-wheel spins while the game is closed.

Offline duration limits, upgrade timing during accrual, and handling long periods without a connection remain open. Production should be settled for elapsed time under the old rate before an upgrade changes the rate, avoiding retroactive application of the new rate.

## 8. Progression, caps, and prestige

Doors and Roblox sector progression are removed.

Progression instead uses soft caps and hard caps in the style of Antimatter Dimensions. A cap may later become automated and break, opening a new phase of resources, features, or automation before the next boundary.

Specific caps should be designed after seeing playable gameplay. Do not invent a complete stage ladder before the first loop can be tested.

Account-wide prestige systems will arrive later and may reset pies and other designated progress while preserving lifetime pie statistics and designated permanent progress. The current slot-only prestige gates are defined in Section 15 and FORMULAS.md; they retain cumulative slot level and do not reset the game. Reset rules, currencies, and rewards remain open. The Roblox Breakthrough/Variance system is reference material, not a confirmed requirement.

## 9. Local saving, future cloud services, and integrity checks

### Current decision

All wheel outcomes, calculations, upgrades, and ordinary saving run locally. No requests per spin, server-generated outcome buffers, or continuous backend simulation. The first prototype needs no server connection.

Automatically save locally. There is no production player-facing raw import/export. Owner-only local development exposes Git-ignored transfer tools and a confirmed Reset Progress control that archives the previous checkpoint pair. Cloud Save and Cloud Load are explicit buttons; local play remains functional without network/configuration.

### Future profiles and cloud saves

Discord sign-in is implemented for the cloud-save boundary. The server authenticates and authorizes using stable Discord account IDs, never supplied usernames. The owner must configure the OAuth application and Workers/D1 bindings as recorded in CLOUD_SETUP.md.

The owner confirmed one shared one-hour server-enforced cooldown across Cloud Save and Cloud Load. Only the server-configured, authenticated owner Discord ID bypasses it. Validation failures/conflicts/failed writes do not consume cooldown. Explicit loads require confirmation and atomically archive/replace local checkpoints; saves retain the previous cloud snapshot. Network responses can be lost after a committed operation; bounded same-request retries are documented in CLOUD_SETUP.md.

Validate malformed/unsupported saves and ownership, not complete gameplay history. Keep raw save data out of ordinary UI. These controls discourage convenient manipulation but cannot stop someone modifying local browser storage or client code.

The leaderboard will later use a custom formula, primarily lifetime cumulative pies. Local progress is not server-proven progress; do not describe it as fully verified.

### Local integrity checks and Rotten pies...

The owner wants conservative, hard logical checks near relevant operations. Examples include current pies exceeding lifetime earned pies when all acquisition sources are accounted for, duplicate slot ownership, duplicate rewards, and rewards inconsistent with recorded calculations.

Explicitly account for legitimate prestige, loading, migration, upgrades, grants, and future resource sources. A local invariant failure proves inconsistency, not cheating intent; bugs and numeric/storage errors can also cause it.

The intended achievement is **Rotten pies...**. A future accepted server flag persists in account metadata independently of saves, and only the owner can remove it. Loading another cloud save must not clear it.

The owner is interested in distinct check identifiers/reporting functions and modest later obfuscation, predetermined rotation checks, or time-based checks to make bypassing everything tedious. This is a deterrence preference, not a security guarantee. Different function names cannot stop interception of network requests, and browser-held encryption does not make the client trustworthy. Do not prioritize obfuscation or custom cryptography in the prototype.

For the first offline prototype, implement conservative validation and internal structured integrity diagnostics with stable check identifiers and context. No real account flagging service exists yet. Do not claim a report was sent or an account permanently flagged. Ordinary schema errors, migrations, background scheduling, clock changes, and storage failures must not automatically become irreversible cheating accusations.

## 10. Future monetization

Monetization is planned much later. Philosophy: players should enjoy the game without paying; purchases are an optional way to support development.

Potential purchases give small boosts relevant to the current progression stage, with their relative importance leveling out over time. Exact products, prices, and implementation are not decided. Even a stage-limited boost can have lasting effects on lifetime totals and progression time, so leaderboard treatment needs a later decision.

Optional rewarded ads can boost **rotations earned**, replacing the earlier spin-time boost idea. This keeps the reward useful at the one-second minimum. The earlier illustrative offer was a 10% boost for 30 minutes, with stored duration stacking to at most two hours; the exact rotation percentage still needs confirmation. Duration stacking does not imply stacking the strength of the boost.

Describe the reward accurately: an earning multiplier need not increase the wheel's animated travel. Keep the unboosted rotation calculation based on actual travel.

A two-hour cap is a balance/abuse-control decision, not a guarantee of ad-network approval. Use an appropriate rewarded-ad integration, with clear disclosure, opt-in, normal play when declined, and delivery of the promised reward. Verify the chosen provider's current policies before implementation.

Policy reference: https://support.google.com/adsense/answer/9121589?hl=en

## 11. Historical reference

Roblox notes folder:

`D:\Roblox Games\SpinnerIncremental\Notes\Spinner Incremental Notes\docs`

Relevant references include:

- `design/Main Overview.md`: original goals, resource roles, rotations from angular travel, automation philosophy.
- `design/Wheel.md`: wheel categories, capacity, customization, quality/tier/crit ideas.
- `design/Slot.md`: slot properties, resource/multiplier/star/negative types, attributes, colors.
- `architecture/Wheel Prototype V1.md`: synchronized wheel activation, spin animation math, fractional rotation rewards.
- `architecture/Main Gameplay Loop.md`: original effect-resolution pipeline.
- `architecture/Wheel Inventory System.md`: individual wheel/slot ownership, ordered loadout, upgrade handling.
- `design/Breakthrough.md`: historical prestige concept.

Energy damage, doors, sectors, permanent slot insertion, Roblox services, and the old two-second floor are not web-game requirements.

## 12. Recommended first playable scope — not a full release commitment

Build enough to inspect and tune the core experience:

- Four-slot starting wheel with 1/3/1/3 pie rewards.
- Synchronized spin lifecycle and one-second minimum.
- Pies and travel-based spendable rotations.
- Individual slot ownership, simple upgrades, and free rebuilding.
- One initial support wheel and rearrangeable support ordering.
- Accurate color-coded calculation display and brief per-wheel results.
- Local saving/loading, with separate current and lifetime pie totals.

Initial spin timing, rotation spending, the first support effect, slot acquisition, and initial shop prices need designer input or explicitly provisional prototype values.

Later add automation, dimensions/offline production, caps, prestige, achievements/glossary expansion, leaderboard validation, and monetization as their designs mature. Tier acquisition and quality can wait.

## 13. Current setup and implementation direction

Vite + React + TypeScript is initialized. ESLint is configured; typescript-eslint was repaired to ^8.72.1 for compatibility with ESLint 9 and TypeScript 6. Preserve the starter, package manager, lockfile, and unrelated user changes. Do not run forced audit fixes or bypass dependency compatibility checks.

Latest verification before this brief: npm ci, npm run lint, and npm run build passed. Seven moderate audit entries traced to a development-only minimatch dependency chain; npm audit --omit=dev reported zero. Evaluate actual advisories instead of blindly forcing updates to reduce a count.

Use TypeScript, React, Vite, SVG wheel rendering, an independent local gameplay engine, and IndexedDB. Optional Workers/D1 now provide manual authenticated cloud saves/loads. Leaderboards, integrity-report services and server-authoritative spins remain deferred.

The owner has Cloudflare and is arranging GitHub integration and the spinner subdomain. Target: https://spinner.piemanray314.com. Preserve any existing hosting configuration; do not create a competing deployment. No domain purchase is needed if the owner controls piemanray314.com.

A dedicated staging server is unnecessary initially. Use local testing and available preview URLs. Preview save-affecting updates before publishing to external players. Future online testing needs isolated data as well as a different URL.

Read ARCHITECTURE.md for implementation boundaries and PROTOTYPE_BRIEF.md for delivery scope. Those documents do not settle unspecified gameplay choices.

## 14. Authorized provisional opening implementation

On November 5, 2026, the owner accepted the grouped prototype recommendations: “These are fine for now. Once everything is in place and working, I'll specify everything more clearly.” This is temporary authorization for the first playable loop, not a change to ownership of design or approval of release balance.

The exact temporary rules, prices, supports, and constraints are recorded in PROTOTYPE_STATUS.md and centralized in `src/content/tuning.ts`. They supersede the corresponding unresolved opening questions only for this prototype. All later progression and the unresolved future choices in this design baseline remain deferred.

## 15. Current gameplay, inventory, building, and GUI rules

Owner decisions from the November 6, 2026 follow-up supersede conflicting opening recommendations above. These rules are implemented for development, with provisional exceptions identified below.

### Entities, levels, and capacity

- Reusable slot/wheel definitions, individually owned instances, and the active loadout are distinct. Both instances store their own display name. Duplicate names are legal; player-facing references use names rather than IDs. Default wheel names are **Basic Wheel** and **Basic Support**.
- Slot and wheel types are **Resource**, **Support**, or **Modifier**. Pies is a currency/resource, not a top-level slot type. Current addition/multiplication supports target the main wheel's resource, not pies specifically.
- Slots begin at Level 1 and Tier 1. Maximum slot level is tier × 100. Resource/addition/multiplication intrinsic growth depends on base, quality, and level under the approved formulas in FORMULAS.md, replacing the former +1/+10% rules.
- Wheels begin at Level 0 and have no gameplay level cap. Resource-wheel scaling is `2^level`; Support-wheel scaling is `1.4^level`. A fresh wheel starts at ×1. Each level also contributes +1 percentage point of Critical Chance.
- Resource gains, percentages, and support multiplier magnitudes receive wheel scaling. Every future modifier needs an explicit scaling decision; ask the owner when introducing one. Default unspecified modifier scaling is no change.
- **Max Slots** and **Max Capacity** are independent properties. Each mounted slot occupies one position and consumes its capacity cost. A wheel can exhaust capacity before filling all positions. Replacement reclaims the outgoing slot cost before checking the incoming total. Placement/removal is free.
- Current starting/granted slot capacity formulas yield 1 at quality/purity 1; provisional frame budgets remain 4 capacity/4 positions for the main frame, and 1 capacity/1 position for support frames.
- Empty positions are legal. Empty main landings start from zero resources; empty supports skip their operation. All active wheels still earn travel rotations and roll criticals.
- Slot moves preserve individual progression. Swapping/removing active wheels preserves their mounted slots. Main wheels cannot be removed; support wheels can be returned to inactive ownership and added again. Active-to-active exchanges require both roles to fit. The support unlocks below grant the first two support wheels; later wheel acquisition remains undefined.

### Individual upgrade costs and purchasing

Formula variable `x` is the **current** level; its price purchases `x → x+1`.

- Slot levels use the approved base/quality/purity price in FORMULAS.md, paid in pies.
- Wheel levels use the approved base/quality/purity price in FORMULAS.md with ×100 after flooring; current first 0→1 costs 300 rotations.
- Remove the repeatable Buy Pie Slot purchase; retain the initial spare. Slotcha uses the four-stage acquisition rules below.
- At each 100-level slot boundary below the tier cap, require a manual Prestige purchase: cost 10000^(current prestige + 1) rotations, advance to the next cumulative level (100→101, 200→201), and retain level effects. Prestige is floor((level - 1)/100); at most tier - 1 prestiges. Buy Max stops at the boundary. Tier 1 ends at 100. Wheels remain uncapped without prestige.
- Global upgrades begin at Level 0. Hard-coded prices are consecutive per-level costs, not cumulative totals.
- Buy 1 / 10 / 100 / Max purchases up to the affordable number of remaining levels, summing consecutive prices in one atomic transaction. Slot and wheel inventory panels provide individual Buy 1 and Buy Max controls.
- Formula costs below one million are floored; larger fractional formula prices retain their precision unless the formula explicitly includes `floor` (as the individual formulas do).
- Future costs may require multiple currencies. If no cost is provided, ask the owner; do not invent one.

### Released price changes and compatibility

Owner-confirmed policy: refund everything actually spent on an upgrade's purchased levels and reset those purchased levels to zero when its price changes across a released rules revision. Track final actual payments per global upgrade and currency atomically with each purchase. Refunds are balance restoration, not new lifetime earnings or wheel rewards.

The owner limited this to zero-based global upgrade records. Slots/wheels keep their separate progression (intrinsic Level 1 / Level 0 respectively). Another one?, Multipliers!, and Additional Wheel Slot resets are blocked until grant/unlock/capacity/loadout retention rules are specified. No granted items are silently removed or capacity exceptions invented.

For the accounting baseline the owner explicitly approved a fresh start: archive prototype schemas 1–5 and begin preserved saves with schema 6 / rules-1. Do not fabricate old spending. Future changes use named versioned migration data and compatible checkpoint handling. Accepted pending spins keep accepted outcomes; completed history is independent of current owned content. [SAVE_COMPATIBILITY.md](SAVE_COMPATIBILITY.md) owns implementation/support boundaries.

### Global upgrades

| Category | Upgrade | Effect | Max Level | Next-Level Cost at Current Level x |
| --- | --- | --- | --- | --- |
| Wheels | Another one? | Grant inactive green addition wheel/slot, Build, first support position | 1 | 25 pies |
| Wheels | Multipliers! | Grant inactive blue multiplication wheel/slot and second support position; requires Another one? | 1 | 150 pies |
| Wheels | Additional Wheel Slot | One more support position per level; requires Multipliers! | 4 | 10^9, 10^40, 10^1000, 10^150000 pies |
| Slots | Tasty Pies | +1 flat pie per pie resource slot per level | 3 | 5, 50, 250 pies |
| Slots | Scrumptious Pies | ×2 pie resource slot output | 1 | 1,000 pies |
| Slots | Economic Boom | Resource output factor `1 + 0.2x`; +20%, +40%, +60%, +80%, +100% | 5 | 500, 1,500, 4,500, 10,000, 25,000 rotations |
| Wheels | Faster Wheels | Duration ×0.95 per level, floor 1 second first reached at Level 22 | 22 | `5^x` pies |
| Wheels | Lucky Wheels | +1 percentage point of Critical Chance on every wheel per level | 50 | `3 × (10/3)^x` pies |
| Wheels | Power Wheels | Critical Multiplier ×1.1 per level, starting from ×3 | 50 | `100 × 10^x` rotations |
| Slots | Spinning for Slots | Unlock Slotcha with an initial notification | 1 | 10,000 pies |
| Wheels | Infinite Energy Glitch | Unlock saved Manual/Automatic, initially Manual | 1 | 10,000 rotations |

Fresh games own/activate only the main wheel and begin with zero support positions. Unlock grants remain inactive until equipped in Build. Support capacity is the sum of the three support-unlock levels, capped at six supports plus the main wheel. Additional Wheel Slot grants capacity only, not more wheels. Build and its glossary content unlock with Another one?; addition content unlocks then, multiplication content with Multipliers!, and undefined modifier content stays hidden.

The owner's clarification replaces the earlier “10% speed / Level 22” conflict with **5% per level**. There are no prestige upgrade tabs yet.

### Calculations, criticals, timing, and numbers

- Keep base values, individual flat bonuses, type flat bonuses, slot multipliers, wheel multipliers, global multipliers, and any future global flat boost separate until the final calculation. A future flat global boost would be applied after global multipliers; none is defined or granted now.
- Current resource effect: `(intrinsic value + Tasty Pies) × Scrumptious Pies × Economic Boom × wheel scaling`; support intrinsic magnitude × wheel scaling. Base, level and quality determine intrinsic value; purity affects price/capacity. One trace records every separate term.
- Main first, then supports in displayed order. After that chain, multiply slot-generated resource totals by the combined global critical factor.
- Base Critical Chance is 0%, plus wheel level and Lucky Wheels level in percentage points. Roll independently once for **every active wheel**, including empty ones.
- For chance C%, guarantee `floor(C / 100)` critical hits and roll once for the remainder `(C mod 100)%`. Each hit contributes `3 × 1.1^(Power Wheels level)`; hits and wheels multiply together. Travel-based rotations are unaffected.
- Initial spin duration is 3 seconds. Faster Wheels scales it by `0.95^level`, with a 1-second floor. Overlapping spins remain forbidden.
- Choose continuous random landing angles, not segment centers. Use three full clockwise turns plus landing correction; rotations equal all active wheels' actual degrees divided by 360.
- The numeric master is FORMULAS.md and owned-object contracts are docs/objects/SLOTS.md and WHEELS.md; keep these updated whenever math or object parameters change.
- Store currency amounts as decimal mantissa/exponent pairs. Display balances below one million normally, rounded to whole numbers; values at/above one million use three significant figures. Slot-effect previews retain fractional detail. Shared presentation formatting preserves nonzero fractions and prevents a non-one value appearing as exact one; currency names use singular/plural from the actual amount. The local-dev-only Exact Balances panel, public balance titles, rounded Exact Cost disclosures, and calculation titles expose unrounded detail. Breakdown operands/details use six significant digits below one million and three at/above it. Final pie/rotation totals round to whole quantities from 1; Play sector labels round to whole numbers from 100, without changing rewards. Settings cycles saved Standard, Scientific, Letters, Silly notation. Standard uses M/B/T/Qa/Qt/Sx/Sp/O/N/D then e notation; Letters and Silly follow Pattern’s grouping/name algorithms. Display formatting never changes stored rewards. See FORMATTING.md for the formatting-only contract.
- The cost of an already purchased individual wheel level must not exceed lifetime rotations. Record a conservative local integrity diagnostic for disagreement. An unaffordable **next quoted price** is normal, not a cheat flag.

### Presentation and interaction

- Play-only click-to-spin and Space/Enter; controls, drags/scrolls, selected text, and other screens do not spin.
- Full-screen game with edge-aligned, wider sidebars and no global title bar. Larger top pie rewards; fixed reward area, wheel figures, and names across spinning/results. Main-wheel hub text is **Spin!**, hidden while spinning; support hubs omit it. Wide Play content shows the large main wheel on the left with larger supports stacked to its right; small screens put supports below. Wheel-result popups share the same screen-space size/font across all wheels. No spin-number caption or click-anywhere hint.
- Right stats are compact, with numbers aligned left and names right. No divider rules or button highlight lines. Title Case button names, and no middle-dot separators.
- Settings saves reduced motion, per-wheel result boxes, and new-item notification visibility. Notification sources persist when hidden and clear per selected item/context. Parent Inventory/Build and category dots stay until all source items are seen. New support grants notify Inventory and Build independently; visiting unlocked Slotcha clears its dot.
- Infinite Energy Glitch enables saved Manual/Automatic at the bottom right. Automatic works across tabs while this browser owns control, waiting one second after the previous result finishes saving; reload resumes a pending spin then starts a fresh gap, without offline catch-up.
- Slots have saved warm muted Red, Orange, Yellow, Green, Blue, Purple, White, Gray, Black, Brown cosmetic IDs. Initial +1 slots/spare are brown; +3 slots warm white; grants green/blue. No random colors yet.
- Inventory/Build category tabs connect to their bordered panel like Upgrades. Breakdown clickable numbers look like text; sidebar scrolling has no visible scrollbar. Short save operations no longer pulse unrelated button disabled styles.
- Inventory: Slots/Wheels tabs, left sort/filter area and scrollable owned list, right detail/upgrade area. Square thumbnails, white function/capacity text without a white box, status left and neutral type/attribute tags right on the bottom row. Hide IDs. Placement distinguishes **Not Equipped**, **Equipped in Wheel: Name**, and **Equipped in Active Wheel: Name**.
- Wheel filters include quality/purity and Resource/Support/Modifier type, with capacity sorting; Owned Wheels is a footer. Wheel rows show level left and occupied/max slots right.
- Build shares these lists in compact form. Slots mode selects a wheel position for Replace/Remove/Open. Wheels mode replaces the loaded active wheel with the selected owned wheel; only supports can be removed. Previous/Next cycles active wheels from an always-visible bottom-left/bottom-right footer; the editor content scrolls independently. Level/effect/support readouts have tighter spacing. The editor shows zero degrees and upright labels without changing saved play orientation; highlighted sectors/rows render above neighbors.
- Build displays capacity and slot count separately, active/unlocked support count, a larger wheel name and level, and ×N Bonus to All Eligible Slots without repeating “Level N:”. Build wheel lists use ascending/descending and availability toggles instead of a minimum-capacity text field; Inventory also has no minimum-capacity textbox. Both lists offer owned-only Q/P dropdowns and a shared Exactly/At Least/At Most condition, plus slot subtype filtering in a 3-column ×2-row filter grid. Build uses a 50–50 desktop split.
- Upgrades has connected bordered Slots/Wheels tabs and a surrounding panel, a three-column desktop grid (two medium / one narrow), larger titles, small level/affordable progression text under each title, descriptions, and bottom-aligned cost/Buy N buttons. Top-right Buy 1/10/100/Max and saved Hide Maxed toggles (On for new players and older saves). A banner states “Individual slot and wheel upgrades are in inventory.” Open Inventory and quantity controls are lighter.
- Glossary uses a narrower left category list for more explanation space. Slotcha has a light muted red palette and its acquisition layout is defined below. Glossary categories: Slots, Wheels, Types of Slots, Types of Modifiers, Currencies, Spin Calculations, Build. Use X/Y/N for undefined examples; do not invent modifier behavior.
- Breakdown terms use stable semantic IDs for base, flats, upgrades, support effects, travel, and global scaling, independent of English labels. Both views traverse the actual reward tree and preserve its grouping; independent flats/scales are not reassociated for a shorter formula. Complete subtrees may collapse. The main formula aggregates the flat subtotal and eligible consecutive upgrade factors, with exact recomposition checked at Decimal precision; details retain all original terms. Support order and target boundaries stay visible. No individual upgrade names in the main formula, neutral +0/×1 terms, trailing button symbols, or redundant “factor/bonus/multiplier” labels. There is no fake Modifiers group before modifier gameplay exists. Semantic term/wheel selection persists and updates after each spin.
- Individual inventory buttons show cost and level progression without “Upgrade”; eligible slot boundaries show “Prestige”. Inventory has an additional distinct control/stroke color. Sidebar buttons show a narrow right-hand tint for their destination palette, hidden when selected. Main-content scrollbars are invisible on non-Play screens; item-list scrollbars remain visible. With no active supports, enlarge the main wheel.
- Thicker strokes and playful placeholder typography remain. Play warm neutral; Upgrades/Glossary blue; Inventory green; Build craft/wood neutral; Settings gray. Attribute colors and final art remain owner decisions.

### Development save policy

The owner-approved accounting reset archives discarded schemas 1–5. Schema-6/7 progress is preserved through explicit transitions to schema 8 / encoding 1 / rules-2. The prior wheel transition subtracts one from schema-6 owned levels to preserve purchased counts and retains old payments. The current transition maps global upgrades to permanent six-digit string IDs (reserved first digit, category 00 Slots / 01 Wheels, final three-digit identifier), uses compact amount tuples/owned fields, and omits completed-spin calculations by owner approval. Full last results remain available in session until refresh. Accepted format-5/6 inputs, duration and rewards are preserved independently of current definitions and settle once. Both checkpoints convert atomically with originals retained; no new destructive reset, refund, price or reward change. SAVE_SCHEMA.md owns encoding, UPGRADES.md the ID registry, and SAVE_COMPATIBILITY.md the support boundary.

### Confirmed player-profile decisions

Discord sign-in/out lives in Settings. D1 retains the verified Discord ID and current Discord avatar URL for later leaderboards, without implementing leaderboards yet. Game IDs are persistent increasing integers, with ID 1 reserved for the configured owner and other registrations starting at 2. Default names are Player N with one space. The owner approved unique 1–24-character trimmed Unicode names, a first change immediately, and a rolling 24 hours between successful changes without an owner bypass. Case/compatibility-normalized keys enforce uniqueness. Player N defaults are reserved for assigned IDs so custom names cannot block new registrations. Exact textbox hints are Name change available and Wait a day before name changing again. Identity and rename state are account metadata, outside gameplay snapshots/reset/refund policy. See objects/PLAYERS.md and FORMULAS.md.

### Confirmed quality/purity update

All owned slots/wheels have quality and purity integers 1..20; current starter/pre-Slotcha grants default both to 1. The new intrinsic resource/addition/multiplication values, derived capacities, and item prices replace previous individual-level rules, with formulas in FORMULAS.md. Wheel pricing base is 1 for current definitions and retains ×100 after flooring. Log means log10; clamp the floored scaled logarithmic term to at least 1 before multiplying sqrt(qp). Support bases ≤2 use that term as 1. New Support-wheel levels scale eligible production by 1.4^level, Resource wheels remain 2^level. Slotcha now generates the approved type/quality/purity/base values.

Both Inventory/Build lists use square previews with Q top-right/P bottom-right, slot tier bottom-left and no wheel tier. Multiplier descriptions say ×X items. Inventory’s bottom-right Equip/Equipped button opens Build with the source selected and mounted position highlighted. It never equips automatically; Build remains locked until Another one?. An inactive owned wheel may be previewed without activation. Filters reset on source navigation when required for visibility.

Schema 9 preserves existing balances, purchases, levels, and accepted pending spins; existing items gain quality/purity 1 and Hide Maxed On. No reset or individual refund. Old pending formats settle under their accepted arithmetic; future actions use format 7. Global prices/refund policy and rules-2 remain unchanged.

### Confirmed Slotcha acquisition

Spinning for Slots retains the 10000-pie unlock. One large left wheel cycles through type, quality, purity, then base; fields reveal to its right and a purchase button sits beneath. Every stage spins exactly 3 seconds followed by a 1-second landed hold (16 seconds total), unaffected by Faster Wheels. Type weights are Pies 5 / Rotations 1 / Addition 3 / Multiplier 2. Quality and purity independently roll 1..5 with weights 16/8/4/2/1; future approved upgrades may change their separate tables/up to 20. Uniform base tables are Pies 1..10, Rotations 0.1..1 by 0.1, Addition 0.5..5 by 0.5, Multiplier 1.6..2.5 by 0.1. FORMULAS.md owns exact expressions and weighted geometry.

Testing acquisition is explicitly free with no cooldown. The intended one-minute wait is recorded but disabled; when active its timer replaces the wheel. A completed roll grants one unequipped Level 1/Tier 1 slot using its rolled base/ratings and generated rating/base/color/type name and weighted random palette color. “Wheel added” is interpreted as the acquired slot, since wheel acquisition is deferred. Acquisition selectors earn no pies/rotations or criticals. Existing capacity/owned-count guards remain. Local development alone shows an atomic Simulate 100 Slots control; no production debug grant.

Schema 10 preserves existing slots’ original bases, progress and accepted Play outcomes, adds owned baseValue and separate pending acquisition state/counters, and resumes a roll once across refresh. No destructive reset or refund. Modifier/wheel generation, later pricing/cooldown activation and quality/purity upgrades remain owner decisions. New Slotcha v2 appearance follows the approved vocabulary/weights in objects/SLOTCHA.md and the formula master; old owned appearances and accepted v1 grants stay unchanged. See objects/SLOTCHA.md and SAVE_SCHEMA.md.

Clear Notifications at the upper-right heading clears both categories of the current Inventory or Build screen, preserving the other screen’s unread sources and Slotcha. Parent dots continue deriving from their children. This explicit clear works even while notifications are hidden. Wheel subtype filtering matches mounted slot subtypes because frames have no intrinsic subtype.

The owner approved schema-11 overflow handling: validate the source build under its old capacity rule, keep fitting mounted slots in position order and return overflow to inventory with all stats retained. Accepted Play/Slotcha outcomes remain frozen; no reset or refund.

### Confirmed Scraps and disposal

Scraps is a new currency shown on the right bar. Inventory adds Scrap at the detail pane’s bottom right beside Equip/Equipped. An unequipped slot gives its capacity; an inactive wheel gives half its maximum capacity, with fractional values preserved. Slots mounted on any wheel, including inactive ones, cannot be scrapped. An inactive scrapped wheel returns mounted slots to inventory unchanged. Only the selected object is consumed. Unlocks and actual global spending stay unchanged; there is no item-level refund, replacement grant or new Scraps sink.

The owner requested an ignored local-only currency dropdown/amount textbox/Set Balance button on the right bar. It overwrites that selected test balance, minimally raises lifetime funding if necessary, and uses archived locked replacement. It is absent from hosted builds and does not depend on Discord login. No synthetic grant is added to the production action dispatcher. Schema 12 preserves progress and pending outcomes, adding zero scraps funds without reset.

### Current opening guide, Stats and balance update (schema 13)

PROGRESSION_GUIDE.md records the implemented owner text, welcome popup and exact staged tab/upgrade visibility sequence. Initially only Play is visible. Stats unlocks with Inventory/Glossary at 25 concurrent pies; Settings after equipping a support. Stats is purple, one centered column of basic text including lifetime currencies, spins, loaded active playtime and total age. The right bar contains active current currencies followed by Quests, without lifetime/spin rows.

Active playtime counts the controlling loaded tab including background time, without duplicate tab credit; total includes offline age. Both save for future leaderboard work. Prior progress/time is explicitly reset and archived by owner instruction, not fabricated. Another one? costs 100 pies and the first multiplier base is 1.5. Individual/global upgrades work during spins; active placement/loadout changes wait. Slot Scrap moves bottom-left and unlocks with Slotcha; wheel Scrap waits for a future wheel-earning upgrade. Slotcha first normal roll is Free, followed by 1000/1100/1300/1600… rotations, no testing cooldown. Formula/order details live in FORMULAS.md; persistence/reset policy in SAVE_COMPATIBILITY.md.

## Approved combos, support frames and guide correction

Schema 13→14 preserves progress. The second-wheel quests refer to the second support from Multipliers!, then equipping that granted wheel; the first support still unlocks Build. New supports have 5/6 positions and base capacity 5/6 with one mounted slot each. Wheel levels add capacity by 1,1,2,2,3,3,… without changing position count. Individual prices add a post-floor 10^(purity+quality−2) factor; q=p=1 is unchanged. New critical base is 2; accepted older outcomes stay frozen.

Combo Gamer! and its three approved upgrades implement literal coefficient × effectiveCount^exponent growth, per owned wheel and after global criticals. Empty landings/unequipping reset; active reordering preserves. The formula master and COMBOS.md own exact math, unlocks, pricing and fields. No wheel acquisition/Scraps sink or account prestige is added.

Presentation adds card-level green dismissal, Hide Quest Highlights, a dismissible New! quest announcement, empty support circles, resource-name result labels, contribution summaries, and Permanent/Brief/Never result visibility. These do not change payout timing or save completed results. Existing testing Slotcha cooldown remains disabled.


Owner-confirmed wheel touch-up: occupied slot colors render on Play/Build and drive combo identity; empty landings cannot be critical for new spins. Starter and upgrade-granted slots/wheels cannot be scrapped. Current combo growth keeps the first 1.1 flat, then grows matches after the first; Combo Rotations is a one-time 1000-rotation Slots upgrade after Combo Gamer! and grants capped combo counts flat across all active wheels. Exact formulas and supported saved interpretations are in FORMULAS.md and COMBOS.md. Existing progress/accepted spins are preserved.

Owner-confirmed multiplier correction: intrinsic multiplication growth uses q×b/100, while addition retains q×b/5. New spins/previews use format 10; accepted prior spins keep their original payouts. See FORMULAS.md for the exact expressions. No price or progress reset.

Owner-confirmed Settings reset: show the exact irreversible warning below Local Progress and a small red Reset Progress heading/button; remove the provisional opening-content note. Require a correct random ten-digit window of pi (3 counts as digit 1) before Confirm enables. Signed-in resets erase cloud current/backup and leaderboard stats plus this browser progress; signed-out resets affect this browser only. Keep player identity. See objects/PROGRESS_RESET.md and FORMULAS.md for implemented boundaries and interruption behavior.


### Confirmed collection QoL and Resource-wheel scaling follow-up

Inventory/Build support selectable icon-only Grid and List, Capacity and Recent sorts. Build defaults slot type to its loaded Resource/Support wheel, preserving manual override until a wheel switch and keeping other session filters. Starter/grant slots are scrappable after Slotcha, except the last owned Resource slot. Warn at≤4 owned slots of the target category; Support/future Modifier can reach zero. Equipped slots remain ineligible. Wheel scrapping permanently unlocks after four owned wheels; inactive starters/grants are eligible, active wheels are not. Warn if remaining wheels are fewer than all unlocked main+support positions.

Non-support Resource wheels compound pies ×2 per level and non-pies ×1.5 per level (+50%). Support wheels retain ×1.4. Preserve prior progress and accepted outcomes; no price/refund/reset change. FORMULAS.md owns equations; schema17/Play11 provides the preserving transition.


### Confirmed non-pie compression and adjustable desktop GUI

Non-pie spin resources use(base+flat)×true×(1+log10(other factors)). Resource-wheel true scaling is additive1+0.5×level. Other applicable upgrade/support/critical/combo factors combine once per additive contribution; support order stays meaningful. Physical rotations and flat capped Combo Rotations stay outside this nerf; pies retain their rewards. Preserve existing progress and accepted outcomes.

Desktop GUI defaults to85% at landscape CSS viewports≥1280×720, with a Settings slider and right-hand Confirm button. Confirmed 50..125% values save; drafts do not change layout. Compact/portrait/phone layouts retain native scaling. The existing larger T/Q/P labels remain in List/Grid. New glossary section Non-Pie Resource Multipliers unlocks with Slotcha, with TBA for owner-written copy.
