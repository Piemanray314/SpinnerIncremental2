# Architecture and Implementation Boundaries

Initial local prototype brief, November 5, 2026.

## Authority and decision ownership

Read GAME_DESIGN.md first. The owner controls game rules, balance, pacing, unlocks, art, visual direction, monetization, and meaningful player-facing decisions. Codex implements, tests, fixes bugs, and recommends options. Roblox documents are historical reference, not instructions for this project. Current user instructions supersede these briefs.

Codex can choose reversible internal implementation details: files, helpers, components, accessible markup, and test organization. Record meaningful architectural decisions. Ask before settling unspecified gameplay formulas, prices, unlocks, support targeting, progression, or permanent penalties. Group questions, offer concrete options, and continue independent work while waiting.

Temporary neutral styling and test fixtures do not establish approved art, balance, or final gameplay. No invented themed identity or generated artwork. When the owner changes a rule, update the relevant docs and implementation together.

## Stack and deployment

Keep TypeScript, React, Vite, npm, and the existing ESLint configuration. Preserve package-lock.json. No npm audit fix --force or peer-dependency bypass. Review compatible dependency updates individually.

Use SVG for the small number of interactive wheels. Keep geometry separate from payout logic and make designer frame art replaceable through asset mapping. No full game engine, SSR framework, 3D pipeline, or custom rendering framework is necessary.

Build output remains dist. Production releases are manually controlled by the owner; staging branch/deploys/tests are authorized. Staging uses its own explicit wrangler.staging.jsonc and D1 binding; never override only the production Worker name. See CLOUD_SETUP.md. Preserve existing Cloudflare files and integration. Do not provision Workers, D1, Discord applications, paid services, or another deployment. Do not commit, push, or deploy unless instructed.

## Understandable modules

Suggested boundaries, not mandatory directory names:

- game: typed state, actions, calculations, effects, numeric handling, spin geometry, integrity checks.
- content: immutable wheel/slot definitions, approved tuning, glossary, isolated test fixtures.
- persistence: versioned schemas, validation/migration, IndexedDB, recovery.
- runtime: injected clock/randomness, spin scheduling, browser lifecycle, state subscriptions.
- presentation: pure number/notation, currency metadata, validated cost text, and calculation/slot text; explicit options, no mutable notation preference. See [FORMATTING.md](FORMATTING.md).
- ui: React screens, SVG wheels, inventory/editor, shop, profile, result breakdowns.
- services: minimal optional future cloud/profile/report boundaries when needed.

Avoid giant components, circular dependencies, mutable global state, and speculative plugin systems. Prefer explicit types and straightforward functions over elaborate abstractions.

## Gameplay and resources

Keep the engine independent of React, DOM, storage, network calls, and timers. Inject time and randomness so tests are reproducible.

Separate immutable content definitions from individually owned instances. Stable slot IDs retain upgrades when moved. A slot cannot be in inventory and a wheel simultaneously or occupy multiple positions. Validate transactions atomically; failure leaves state unchanged.

Resource changes use explicit action types: spin reward, purchase, upgrade, load/migration, and future automation/prestige/grants. Track current and lifetime balances by legitimate source. Save loading is restoration, not earning. A bounded recent diagnostic trace is sufficient; do not persist an unlimited action log or build full event sourcing.

Effects use typed operations, explicit targets, and defined order. Start only with approved effects. No eval or executable expressions from saves.

## Numbers and calculation explanations

Incremental growth will eventually exceed safe native-number ranges. Choose an established decimal/mantissa-exponent approach before building the economy, recording its limitations. A small maintained library is reasonable; do not invent arbitrary-precision arithmetic. Use one economic representation supporting fractional rotations, arithmetic, comparison, formatting, validation, and serialization.

Angles, indexes, and animation/time values can use bounded finite native numbers. Display rounding must never alter stored balances. Large values must not silently become Infinity or invalid saves. Formatting is a one-way presentation consumer of Decimal values; arithmetic, purchase validation, and save codecs do not import it. Currency names/order belong to presentation metadata, not internal-ID capitalization or component suffixes. Exact views remain available where compact rounding obscures a balance or quote; details are in FORMATTING.md.

Produce a structured calculation trace: operation, operands, order, target, currency, modifiers, and source wheel IDs. Actual rewards, parenthesized expressions, collapsed terms, and descriptions derive from that same computation. A completed spin retains its historical snapshot after upgrades. Do not calculate UI rewards independently.

A global multiplier wraps the intended full expression. Not every currency or wheel necessarily shares a modifier; follow effect targeting.

## Spin lifecycle

One accepted action starts all equipped wheels. Snapshot build and modifiers. Enforce no overlapping spins, duplicate rewards, or click-spam bypass.

Compute outcomes and total angular travel in the engine; animation displays them. Equal slots have equal probability. Match top pointer, segment centers, direction, final orientation, and paid slot, including angle boundaries.

Award rotations from the same full travel the renderer uses, including landing correction. Never accumulate economics per animation frame. Apply rewards exactly once after the configured completion time, enforcing at least one second.

Persist enough accepted-spin state to resume/settle it once across refresh, without rerolling or duplicate awards. This is one in-flight spin, not permission to simulate repeated main-wheel spins while closed. Document the interruption policy.

Temporarily disabling build edits and purchases during a spin is a reasonable simple prototype constraint; explain it in UI. Do not invent mid-spin rule changes.

Use a monotonic in-session clock. Background throttling, duplicate callbacks, React Strict Mode, and component remounts must not duplicate or erase rewards. Reduced motion changes presentation, not economic timing or rotations.

## Saving and recovery

