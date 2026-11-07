# Slot Object Contract

Current state schema: 13 / encoding 1 / rules-2 / new calculation format 8 (retained formats 5/6/7 supported) / development-4. Update this document whenever slot parameters, defaults, derived properties, placement, validation, or persistence change. Math belongs in [FORMULAS.md](../FORMULAS.md).

## Reusable SlotDefinition

Definitions, nested effect data, and trait lists are readonly in TypeScript. Startup catalog validation checks unique/matching IDs, canonical positive effect bases, derived capacities, currencies/targets, references, and supported effect/level handlers before loading saves. Owned instances remain transaction data.

| Parameter | Type | Meaning / Current Values |
| --- | --- | --- |
| id | string | Stable known content identity; not an owned ID or display name. |
| name | string | Default name copied into a new owned slot. Current Pie Slot, Addition Slot, Multiplier Slot. |
| description | string | Player-facing effect explanation. |
| color | SlotColor ID | Readonly default copied into a new owned slot. Current bases: pie +1 brown, pie +3 white, addition green, multiplication blue. No color gameplay. |
| effect | typed SlotEffect | Resource, addition, multiplication, or future modifier metadata/default base below. |
| traits | readonly string[] | Current neutral Resource/Pies, Support/Add, Support/Multiply tags; no approved attribute colors or trait bonuses. |
| levelRule | quality-level / none | Current resource/add/multiply use quality-level intrinsic formulas. none preserves a fixed base; old resource-flat/support-percent are retained only in accepted format-5/6 snapshots. |

### SlotEffect Parameters

| Variant | Parameters | Behavior |
| --- | --- | --- |
| resource | type, currency, value | Adds its evaluated value to that currency. Pie defaults 1/3, rotation default 0.1; owned baseValue can be rolled independently. |
| add | type, target, value | Adds evaluated magnitude to the target. Current base 2; target main. |
| multiply | type, target, value | Multiplies the target total by evaluated magnitude. Current grant base 1.5; target main. |
| modifier | type, value | Reserved typed preview variant with no level scaling. Catalog/reward dispatch rejects it until behavior is defined and implemented; it cannot silently consume a playable landing. Ask for each new modifier's behavior. |

Playable slot currency is currently pies or rotations; scraps is disposal-only. Support target is main or an explicit supported currency. “Main” follows the main landed resource, with frame default currency for an empty landing.

## Owned SlotInstance

| Parameter | Type / Default | Contract |
| --- | --- | --- |
| id | string / allocated sN | Stable unique owned identity; hidden from ordinary player labels. |
| definitionId | known definition ID | Resolves immutable effect/content. |
| name | string / definition name | Owned display name; duplicates allowed. New Slotcha interpretation-2 rolls use the approved rating/base/color/type name; earlier names remain unchanged. |
| color | SlotColor / definition default | Saved owned cosmetic identity, independent of effect/definition. Palette: (light for all) Red, Orange, Yellow, Green, Blue, Purple, White, Gray, Black, Brown. New Slotcha rolls sample the approved weighted palette after parameter selection; earlier owned colors remain unchanged. White/black are softened. |
| level | safe integer / 1 | Cumulative level from 1 through tier × 100. |
| tier | safe integer / 1 | Controls max level and permitted slot prestiges. Tier acquisition remains undefined. |
| baseValue | positive canonical Amount / definition base | Owned b, authoritative for production/level price/capacity; Slotcha rolls it independently. |
| quality | integer 1..20 / 1 | Affects intrinsic production, level prices and capacity. Slotcha currently rolls 1..5; earlier grants remain 1. |
| purity | integer 1..20 / 1 | Affects level prices/capacity, not production. Slotcha currently rolls 1..5 independently of quality; earlier grants remain 1. |

There is no separate mutable prestige or location field. Prestige is derived from cumulative level. There is no wheel-style lastUpgradeCost field on slots.

