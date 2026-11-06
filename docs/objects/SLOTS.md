# Slot Object Contract

Current state schema: 8 / encoding 1 / rules-2 / new calculation format 6 (retained format 5 supported) / development-4. Update this document whenever slot parameters, defaults, derived properties, placement, validation, or persistence change. Math belongs in [FORMULAS.md](../FORMULAS.md).

## Reusable SlotDefinition

Definitions, nested effect data, and trait lists are readonly in TypeScript. Startup catalog validation checks unique/matching IDs, canonical nonnegative effect amounts, capacities, currencies/targets, references, and supported effect/level handlers before loading saves. Owned instances remain transaction data.

| Parameter | Type | Meaning / Current Values |
| --- | --- | --- |
| id | string | Stable known content identity; not an owned ID or display name. |
| name | string | Default name copied into a new owned slot. Current Pie Slot, Addition Slot, Multiplier Slot. |
| description | string | Player-facing effect explanation. |
| color | SlotColor ID | Readonly default copied into a new owned slot. Current bases: pie +1 brown, pie +3 white, addition green, multiplication blue. No color gameplay. |
| effect | typed SlotEffect | Resource, addition, multiplication, or future modifier data below. |
| capacityCost | nonnegative content number | Capacity consumed in a wheel; provisional current value 1. Always occupies one position. |
| traits | readonly string[] | Current neutral Resource/Pies, Support/Add, Support/Multiply tags; no approved attribute colors or trait bonuses. |
| levelRule | resource-flat / support-percent / none | Individual level behavior. Resource +1 per extra level; provisional support +10%; unspecified modifier no change. |

### SlotEffect Parameters

| Variant | Parameters | Behavior |
| --- | --- | --- |
| resource | type, currency, value | Adds its evaluated value to that currency. Current pie bases 1 and 3. |
| add | type, target, value | Adds evaluated magnitude to the target. Current base 2; target main. |
| multiply | type, target, value | Multiplies the target total by evaluated magnitude. Current base 2; target main. |
| modifier | type, value | Reserved typed preview variant with no level scaling. Catalog/reward dispatch rejects it until behavior is defined and implemented; it cannot silently consume a playable landing. Ask for each new modifier's behavior. |

currency is currently pies or rotations. Support target is main or an explicit supported currency. “Main” follows the main landed resource, with frame default currency for an empty landing.

## Owned SlotInstance

| Parameter | Type / Default | Contract |
| --- | --- | --- |
| id | string / allocated sN | Stable unique owned identity; hidden from ordinary player labels. |
| definitionId | known definition ID | Resolves immutable effect/content. |
| name | string / definition name | Owned display name; duplicates allowed. Future random naming is not implemented. |
| color | SlotColor / definition default | Saved owned cosmetic identity, independent of effect/definition. Palette: warm muted Red, Orange, Yellow, Green, Blue, Purple, White, Gray, Black, Brown. No random color rolls yet; white/black are softened. |
| level | safe integer / 1 | Cumulative level from 1 through tier × 100. |
| tier | safe integer / 1 | Controls max level and permitted slot prestiges. Tier acquisition remains undefined. |

There is no separate mutable prestige or location field. Prestige is derived from cumulative level. There is no wheel-style lastUpgradeCost field on slots.

## Derived Properties and Rules

- Type: resource → Resource; add/multiply → Support; modifier → Modifier.
- Max level = 100 × tier. Completed prestiges = floor((level - 1)/100), max tier-1.
- Ordinary Buy Max stops at the current 100-level block. Manual Prestige advances 100→101 / 200→201, costs rotations, and retains cumulative level effects. Tier 1 stops at 100. See the formula master for costs.
- Evaluated value keeps base, individual/type flats, support/type scaling, and wheel scaling separate. Inventory previews omit wheel scaling; equipped spin evaluation includes its wheel. Critical scaling is global after chaining.
- Exactly one location: inventory reference or one wheel position, including positions on inactive owned wheels. Placement text distinguishes inactive and active wheels by instance name.
- Replacement/removal is free, checks compatibility/capacity atomically, and preserves ID/name/level/tier.
- Fresh slots: four mounted 1/3/1/3 pie slots plus one spare base-1 slot. Support unlocks grant new uniquely allocated slots mounted to newly owned inactive support wheels. The old repeatable 5-pie spare purchase is removed; the initial spare remains. Spinning for Slots unlocks blank Slotcha only. The 256-owned-slot limit is an engineering guard.
- Build actions and economic purchases pause during an accepted spin. Presentation settings remain changeable.

## Persistence and Snapshots

Canonical instances live once in GameState.slots. inventory and WheelInstance.slots contain references, never mutable copies. Validation checks known definitions, known palette color IDs, IDs, tiers/levels/caps, exhaustive exclusive ownership, compatibility, and capacity.

Accepted pending landing snapshots retain copied slot identity/name/level/tier, effect/target/level rule, operation/currency, base/evaluated value, and geometry. The explicit compact codec rebuilds semantic calculations from frozen inputs under the supported interpreter and checks accepted totals. Later upgrades, movement, prestige, or definition/name changes cannot replace accepted inputs. Completed explanations remain in memory only until refresh.

Amounts use canonical decimal strings in memory and normalized mantissa/exponent pairs on disk. No production player save import/export or normal-game debug grants. Owner-only Git-ignored local transfers use the same canonical contracts; see SAVE_COMPATIBILITY.md.

Encoding 1 selects every declared slot field explicitly: i=id, d=definitionId, n=name, l=level, t=tier, c=color. There are no owned-slot Amount fields today. Unknown extras, including a non-economic value field, are discarded without currency conversion. Future real fields require a codec/contract/version update. Pending Amounts use canonical tuples; no recursive calculation trees or completed history are persisted. See SAVE_SCHEMA.md for tuple fields and SAVE_COMPATIBILITY.md for preserved schema-6/7 inputs, deterministic older colors, and global refund scope. The owner-approved reset boundary remains discarded schemas 1–5 only; current progress is not reset.

Slot effect text is a one-way view from [presentation/calculations.ts](../../src/presentation/calculations.ts), with currency names/units and exact-value titles supplied through the [Formatting Contract](../FORMATTING.md). Play sector labels round values ≥100 to whole numbers in the selected notation; editor/inventory effects retain detail, and SVG titles remain exact. Compact explanations aggregate eligible factors and flat subtotals without rewriting accepted traces. Individual values, level effects, capacity, affordability, and serialization remain unchanged; no formatted string is an object parameter or economic input.

Sources: [types.ts](../../src/game/types.ts), [entities.ts](../../src/game/entities.ts), [catalog.ts](../../src/content/catalog.ts), [costs.ts](../../src/game/costs.ts), [schema.ts](../../src/persistence/schema.ts).