Use IndexedDB with schema versions, validation, migration, meaningful-transition autosaving, and an internal last-known-good recovery point. Persist spin acceptance and completion safely. No production player-facing import/export, raw JSON controls, or fake cloud success. The owner-only development exception below is isolated from production.

Validate numeric encodings, known definitions, references, ownership uniqueness, and schema compatibility. Refuse unknown newer versions without overwriting them. Malformed data offers safe recovery choices instead of silent progress deletion or automatic cheat flags.

Handle storage failures honestly with nontechnical status. Never claim Saved before successful persistence. Use a simple single-active-tab strategy to prevent concurrent spending/rewards against the same save, with understandable takeover/recovery.

Persisted wall time for future dimensions is untrusted until server checkpoints exist. Clock changes, sleeping laptops, delayed tabs, and failed storage cannot independently justify permanent flags.

## Interface and content

Follow GAME_DESIGN.md's center/left/right layout. Make it usable at desktop and narrow sizes. Provide keyboard controls, labels, focus, readable contrast, and reduced motion. Color-coded wheels also need text identifiers. Reorder buttons are sufficient; drag-and-drop is optional.

Animate wheels without triggering whole-app React updates each frame. Clean up scheduling/listeners. Add dependencies only for demonstrated needs.

Use glossary descriptions and simple schematic illustrations for implemented effects. Do not populate screens with invented progression or internal debugging terminology.

## Deferred online work and integrity

The local prototype works without network services. No per-spin HTTP, server buffers, WebSockets, or active backend simulation.

Later boundaries may support authenticated cloud save/load, trusted time, leaderboard submissions, and reports. Validate ownership by stable Discord ID. Server enforces cooldowns, owner exemptions, and persistent flags independently of saves. Cloud validation is malformed-state checking, not replaying all gameplay.

Keep structured local diagnostics separate from accepted permanent account flags. Different check IDs/call sites may support later deterrence, but no unbypassable local security claims or custom cryptography. Do not expose technical checks in ordinary UI or automatically punish storage/migration errors.

## Tests and maintenance

Use controlled randomness/time for meaningful engine and persistence tests. A lightweight runner such as Vitest is reasonable; choose compatible versions. Avoid implementation-mirroring tests and a huge new test framework.

Use proportional verification: focused tests/typechecks for the affected behavior during iteration; lint, typechecks, relevant tests, and a production build for substantive handoffs. Verify clean installation after dependency changes and for release readiness, not after every small edit. Exercise UI changes in the actual browser, including reload, keyboard interaction, and narrow layout when applicable. Report verification limits honestly. Preserve unrelated edits and inspect the final diff. Keep README to essential setup/commands and docs to current design/architecture; update prototype status when delivery scope changes rather than accumulating a change diary.

## Implemented prototype decisions — November 6, 2026