## Derived Properties and Rules

- Type: resource → Resource; add/multiply → Support; modifier → Modifier.
- Max level = 100 × tier. Completed prestiges = floor((level - 1)/100), max tier-1.
- Ordinary Buy Max stops at the current 100-level block. Manual Prestige advances 100→101 / 200→201, costs rotations, and retains cumulative level effects. Tier 1 stops at 100. See the formula master for costs.
- Evaluated value derives intrinsic production from base/level/quality, then keeps Tasty flat, Scrumptious, Economic and wheel scaling separate. Inventory previews omit wheel scaling; equipped spin evaluation includes its wheel. Critical scaling is global after chaining.
- Exactly one location: inventory reference or one wheel position, including positions on inactive owned wheels. Placement text distinguishes inactive and active wheels by instance name.
- Replacement/removal is free, checks compatibility/capacity atomically, and preserves ID/name/level/tier/quality/purity.
- Fresh slots: four mounted 1/3/1/3 pie slots plus one spare base-1 slot. Support unlocks grant new uniquely allocated slots mounted to newly owned inactive support wheels. The old repeatable 5-pie spare purchase is removed; the initial spare remains. Spinning for Slots unlocks four-stage Slotcha acquisition. The 256-owned-slot limit is an engineering guard.
- Individual/global upgrades may proceed during an accepted spin; accepted operands stay frozen. Active placement changes wait; inactive-wheel contents may be edited.

## Persistence and Snapshots

Canonical instances live once in GameState.slots. inventory and WheelInstance.slots contain references, never mutable copies. Validation checks known definitions, known palette color IDs, IDs, tiers/levels/caps, quality/purity integer bounds, exhaustive exclusive ownership, compatibility, and capacity.

Accepted pending landing snapshots retain copied slot identity/name/level/tier, quality/purity for format 7, effect/target/level rule, operation/currency, base/evaluated value, and geometry. The explicit compact codec rebuilds semantic calculations from frozen inputs under the supported interpreter and checks accepted totals. Later upgrades, movement, prestige, or definition/name changes cannot replace accepted inputs. Completed explanations remain in memory only until refresh.

Amounts use canonical decimal strings in memory and normalized mantissa/exponent pairs on disk. No production player save import/export or normal-game debug grants. Owner-only Git-ignored local transfers use the same canonical contracts; see SAVE_COMPATIBILITY.md.

Encoding 1 selects every declared slot field explicitly: i=id, d=definitionId, n=name, l=level, t=tier, c=color, q=quality, p=purity, b=baseValue Amount tuple. baseValue is an explicitly encoded owned-slot Amount. Unknown extras, including a non-economic value field, are discarded without currency conversion. Future real fields require a codec/contract/version update. Pending Amounts use canonical tuples; no recursive calculation trees or completed history are persisted. See SAVE_SCHEMA.md for tuple fields and SAVE_COMPATIBILITY.md for preserved schema-6/7/8 inputs, deterministic older colors, and global refund scope. The owner-approved reset boundary remains discarded schemas 1–5 only; current progress is not reset.

Slot effect text is a one-way view from [presentation/calculations.ts](../../src/presentation/calculations.ts), with currency names/units and exact-value titles supplied through the [Formatting Contract](../FORMATTING.md). Play sector labels round values ≥100 to whole numbers in the selected notation; editor/inventory effects retain detail, and SVG titles remain exact. Compact explanations aggregate eligible factors and flat subtotals without rewriting accepted traces. Individual values, level effects, capacity, affordability, and serialization remain unchanged; no formatted string is an object parameter or economic input.

Sources: [types.ts](../../src/game/types.ts), [entities.ts](../../src/game/entities.ts), [catalog.ts](../../src/content/catalog.ts), [costs.ts](../../src/game/costs.ts), [schema.ts](../../src/persistence/schema.ts).

