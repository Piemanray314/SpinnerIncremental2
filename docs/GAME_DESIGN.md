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
- The initial spin duration, rotation speed, number of revolutions, and upgrade prices remain tuning decisions. Only the one-second minimum is fixed.

## 3. Currencies and statistics

### Pies

Pies are the principal growing currency and replace the ordinary upgrade-currency role of the Roblox concept. They fund wheel improvements, individual slot improvements, additional slots, and related ordinary progression; exact shop contents and prices remain open.

Maintain current spendable pies separately from **lifetime cumulative pies earned**. Prestige may reset current pies, but lifetime earned pies persist. Spending is not negative lifetime earning. Loading a save must not earn the same pies again. Prestige rewards or other special grants need explicit definitions of whether they count toward lifetime pies.

### Rotations

Rotations are a **spendable currency**, earned from the actual angular travel of wheels, not simply from the number of spin actions.

The Roblox prototype reference formula was:

`rotations earned = total travel degrees / 360 * rotation reward multiplier`

Fractional rotations are supported by that reference. The web game retains actual-travel-based earning, with final aggregation and modifier rules to be specified. More revolutions within a fixed spin duration can increase rotations without breaking the one-second floor.

Exact rotation purchase options are not yet defined.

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

Capacity budgets, colors and color synergies, critical hits, tiers, and quality remain interesting design options. They are not all required in the first prototype. **Tiers and quality are specifically deferred** because they add complexity.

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

Prestige systems will arrive later and may reset pies and other designated progress while preserving lifetime pie statistics and designated permanent progress. Reset rules, currencies, and rewards remain open. The Roblox Breakthrough/Variance system is reference material, not a confirmed requirement.

## 9. Saving, leaderboard, and lightweight validation

### Intent

This is a local game with a leaderboard, not a competitive multiplayer simulation. Validation should be proportionate. Robust anti-cheat, per-slot encrypted codes, and a server-authoritative simulation of every spin are not priorities.

The leaderboard will use a custom formula, primarily based on lifetime cumulative pies. Its exact formula, account system, submission frequency, and treatment of paid advantages remain undecided.

### Proposed validation

- Use server time as a trusted reference for online/offline elapsed-time checks. A trusted earlier checkpoint is needed to bound elapsed time; a single current timestamp does not authenticate a client's entire history.
- Track legitimate resource-changing events explicitly: wheel rewards, predictable automation, offline accrual, purchases, upgrades where applicable, prestige/reset transitions, special grants, and future designed sources.
- Check reported wheel rewards against the relevant wheel/slot properties, modifiers, effect order, and calculation breakdown.
- Check automation production against elapsed time and the rates/upgrades that applied during that interval.
- Allow a justified numerical tolerance for rounding or large-number representation differences.
- Flag unexplained balance increases or spin rewards that do not match their calculations.
- Legitimate prestige/reset transitions, save loading, and other known events must not trigger a flag merely because a balance changes abruptly.

A later server implementation should validate against known checkpoints and allowable state transitions where practical. A client-supplied breakdown can be internally consistent and still fabricated. This lightweight approach catches inconsistencies; it does not prove every reported action occurred.

### Rotten pies... achievement

The designer proposes a humorous **Rotten pies...** achievement to tag suspicious activity rather than necessarily punish it. Candidate triggers are unexplained currency jumps and spin rewards inconsistent with the valid calculation, within a reasonable tolerance.

Flagging should distinguish suspicious activity from calculation bugs, rounding differences, migrations, or legitimate rewards. Whether the achievement is public, reversible, excluded from completion totals, or affects leaderboard eligibility remains undecided. Do not silently convert this idea into an automatic ban policy.

### Slot encryption idea

Encoding/encrypting slot properties was considered and deferred as unnecessary effort. Browser-held encryption secrets would not make client-reported gameplay trustworthy. Keep ordinary slot identity and properties clear; do not implement custom cryptography as an anti-cheat substitute.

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

Later add automation, dimensions/offline production, caps, prestige, achievements/glossary expansion, leaderboard validation, and monetization as their designs mature. Tiers and quality can wait.

## 13. Setup and hosting notes

Confirmed on this machine: Node.js 24.21.0, npm 11.19.0, and Git 2.54.0 are available. The target project directory was empty before this document was created.

For local work, open the target directory as the active project/workspace. A repository and web-app scaffold can be created during implementation. No domain purchase, hosting account, payment integration, ad account, or database is required to start the local prototype.

Suggested implementation direction, not a final stack decision: TypeScript with Vite, browser rendering, and a gameplay calculation layer separated from presentation. Choose the UI framework during implementation planning.

For public hosting, access to the DNS settings for `piemanray314.com` is required. If the designer controls that domain, `spinner.piemanray314.com` is a subdomain and does not require purchasing another domain. Select a host, deploy the site, then bind the subdomain using the host's instructions.

One possible route is Cloudflare Pages for the initial static application, with an API and persistent storage added when online validation/leaderboards are implemented. This is a suggestion, not an account or deployment created by this discussion. When using Pages with external DNS, associate the custom subdomain in Pages first, then add its required CNAME at the current DNS provider; a nameserver transfer is not required just to connect this subdomain.

Setup references:

- https://vite.dev/guide/
- https://developers.cloudflare.com/pages/configuration/custom-domains/

The implementation prompt requested earlier should be prepared after the remaining setup/design discussion, not assumed to exist in this document.