- **Engine:** pure immutable transitions with injected timestamps/randomness. No React, DOM, timers, storage, or network imports in `src/game`. Accepted/settled sequence counters bind one pending spin. Purchases/build edits pause until settlement; presentation settings remain changeable.
- **Content and costs:** opening constants in `content/tuning.ts`, readonly slot/wheel definitions and starter recipes in `content/catalog.ts`, readonly global upgrade definitions in `content/upgrades.ts`. `content/validation.ts` validates registered/duplicate IDs, references, prerequisite cycles, price coverage, canonical nonnegative values, compatible starter/grant placements, and supported handlers. The controller runs this once before accessing saves; automated tests validate the real catalog. It does not run on animation/timer updates. Typed formula evaluation, consecutive-price quotes, and atomic multi-currency deductions use `game/costs.ts`. No executable expressions from saves.
- **Entities:** canonical owned slots carry ID, definition ID, name, level, tier, quality/purity, palette color ID; wheels carry ID, definition ID, name, level (starting at 0), quality/purity, last purchased level cost and price revision, mounted-slot references, and angle. Loadout independently selects the main wheel and ordered supports. Max Slots and Max Capacity are separate definition fields. Shared lookup, type, placement, replacement, and role checks serve engine/editor/validation. Inactive wheels retain mounted slots. Main removal is rejected; support removal is reversible.
- **Numbers:** decimal.js arithmetic at 40 significant digits, canonical strings in memory, normalized decimal `[mantissaString, exponentNumber]` tuples for every persisted Amount, including balances, purchased costs, and frozen pending inputs/totals. Completed calculations and recursive trees are not persisted. The codec is lossless at this precision; all economic fields require the versioned wire encoding. Stored exponents are bounded to ±10^15, with wider intermediate bounds to reject range errors before commit. Tiny changes to vastly larger amounts may round away. This is an engineering limit, not a gameplay level cap.
- **Purchases:** quotes and commits share cost functions. Buy 1/10/100/Max sums consecutive prices and buys up to the affordable count within the level cap/block. Slots stop at each 100-level boundary, with a separate manual rotation-paid prestige action; wheel levels stay uncapped. One-time unlocks deduct payment, advance the upgrade, and grant mounted inactive owned objects atomically; support capacity derives from unlock levels. A commit recalculates the quote from current state, checks every currency before deducting, then changes the canonical level once. Max uses exponential/binary affordability search. Large uncapped wheel sums discard a monotone low-price tail only when its upper bound is below the 40-digit arithmetic precision. Numeric-range exhaustion produces an unavailable quote, not an invented progression cap.
- **Geometry:** equal SVG sectors start at the top clockwise. Uniform continuous pointer angles determine canonical final orientation and paid index. Travel is three complete clockwise turns plus positive correction; renderer and rotation reward share that actual travel. No per-frame economics. Build's zero-degree upright preview never changes play angle. Selected sectors render last to keep their strokes above neighbors.
- **Calculations:** `game/trace.ts` resolves current definitions for new format-7 calculations through `game/calculationV2.ts` and pure `game/itemMath.ts`; `game/calculationV1.ts` and `content/spinRules.ts` freeze shared format-5/6 arithmetic/operands. Format 6 permits zero wheel levels; retained format 5 keeps its positive-level domain. `game/snapshots.ts` validates in-memory pending/completed results and legacy history from copied effects, targets, position counts, levels, upgrade inputs, geometry, critical rolls and actual ASTs, without current ownership/labels/prices/definitions. Encoding 1 regenerates pending ASTs from frozen inputs and verifies accepted totals; completed results are not saved. Stable term IDs retain category/source/target/unit meaning. Current owned-state validation remains separate. Future incompatible calculations need an explicit interpretation/version transition, not an edit to old semantics.
- **Criticals:** snapshot one roll per active wheel, including empty wheels. Guaranteed hits plus a remainder roll handle chances above 100%. Store chance, roll and hits in pending inputs; reconstruct the factor trace with the frozen interpreter. All critical factors wrap slot-generated resource totals after support chaining; travel rotations remain separate.
- **Persistence:** state schema **19**, encoding **1**, rules revision **rules-2**, new calculation format **12** (retained **5..11** supported), content family `development-4`. Explicit typed codecs include cumulative per-upgrade/per-currency actual payments and self-contained typed spin inputs, with canonical mantissa/exponent amounts. A separate shape-only guard bounds input at 250,000 nodes, depth 256, and 10,000 entries per container; domain limits, binary arity, semantic operations and numeric encodings are checked. See [SAVE_COMPATIBILITY.md](SAVE_COMPATIBILITY.md) for version/refund/checkpoint contracts.
- **Development baseline:** the owner explicitly approved archiving known prototype schemas 1–5 and starting fresh at schema 6, with reliable payment records from then onward. Original current/backup records are retained under `pre-compatibility-reset-v6`; failed writes roll back. No fabricated historical totals or ongoing schema-4 calculator support. Unknown/newer data is protected; another reset of preserved progress requires approval.
- **Rules migrations and recovery:** explicit from/to revision data names affected eligible global upgrades. Refund recorded spending and reset level/totals without changing lifetime earnings or accepted snapshots. Current/backup migrate independently in one atomic transaction; supported rules are synchronized without merging economic state. Failed migration preserves originals. Recovery rechecks compatibility, quarantines malformed current, and writes one restored canonical checkpoint to current and backup. Unknown newer data and stale recovery cannot be overwritten.
- **Time/interruption:** monotonic `performance.now()` in session. Reload clamps wall elapsed time for only the single saved spin; backward jumps wait the full remaining duration, forward jumps can finish that one spin. No repeated offline spins or permanent time-anomaly flags. Duration is frozen from the accepted upgrade snapshot.
- **Tabs and runtime lifecycle:** Web Locks gives one writer, with IndexedDB expected-revision validation as a second safeguard. `BrowserRuntime.start/stop` is idempotent. Stop invalidates the session immediately, removes the timer/listeners, closes the channel, cancels queued takeover requests, drains controller work, releases held locks, and closes the database connection. Restart waits for that barrier. Late callbacks check session identity before activation; old cleanup cannot alter a new session. HMR disposal passes its stop promise to the next module instance. Native nonwaiting requests use `ifAvailable` without a signal (the API forbids combining them); stale nonwaiting callbacks are ignored/drained, while queued requests use AbortSignal. Explicit takeover blocks old input, drains its transaction, then rereads progress in the new writer. Without BroadcastChannel, close the active tab. Without Web Locks, remain read-only. Pagehide releases control; BFCache pageshow reloads before using retained state.
- **Diagnostics and feedback:** stable local check IDs for ownership, lifetime balances, sequencing, geometry, snapshots, criticals, traces, numeric encoding, and storage failures. Purchased-wheel-level cost is checked against lifetime rotations; the next quoted price is never evidence of cheating. Invalid purchased levels or quality/purity outside integer 1..20 create one bounded local `integrity-diagnostic` record without replacing progress. Runtime failures use separate bounded in-memory diagnostics, including startup failures without loaded state; they do not rewrite the last saved state. Ordinary typed action rejections show dismissible status feedback and keep play active. Storage failures, revision conflicts, and internal calculation/configuration failures pause play with distinct nontechnical messages and appropriate reload/retry controls. Only rule-rejection messages are displayed directly; technical exception details remain in diagnostics. No account flag, network report, accusation, or cryptographic claim.
- **Presentation:** runtime lives outside React so Strict Mode remounts do not create duplicate schedulers. Web Animations moves SVG groups and seeks on remount. Reward rows/figures reserve stable geometry through spin lifecycle. Result boxes expire monotonically; saved visibility and reduced-motion settings affect presentation only. Shared lists/quotes remain. Compact and expanded explanations recursively traverse the stored reward tree, including rotation rewards, without reconstructing support order or indexing fixed rotation children. Numeric identities are omitted, with multiplicative identities required to have factor units. Complete support/global/travel subtrees can collapse. The compact slot view aggregates its flat subtotal and consecutive eligible factors only when recomposition exactly matches the accepted Decimal effect; otherwise it collapses the original effect. Expanded flat details preserve original grouping, and factor details list their actual typed terms. No regrouping crosses support operations or targets. Parentheses preserve binary grouping. Selection follows semantic term and wheel keys across spins, not English labels or stale nodes. There is no artificial identity-only Modifiers group; reserved modifier gameplay remains unsupported. Inventory/Build share connected ItemTabs and a bordered collection frame. Build wheel navigation lives outside the scrollable editor, pinned to its bottom corners (fixed viewport footer on narrow screens). Upgrades uses three desktop columns, two on medium widths, one on narrow; Glossary allocates a smaller category column. Slotcha uses a light muted red palette. Breakdown text terms use pure explicit significant rounding; the sidebar hides its scrollbar while preserving scrolling.
- **Optional local tooling:** the tracked Vite virtual-module adapter resolves an ignored .local-dev/Panel.tsx only for development serve when present. Production/preview and absent-file checkouts resolve a null component. All Exact Balances and text/file transfer implementations/tests/options stay Git-excluded; transfers reuse canonical codecs, drain the existing runtime, and use the same exclusive lock plus atomic paired checkpoints. SAVE_COMPATIBILITY.md owns the import/archive contract. No production import action is added to the engine or repository.
- **Number presentation preference:** saved numberFormat is validated independently of economics. App passes an immutable notation implementation through UI-scoped FormatContext; useFormatting supplies explicit pure formatter options to prices, balances, effects and explanations. Exact values bypass notation. No hidden mutable global or native conversion of huge amounts. Existing schema-7 missing-field default is documented in SAVE_COMPATIBILITY.md.
- **New-item presentation state:** game/notifications.ts records separate Inventory/Build source IDs and Slotcha unread state. Parent badges derive from remaining children; selecting a row clears only its context source. The setting hides dots without discarding unread data. Existing migrated/starter items begin seen; grants mark new items.
- **Automatic runtime:** the existing tick schedules a whole accepted spin one second after a saved settlement, while active/control-owning and unlocked. Manual mode starts after purchase. Reload starts a fresh gap after pending recovery; no catch-up or extra interval. Release/error cancels the ephemeral due time.
- **Save feedback without flicker:** transient busy/save status remains observable, while edit controls visually disable for pending spins or unavailable control, not each short save. Controller serialization still prevents overlapping economic commits.
- **Schema-6→7:** explicit field transition preserves wheel purchased counts via L−1 and tags retained old payment metadata wheel-1. New payments use wheel-2. Both checkpoints transition atomically; existing format-5 pending/history snapshots retain original operands. New global unlock records start zero; owned colors/default presentation settings are explicit. See SAVE_COMPATIBILITY.md.