Inventory presents Buy 1 / Buy Max as two equal-height columns. Each displays its validated price, quoted level progression and current → quoted effect. The Max price is the quote's cumulative consecutive cost. presentation/upgradePreview.ts creates a non-mutating level view through the existing slot text/calculation path (Inventory still omits wheel scaling). Previewing never pays, grants levels or writes saves; Max still stops at prestige boundaries.

Derived capacity uses base/type/quality/purity (minimum 1), never current level; formulas and log10/fallback domains are in FORMULAS.md. Out-of-range owned/frozen ratings are local inconsistencies (ITEM_QUALITY_PURITY), not proof of cheating. Schema 9 adds q/p=1 to preserved progress and freezes them in new format-7 pending landings. Old pending formats keep their original interpretation.

Inventory and Build share a square thumbnail: tier bottom-left, Q top-right, P bottom-right, with full-name tooltips and owned-only rating dropdowns (Any plus sorted values currently owned). Multiplier text includes items. Inventory’s fixed bottom-right Equip/Equipped button navigates to Build without changing ownership; mounted slots focus their wheel/position even if inactive. Build stays locked until Another one?. Navigation mounts unfiltered lists and reveals the selected source; manual filters remain available.

Slotcha rolls Pies/Rotations/Addition/Multiplier slots with independent quality/purity and positive owned baseValue; see SLOTCHA.md. Definitions supply type/target/default name/color, while slotEffect overlays only the owned base. Starting slots retain old bases through a preserving schema-10 transition. Accepted Play traces already freeze their copied effect base, so interpretation 7 is unchanged. Fractional bases can produce explicitly Free floored ordinary levels. Rotation Resource rewards stay separate from physical travel within the same calculation tree.

The shared Inventory/Build filter area has Sort/Direction above a 3-column ×2-row grid: availability/type/subtype, then quality/purity/condition. Resource subtypes are Pies/Rotations; Support subtypes are Addition/Multiplier. Exactly, At Least and At Most apply to both ratings. Changing parent type resets subtype. Color chips remain separate. Clear Notifications at the heading clears both slot/wheel source groups for this screen, preserves the other screen and Slotcha sources, works while dots are hidden, and can run during an accepted Play spin.

Schema 11 clamps the scaled logarithmic capacity term before multiplying ratings. With owner approval, old supported saves are validated under their original capacity rule, then positions are scanned in order: keep each fitting slot, replace overflow references with null and append those IDs to inventory. Every owned parameter, accepted outcome and balance is retained. Current schema-11 over-capacity data is rejected, not silently repaired. See SAVE_COMPATIBILITY.md.

Inventory’s bottom-left Scrap button is enabled only for an unequipped slot and outside accepted Play. It consumes the owned slot/reference, clears its Inventory/Build unread sources and grants derived capacity as scraps in one save; mounted slots on inactive wheels are also protected. No level/payment refund or ID reuse. An inactive wheel can instead be scrapped, returning its slots unchanged to inventory. The selected UI source may disappear; Build focus falls back safely to owned content. See CURRENCIES.md and FORMULAS.md.

Slot Scrap is visible/allowed only after Spinning for Slots. Unequipped slots may be scrapped during Play; mounted slots cannot be scrapped on active or inactive wheels. Wheels remain unscrappable until a future earning unlock. The first unlocked multiplier now has owned base 1.5 (intrinsic 1.8 at Level 1/Q1); Slotcha multiplier bases stay 1.6..2.5. Previous owned progress is cleared only through the explicit approved schema-13 archive/reset.

Schema-14 individual level prices additionally multiply by 10^(purity+quality−2), after the original floor. Quality/purity 1 stays unchanged. A floored zero remains explicitly Free; slot-prestige prices are unchanged. Current/Max quotes, affordability and commits share that exact price. Existing levels/spending are preserved without an invented refund. Capacity formulas and slot production are unchanged in this update; the containing wheel's budget can now grow through its own levels.