- **Compact schema-8 encoding:** `content/upgradeIds.ts` owns permanent six-digit IDs; readable aliases never become saved keys. `persistence/amountCodec.ts` validates canonical amount tuples, `pendingCodec.ts` writes frozen inputs/accepted totals and rebuilds ASTs with the supported interpreter, and `legacyV7.ts` is a read-only explicit verbose schema-6/7 transition. Owned rows use short fields, root names remain readable. `last` is session-only; decode returns null without changing settled counters/earnings. Current/backup rewrite atomically, retaining originals and preserving pending outcomes; no reset or rules/price change. [SAVE_SCHEMA.md](SAVE_SCHEMA.md) owns all keys/tuples and future versioning requirements.

The app requires a current browser with IndexedDB, Web Locks, SVG, and Web Animations on localhost or HTTPS. Storage clearing/eviction is outside recovery guarantees. Native mobile hardware, Safari/Firefox, process termination during a disk write, and long real suspend remain outside this verification pass.
## Continuing development practices

These are continuing implementation expectations. They do not replace approved gameplay rules.

Price definitions require canonical nonnegative currency amounts with at least one positive component, or exactly `{ free: true }` for an intentionally free level. Missing/empty/invalid prices and unsupported handlers are configuration failures, never free levels. Quotes expose configuration unavailability separately from numeric limits and ordinary unaffordability; commits reject such quotes atomically. Bulk affordability search catches only the explicit numeric-range exception; configuration failures produce an unavailable quote and unexpected bugs propagate. The low-price-tail optimization is opt-in for proven nondecreasing curves in every currency, currently individual wheel prices; irregular lists enumerate consecutive costs without this optimization. Action, formula, trace-operation, level-rule, and effect dispatch use exhaustive checks. Reserved modifiers retain their neutral preview scaling but cannot enter playable content until reward behavior is explicitly implemented.

Application and test TypeScript configurations share the application's strict baseline. Content is readonly at the type level; owned instances remain mutable only inside candidate transactions. Tests use isolated cloned catalogs/module fixtures rather than mutating production definitions.

- Build complete vertical slices: accepted spin, matching visual landing, reward, trace, save, reload before adding another system. Each new feature should work end to end rather than introduce disconnected screens.
- Keep approved prices, values, upgrade curves, and unlock requirements in identifiable content configuration. Keep effect behavior in typed code; do not turn tuning into a scripting language.
- Treat save-schema version, content revision, and gameplay-rule changes as distinct concepts. Record whether a rule update preserves existing item stats, recomputes derived bonuses, or migrates values. Never reconstruct historical lifetime earnings under new formulas.
- Keep a few deterministic build examples with controlled outcomes: additive support, multiplier support, and reordered combinations with different results. Use these as regression cases and as inspectable explanations for balance discussions.
- Test representative older saves before save-affecting updates. A migration failure preserves the original data and offers recovery; resetting requires explicit owner authorization, as granted for schemas 3 and 4 during development.
- Separate technical fixes from balance, copy, art, and layout changes. Preserve owner-authored wording and assets. Identify every intentional player-visible or balance change in the handoff.
- Prefer small, coherent changes after the initial prototype. Refactor around a concrete upcoming mechanic or duplication; avoid a broad rewrite solely for folder aesthetics.
- Use existing test tooling and proportional checks. A future single check command can combine lint, tests, typechecks, and build; do not add dependencies merely to create that wrapper.
- Track AGENTS.md and the nonsecret design/architecture docs in Git for this project, unlike the historical Olympics local-only-docs policy. Keep credentials, personal data, generated output, and browser saves out of Git.
- Keep publishing authority separate from development. A push to the Cloudflare-connected production branch can publish; do not commit/push/deploy without current owner instruction.
- Keep documentation ownership simple: FORMULAS.md owns the complete numeric catalog; docs/objects owns parameter/default/relationship contracts; GAME_DESIGN.md owns gameplay intent; ARCHITECTURE.md owns engineering invariants; PROTOTYPE_BRIEF.md scopes the first delivery; PROTOTYPE_STATUS.md records current delivered scope and verification limits. Do not create per-feature diaries duplicating them.

## Entity identities and content definitions

### Implemented model

The entity refactor is implemented in `src/game/types.ts`, `src/game/entities.ts`, and `src/content/catalog.ts`. Arrays contain canonical owned instances; typed lookup helpers resolve references. Slots store `definitionId`, name, level, tier, quality, and purity. Wheels store `definitionId`, name, level, quality, purity, purchased-level cost, position references (including null), and angle. Loadout stores `mainWheelId` and ordered `supportWheelIds`; changing array storage order or instance names does not change behavior.

Names default from definitions but belong to each instance. Slot color IDs are copied from defaults into owned instances and validated against the warm muted palette. Wheel colors, pricing baseValue, effects, roles, position counts, compatibility, and maximum capacity come from known definitions; consumed slot capacity derives from base/type/quality/purity. General actions, validation, and UI enumerate those relationships. The approved starter recipe remains content. Individual slot progression is distinct from wheel multipliers; one slot reference occurs in exactly one inventory or wheel position. Capacity and replacement checks use shared helpers in engine, editor, and validation. Tier caps are checked before charging; no duplicate mutable slot location/level is stored.
### Model contract

Use ordinary serializable typed data and pure functions, not class hierarchies or an entity-component framework.

1. SlotDefinition: stable content ID, base reward/effect, currency/traits, and compatibility-relevant properties. The definition represents a reusable kind, not an owned item.
2. SlotInstance: stable unique instance ID, slot-definition ID, and this owned slot's upgrades or rolled properties when introduced. Two copies of the same definition have different IDs and independent upgrades.
3. WheelDefinition (the frame definition): stable content ID, slot positions/count, compatibility/capacity constraints, supported role, and base wheel/presentation references. Define only existing approved constraints; this refactor does not authorize new capacity or trait gameplay.
4. WheelInstance: stable unique instance ID, frame-definition ID, this wheel's upgrades, and equipped slot references. The owned wheel can also be called the owned frame; separate Wheel and Frame owned entities are unnecessary until the design actually needs both.
5. Loadout: an explicit mainWheelId and ordered supportWheelIds. Reordering changes this list, not wheel identity. Owning an item and equipping it are separate concepts.

Use distinct TypeScript ID types or consistently named fields so instance IDs cannot accidentally stand in for definition IDs or position indexes. Branded IDs are optional; a UUID dependency is not required. Stable allocation that remains unique within the save is sufficient for local play; revisit cross-profile identity before cloud merging is introduced.

### Relationships and sources of truth

- Store each owned instance once and resolve references through typed lookup helpers. Dictionaries keyed by instance ID are reasonable; arrays remain acceptable if lookups/invariants stay explicit.
- A wheel position contains a slot-instance reference, not a duplicated mutable slot object. An inventory reference likewise points to the canonical owned slot.
- Maintain one authoritative placement representation. If using both inventory IDs and equipped position IDs, enforce exclusive/exhaustive placement in atomic engine actions; do not also maintain a second mutable slot.location field.
- Main/support status comes from the loadout with compatibility validated against definitions. No behavior branches on instance IDs, user names, colors, or display labels.
- An operation such as adding pies or multiplying a target comes from the landed slot's typed effect definition and supported wheel rules. Do not assume every future support wheel has only one fixed operation because the prototype does.
- Presentation looks up definition/style references with optional instance cosmetics later. It must work for two copies of the same wheel definition. UI enumerates actual positions, compatible items, and loadout rather than assuming three named wheels.
- A starter-build definition plus creation helpers instantiate the approved opening inventory/loadout. Engine actions should not embed the complete starter content catalog.
- Defaults or a starter fixture may explicitly list four positions and the approved starter definitions. General actions/validators must not impose those counts on every future definition.
- Derived payout/capacity/compatibility uses the same helpers in engine, editor, and validation, with clear definitions. Validation still rejects unknown definitions and malformed references; data-driven does not mean trusting arbitrary saved rules.
- Keep angle/spin presentation state associated with the correct instance. Preserve accepted pending snapshots without recomputing their rewards under new content; completed results are session-only.

### Safe implementation sequence

The behavior-preserving identity refactor was regression-checked before applying the separately authorized empty-slot, tier-cap, continuous-angle, and GUI changes. Preserve this sequence for future schema/content work:

1. Capture existing build/payout/save fixtures and regression checks.
2. Add definitions, instance factories/lookups, and explicit loadout relationships.
3. Move starter construction and frame constraints into content; update engine, persistence, and UI consumers together.
4. For released versions, maintain backward-compatible migrations preserving IDs, upgrades, balances, lifetime earnings, order, angles, accepted outcomes, and accepted frozen inputs. Completed calculations are session-only by owner instruction. The owner-authorized schema-6 accounting reset is the latest specific exception, recorded above.
5. Validate migration for current and backup saves plus an in-flight spin. Preserve original records on failure and never silently reset a content revision mismatch.
6. Exercise two different owned wheel IDs using the same definition in isolated tests. This verifies architectural support without granting duplicate wheels or changing normal unlock rules.
7. Verify identical payouts and current player-visible behavior, then remove obsolete hard-coded branches and update the implemented-decision/status sections.

Keep identity refactors separate from intentional gameplay and visual changes. Tier-based slot caps, capacity units, empty positions, continuous landings, and the reference-based GUI are now explicitly authorized; other Roblox mechanics remain deferred.

## Implemented optional cloud boundary

The owner authorized Cloudflare Workers/D1 and confirmed Discord sign-in plus explicit Save/Load with a shared one-hour cooldown. server/worker.ts routes cloud API paths to server/cloud and falls back through ASSETS for other requests. wrangler.jsonc targets the confirmed existing spinnerincremental2 Worker and explicitly runs API routes before SPA fallback. Standard Request/Response/Web Crypto and a small structural D1 interface avoid a backend framework. auth.ts verifies stable Discord IDs and keeps tokens/secrets off the client. saves.ts uses canonical validation and conditional SQL for revision/cooldown changes, bounded last-request replay and previous-payload backup. Spins never make HTTP requests.

The public CloudPanel only handles explicit controls and one session-status request; local engine/runtime economics are unchanged. runtime/cloudLoad.ts stops/drains and locks before persistence/cloudRestore.ts atomically archives/replaces local checkpoints. Cancellation prevents stale writes/restarts and closes late database connections. Optional local reset stays in ignored tooling and reuses its archived import path; it is absent from production. Cloud availability, identity and server revision are separate from GameState/version 8 and its local write counters. Source configuration, limits, owner setup, tests and known replay limitations are maintained in CLOUD_SETUP.md. Prior deferred-online statements above describe the initial prototype scope; only this save/login boundary is now authorized.

npm run build emits frontend dist assets; npx wrangler deploy bundles server/worker.ts separately under the existing Git integration. npm run cloud:build performs the same Worker bundling as a dry run. Server code is not placed in static assets, and public/.assetsignore excludes stray old server bundles. Root config preserves dashboard variables and leaves custom-domain routes managed there; the production D1 binding must be declared with its actual owner-provided ID. wrangler.local.jsonc contains a disposable local ID only. No Pages adapter, second Worker or placeholder production database is used.

## Server player profiles

player_profiles is normalized account metadata in D1, linked by verified Discord ID without entering GameState/schema 8. Migration 0002 reserves AUTOINCREMENT ID 1 for the required OWNER_DISCORD_ID; other registrations allocate 2 onward without consuming IDs on repeat login. A trigger guards assigned identities. NFKC/lowercase unique keys and conditional timestamp updates atomically enforce name uniqueness and the rolling 24-hour rename limit, with no owner bypass. OAuth refreshes a validated Discord CDN avatar URL without replacing aliases or cooldowns. Existing cloud payloads remain byte-for-byte unchanged by the additive migration.

CloudAccountProvider shares session metadata between Settings and sidebar controls, guards stale refreshes, and merges independently arriving profile/save responses. Settings owns sign-in/out and name editing; the sidebar retains save/load. Account requests are user-driven or lifecycle refreshes, never per-spin. Account metadata errors do not become cheating flags. docs/objects/PLAYERS.md owns the full object/API contract; CLOUD_SETUP.md records production setup and verification.

## Quality/purity calculation and navigation boundary

Schema 9 adds owned quality/purity integers 1..20 and saved Hide Maxed (fresh/legacy default On), preserving schema-6/7/8 progress and accepted spins through explicit paired checkpoint migration. game/itemMath.ts owns intrinsic values, derived slot capacity and item prices; calculationV2.ts freezes format-7 quality-level and Resource/Support wheel scaling. Formats 5/6 remain in calculationV1.ts with their original operands. Price revisions wheel-1/2/3 distinguish retained payments from future quotes, without fabricated individual refunds. Global rules-2 prices and refund scope are unchanged. Frozen format-7 landings carry ratings and wheel type independently of current definitions.

UI-only itemSelection.ts resolves Inventory → Build focus from ownership/loadout. It does not equip or save anything. Mounted slots may preview inactive owned wheels; explicit Add Support alone activates them. Shared ItemThumbnail/ItemAttributeFilters keep both lists consistent; source navigation mounts unfiltered content and scrolls its selected row into view. Hide Maxed uses the existing preference action path and can change during a pending spin. Slotcha acquisition now has the explicit separate boundary below; modifier gameplay remains undefined.

## Slotcha acquisition boundary

content/slotcha.ts owns separate readonly type/quality/purity/base tables and the explicitly free/no-cooldown testing policy. game/weightedWheel.ts maps cumulative weights to the same angular sectors used in rendering. game/slotcha.ts accepts a self-contained four-stage interpretation-2 snapshot and grants one owned slot atomically after 16000 ms (retained v1 uses 12000 ms). slotchaValidation.ts checks frozen meaning/domains/weighted geometry independently of current tables. Typed Slotcha state/counters are separate from Play; no currency rewards, criticals or new owned wheels arise from acquisition selectors.

Owned slots now carry baseValue; entities.slotEffect resolves immutable type metadata plus that owned base. All current production/price/capacity consumers use it; Play format-7 snapshots already copy the resolved effect, so no arithmetic interpretation is changed. Schema 10 uses explicit owned-base Amount tuples and a typed slotchaCodec; older supported checkpoints retain prior bases through legacyItemBase’s frozen mapping and get empty acquisition state. Paired migration/recovery remains atomic without reset or price refund.

The existing controller keeps separate monotonic anchors for Play and Slotcha, serializing their commits through the same repository/Web Lock. Stages animate/reveal locally without per-frame saves or HTTP; only acceptance and final grant persist. Reload seeks one accepted sequence; no rerolls or repeated offline acquisition. Acceptance reserves one inventory/ID position, and other grants respect it. Existing capacity and 256-owned-slot guards remain. The optional local tooling renders a private 100-result control only in development serve; its generator loop/tests/replacement code stay ignored and excluded from production. Object contract: objects/SLOTCHA.md.

## Capacity and acquisition presentation follow-up

game/slotchaTiming.ts is the shared accepted-clock phase/duration source for runtime and UI: v1 retains 12 seconds; v2 adds one-second holds after each three-second spin. content/slotNames.ts freezes v2 weights/vocabulary; game/slotNames.ts derives appearance from accepted inputs without economic rounding or runtime random draws. The codec explicitly stores v2 pause/color/word index. No new Play interpreter or gameplay modifier is introduced.

persistence/capacityMigration.ts isolates the former consumed-capacity rule and the approved ordered overflow return. The decoder first runs complete source validation using only that former capacity calculation, then reconciles, then validates the current result. Old malformed ownership/builds are not sanitized by migration. Existing paired transactions archive/rollback both checkpoints. Current schema validation always uses current capacity, never the migration override.

ui/itemFilters.ts owns pure shared subtype/rating matching and owned-only option domains. Six controls form a 3×2 grid below separate sorting controls. ClearNotifications dispatches a typed presentation action through the existing atomic save path; it does not clear other contexts or touch economic/pending data. Build retains its responsive stacked fallback with equal desktop columns.

## Disposal and economic currency registration

game/scrapping.ts owns the typed disposal reward/eligibility/mutation on the engine’s transaction clone. Both UI reward titles and the action use scrapValue, avoiding a second capacity calculation. Existing pending-Play/build save locks, canonical validation and atomic commits apply. Mounted slots return intact when an inactive wheel is consumed; deleted source notifications are pruned. UI itemSelection resolves missing formerly selected objects without mutating placement.

CURRENCIES now registers three cost/balance currencies; SPIN_CURRENCIES retains two supported Play resource currencies, preserving accepted interpretations. Frozen validators/readers and catalog checks reject unsupported Scraps landings. game/currencies.ts maps IDs to lifetime fields; central presentation metadata owns labels/order. Schema 12 explicitly serializes new funds and s-coded payment/refund maps, preserving earlier source domains and archived transitions. No new global rules revision or SQL schema. Private currency editing remains entirely under ignored tooling, using existing stop/drain/lock/revision/archive replacement and cancellation.

## Opening guide and time baseline

content/guide.ts owns immutable owner copy, game/guide.ts the sticky sequence/category/screen predicates, and optional UpgradeDefinition.visibility uses shared minimum-step conditions checked once in catalog validation and at purchase dispatch. Quests/Welcome/Stats are small UI components, not economic controllers. Future edits to PROGRESSION_GUIDE.md need an owner implementation request.

game/actionRules.ts replaces the blanket pending-spin lock with active-placement/loadout checks. Upgrades may mutate current levels while pending snapshots retain original effect operands, criticals and duration. UI buttons use matching checks; inactive-wheel editing remains available.

game/playtime.ts separates saved counters from clock injection. Controller counts only loaded control tenure, includes background elapsed, checkpoints through normal saves/every 15 seconds, and drains a best-effort final sample on release. Total age also includes offline wall time; Stats projects once per second. Time never changes economics/spin anchors. Transfers capture the final drained revision; private non-restorative tools retain drained time. Browser lifecycle ownership prevents duplicate active credit; abrupt termination can lose unsaved time. PLAYTIME.md owns fields/limits.

Owner-approved schema-13 reset archives recognized old pairs atomically, with future-header and mixed-baseline protection. Public current decoding/transfers refuse discarded progress; a separate legacy archive inspector validates prior cloud records before explicit replacement. No historical earnings/time reconstruction or invented release-price refunds. Future new-baseline saves retain preserving-migration obligations.

Guide hints derive from pure game/guideHints.ts predicates and the current quest/unlock state. The optional saved visited-destination list contains stable semantic IDs; UI labels and DOM order do not drive it. GuideBadge is presentation only. Navigation batches its screen/default-category acknowledgement into one ordinary saved action, without racing a second purchase action; global purchases clear their own first-purchase marker through the existing purchased level. Green guide markers and red item notices remain separate sources.

## Combo/capacity update (schema 14)

The approved preserving transition validates schema-13 source frame sizes and retained wheel-1/2/3 payments before expanding supports and initializing new records. Normal paired migration archives pre-combo-update-v14 and rolls back atomically. New payments use wheel-4; no individual refund/reset is invented. Format 8 freezes slot colors, combo history/input levels and current critical base 2. Reuse the original reward AST builder with an explicit post-critical global factor; retained interpreters keep unchanged defaults. Owned history advances only on exactly-once settlement. COMBOS.md and SAVE_COMPATIBILITY.md own details. Source-13 pending geometry is retained independently of the new current frame shape.

Capacity remains derived: definition base plus the shared level bonus. No duplicated mutable budget field. Shared helpers drive legality, validation, lists, sorting and effect previews. Current upgrade contributions are pure presentation; never parse those labels for effects. Unaffordable cards can acknowledge highlights without executing a purchase. Guide preferences/quest acknowledgements are explicit typed optional metadata. Empty unlocked support circles are UI only; result modes affect visibility without storing completed history or changing time/rewards.


Current follow-up: state schema 15 / Play interpretation 9. Typed owned slots/wheels persist readonly scrapProtected; prior schema-14 provenance is initialized conservatively under the owner-approved transition. New occupied landings alone can be critical; combo growth keeps the first 1.1 flat, and Combo Rotations appends capped per-wheel counts outside multipliers. Retained format 8 dispatches to game/combosV1.ts; older accepted outcomes stay frozen. Both current and backup migrate atomically with archival. See FORMULAS.md, SAVE_COMPATIBILITY.md and the slot/wheel/combo contracts. Sector SVG fills use owned slot palettes, while exact tooltips and shared presentation rounding leave arithmetic unchanged.

Current multiplier correction: Play format 10 dispatches intrinsic multiplication through game/calculationV3.ts using q×b/100. Accepted formats 7..9 continue through calculationV2.ts and intrinsicSlotValueV1 using q×b/5; addition/resource behavior, combo/critical rules and state schema 15 are unchanged. Both frozen snapshot validation and wire decoding select the handler by accepted interpretation. No reset or balance rewrite.


Collection navigation uses a small typed session cache (ui/uiSession.ts) with independent Inventory/Build × Slots/Wheels filters, Inventory's per-kind item IDs and Build's workbench/list selections. Components unmount normally; hidden screens do not keep calculating expensive upgrade quotes. Each hook retains local React state and writes its session entry through the cache API, so selection changes are retained even when navigation happens in the same event. Nothing is stored in the economy/codec. Explicit item-focus request counters distinguish Open/Equip from ordinary tab returns; filters reset only when a new requested item is hidden. Build's Open target and warmer highlight share the same last-selection source.

Owner glossary policy: when implementing new content, register necessary glossary sections and their explicit unlock conditions with contents exactly TBA. Preserve existing owner-written explanations. Slotcha schema-16 choices are pure transitions; runtime owns injected time/randomness, codec validates frozen attempts, and UI never grants candidates directly.

Leaderboards use a separate authenticated stats-report/read service, not gameplay mutations or cloud-save uploads. Canonical lifetime amounts are published initially, every 15 minutes while loaded, or on manual Refresh. D1 owns one-minute submission gating and exact top-100 ranking. Optional public browser caching and cancellable UI service lifetime are isolated from GameState/IndexedDB. Maintain objects/LEADERBOARDS.md when its schema/API/reporting policy changes.

## Explicit progress reset

Pi-confirmed reset is separate from preserving Cloud Load. Server challenge verification and a single conditional SQL UPDATE/trigger atomically erase only the authenticated account’s cloud snapshots and leaderboard report. A durable local reset intent precedes the remote commit, and the controller’s optional before-load hook resumes it under normal runtime control before any old-state publication. Local replacement clears all gameplay archives in one transaction, with no undo archive. Cloud revision and independent progress-generation fences reject stale cloud writes and in-flight leaderboard reports. Identity is retained. Pi is bundled server-only; the browser receives a challenge and verification result, not the dataset. See objects/PROGRESS_RESET.md.


## Collection QoL / currency-specific growth follow-up

Current schema17 explicitly persists wheelScrapUnlocked. game/scrapping.ts supplies shared pure eligibility, warning/count and payout selectors; the engine rechecks confirmations on its transaction clone. Native ScrapDialog captures identity/count and cancels safely; provenance flags are retained on disk without controlling current eligibility. itemFilters.ts owns session-only view/sort/Build defaults; lists sort copies, leaving canonical acquisition/loadout order intact. Grid uses existing ItemIcon and selection contracts.

New Play11 dispatches to calculationV4.ts: pie/non-pie Resource wheel factors differ, while support growth and arithmetic grouping stay unchanged. Retained calculationV1/V2/V3 interpreters remain frozen for supported accepted snapshots. Pending codec and snapshot validation select explicitly by version; no English label chooses semantics. Whole-checkpoint migration archives the raw pair and preserves progress, reset-intent/generation isolation and exactly-once pending settlement. See SAVE_SCHEMA.md / FORMULAS.md.


## Current non-pie reward/scale boundary

calculationV5.ts owns non-pie source terms and true/local factors; resourceRewards.ts collects additive sources in order and attaches only subsequent targeting multipliers before one logarithmic compression with global critical/combo factors. The existing frozen pie/travel/flat-combo calculator is reused with non-pie operations projected out, so no enormous obsolete linear non-pie payout is computed and discarded. Actual payout ASTs preserve source IDs, units, argument/base and grouping; semantic reward selections include source identity to disambiguate repeated contribution categories. Older interpreters remain frozen.

content/guiScale.ts owns the integer preference contract. GuiScaleSettings keeps an uncommitted draft until Confirm, then uses a validated atomic gui-scale action. App supplies the preference as an explicit CSS variable; CSS continuously derives desktop zoom above720px from the preference and a1600px width reference, with a readability floor and18%-wide sidebars; no1280px/orientation scale switch remains. Logical height is compensated and phones retain native layout. fitListPreviews.ts measures unscaled row content for square previews, bounds unusually tall/narrow cases to preserve text space, and cleans up resize/mutation observers/styles on unmount. Grid sizing and thumbnail metadata stay shared presentation, not object/save data. No timer/global mutable notation state or economic rounding is added. Schema18 migrates the preference and preserves accepted outcomes; see SAVE_SCHEMA.md.


## Extended guide and notice semantics (schema19)

Guide steps10/11/12 now own Combo Game?, Decked and Loaded, and End game!!; pure predicates check purchased unlocks and filled currently equipped wheels. Quest copy/titles stay in content/guide.ts. guideHint emits only essential current-task green hints; guideNewNotice derives optional red unlock notices from existing saved acknowledgement metadata. App/ItemTabs suppress duplicate owned-item red markers, and section-level Glossary identities retain new-content notices after an earlier category visit. Visiting a category acknowledges only currently unlocked sections. No owner Glossary prose is edited.

The typed source guide reader freezes≤18 domains; guideTransition.ts runs only after complete validation. A paired atomic19 rewrite preserves raw checkpoints and all economics/accepted snapshots. Reset receipts compare validated original source revisions across the schema boundary. See SAVE_SCHEMA.md / PROGRESSION_GUIDE.md.
