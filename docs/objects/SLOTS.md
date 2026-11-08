# Slot Object Contract

Current state schema: 18 / encoding 1 / rules-2 / new calculation format 12 (retained formats 5/6/7/8/9/10/11 supported) / development-4. Update this document whenever slot parameters, defaults, derived properties, placement, validation, or persistence change. Math belongs in [FORMULAS.md](../FORMULAS.md).

## Reusable SlotDefinition

Definitions, nested effect data, and trait lists are readonly in TypeScript. Startup catalog validation checks unique/matching IDs, canonical positive effect bases, derived capacities, currencies/targets, references, and supported effect/level handlers before loading saves. Owned instances remain transaction data.

| Parameter | Type | Meaning / Current Values |
| --- | --- | --- |
| id | string | Stable known content identity; not an owned ID or display name. |
| name | string | Default name copied into a new owned slot. Current Pie Slot, Addition Slot, Multiplier Slot. |
| description | string | Player-facing effect explanation. |
| color | SlotColor ID | Readonly default copied into a new owned slot. Current bases: pie +1 brown, pie +3 white, addition green, multiplication blue. Owned colors also identify combo matches. |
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
| scrapProtected | readonly boolean / false on ordinary acquisitions | Legacy starter/grant provenance. Still encoded as z; no longer blocks disposal. |
| id | string / allocated sN | Stable unique owned identity; hidden from ordinary player labels. |
| definitionId | known definition ID | Resolves immutable effect/content. |
| name | string / definition name | Owned display name; duplicates allowed. New Slotcha interpretation-2 rolls use the approved rating/base/color/type name; earlier names remain unchanged. |
| color | SlotColor / definition default | Saved owned palette/combo identity, independent of effect/definition. Palette: (light for all) Red, Orange, Yellow, Green, Blue, Purple, White, Gray, Black, Brown. New Slotcha rolls sample the approved weighted palette after parameter selection; earlier owned colors remain unchanged. White/black are softened. |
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

Slot effect text is a one-way view from [presentation/calculations.ts](../../src/presentation/calculations.ts), with currency names/units and exact-value titles supplied through the [Formatting Contract](../FORMATTING.md). Play and Build wheel labels share magnitude precision: >99 whole, >9 tenths, otherwise three significant figures. Result popups/Play earnings follow it too; Inventory retains its detailed effect format and SVG titles remain exact. Compact explanations aggregate eligible factors and flat subtotals without rewriting accepted traces. Individual values, level effects, capacity, affordability, and serialization remain unchanged; no formatted string is an object parameter or economic input.

Sources: [types.ts](../../src/game/types.ts), [entities.ts](../../src/game/entities.ts), [catalog.ts](../../src/content/catalog.ts), [costs.ts](../../src/game/costs.ts), [schema.ts](../../src/persistence/schema.ts).

Inventory presents Buy 1 / Buy Max as two equal-height columns. Each displays its validated price, quoted level progression and current → quoted effect. The Max price is the quote's cumulative consecutive cost. presentation/upgradePreview.ts creates a non-mutating level view through the existing slot text/calculation path (Inventory still omits wheel scaling). Previewing never pays, grants levels or writes saves; Max still stops at prestige boundaries.

Derived capacity uses base/type/quality/purity (minimum 1), never current level; formulas and log10/fallback domains are in FORMULAS.md. Out-of-range owned/frozen ratings are local inconsistencies (ITEM_QUALITY_PURITY), not proof of cheating. Schema 9 adds q/p=1 to preserved progress and freezes them in new format-7 pending landings. Old pending formats keep their original interpretation.

Inventory and Build share a square thumbnail: tier bottom-left, Q top-right, P bottom-right, with full-name tooltips and owned-only rating dropdowns (Any plus sorted values currently owned). Multiplier text includes items. Inventory’s fixed bottom-right Equip/Equipped button navigates to Build without changing ownership; mounted slots focus their wheel/position even if inactive. Build stays locked until Another one?. Navigation preserves per-screen/category filters and selections. Explicit Open/Equip reveals the requested item, resetting filters only if they hide it.

Slotcha rolls Pies/Rotations/Addition/Multiplier slots with independent quality/purity and positive owned baseValue; see SLOTCHA.md. Definitions supply type/target/default name/color, while slotEffect overlays only the owned base. Starting slots retain old bases through a preserving schema-10 transition. Accepted Play traces already freeze their copied effect base, so interpretation 7 is unchanged. Fractional bases can produce explicitly Free floored ordinary levels. Rotation Resource rewards stay separate from physical travel within the same calculation tree.

The shared Inventory/Build filter area has Sort/Direction above a 3-column ×2-row grid: availability/type/subtype, then quality/purity/condition. Resource subtypes are Pies/Rotations; Support subtypes are Addition/Multiplier. Exactly, At Least and At Most apply to both ratings. Changing parent type resets subtype. Color chips remain separate. Clear Notifications at the heading clears both slot/wheel source groups for this screen, preserves the other screen and Slotcha sources, works while dots are hidden, and can run during an accepted Play spin.

Schema 11 clamps the scaled logarithmic capacity term before multiplying ratings. With owner approval, old supported saves are validated under their original capacity rule, then positions are scanned in order: keep each fitting slot, replace overflow references with null and append those IDs to inventory. Every owned parameter, accepted outcome and balance is retained. Current schema-11 over-capacity data is rejected, not silently repaired. See SAVE_COMPATIBILITY.md.

Inventory’s bottom-left Scrap button is enabled only for a scrap-eligible unequipped slot after Slotcha unlocks. It consumes the owned slot/reference, clears its Inventory/Build unread sources and grants derived capacity as scraps in one save; mounted slots on inactive wheels are also protected. No level/payment refund or ID reuse. An inactive wheel can instead be scrapped, returning its slots unchanged to inventory. The selected UI source may disappear; Build focus falls back safely to owned content. See CURRENCIES.md and FORMULAS.md.

Slot Scrap is visible/allowed only after Spinning for Slots. Unequipped slots may be scrapped during Play; mounted slots cannot be scrapped on active or inactive wheels. Wheel scrapping now unlocks permanently after four owned wheels (see WHEELS.md). The first unlocked multiplier now has owned base 1.5 (intrinsic 1.515 at Level 1/Q1); Slotcha multiplier bases stay 1.6..2.5. Previous owned progress is cleared only through the explicit approved schema-13 archive/reset.

Schema-14 individual level prices additionally multiply by 10^(purity+quality−2), after the original floor. Quality/purity 1 stays unchanged. A floored zero remains explicitly Free; slot-prestige prices are unchanged. Current/Max quotes, affordability and commits share that exact price. Existing levels/spending are preserved without an invented refund. Capacity formulas and slot production are unchanged in this update; the containing wheel's budget can now grow through its own levels.


Schema 15 persists readonly scrapProtected explicitly as z. Fresh starter slots, including the unused spare, and both upgrade-granted slots are true. Ordinary/Slotcha acquisitions default false. Protection survives moves, upgrades and refresh; it is checked in the engine and disables Inventory Scrap with a reason. Slots mounted anywhere remain separately ineligible. Legacy saves lack provenance: protect surviving starter IDs plus default-quality/purity/base/color candidates for each purchased grant, conservatively including ambiguous matches. Do not infer origin from names or recreate deleted slots.

Wheel sectors use the owned slot palette, not alternating wheel-frame shades. Black slots use light text for contrast; empty positions blend into the page. Current accepted slot color remains frozen for combo semantics. Historical one-position geometry uses its saved position count, independent of expanded current frames.

Current format 10 uses q×b/100 for intrinsic multiplier growth; addition keeps q×b/5. Existing owned bases/levels/ratings/prices are unchanged. Inventory, upgrade previews and future spins use the corrected formula; accepted formats 7..9 retain their original multiplier payout. Exact formulas and worked examples live in FORMULAS.md.


Current slot level quotes use the clamped half-purity factor 10^max(0,q+floor(p/2)−2) after flooring. The earlier full-purity factor remains historical documentation for wheel-4 payments; slot lifetime levels and balances are preserved without refund/reset. Prices/global upgrade/slot prestige scopes are unchanged.

Inventory remembers its last slot and wheel independently. Build remembers both its left-list slot and selected wheel position: Open follows the most recent source, shown in warm orange; the retained other selection remains yellow. Slot filters (sort/direction, placement, type/subtype, Q/P/condition, color) persist independently in Inventory and Build across screen/subtab remounts. Explicit incoming item focus may clear hiding filters; ordinary navigation never resets them. This is session-only UI state, not new save data.


Inventory Rename edits only an owned instance's name through the validated rename-item action. The native modal preselects the current name and provides Cancel/Confirm, Enter submission and Escape cancellation. Names are trimmed, nonempty, at most the existing 128 UTF-16 units, and single-line; Unicode and duplicates are allowed. There is no item-name fee/cooldown or account-profile rename. Saving uses the existing name field with no schema change. Renaming active items during a spin is allowed: accepted snapshots retain original names/identity/calculations, and future spins use the new owned name. ID, base, levels, protection, ownership and loadout never change.

## Slotcha gift and unclaimed candidates (schema 16)

The Slotcha unlock grants four unequipped slots once: Pie b=2.5, Rotation b=1.5, Addition b=3, Multiplier b=1.8; each is Level/Tier/Quality/Purity 1 with weighted random color/generated name. These ordinary gift slots are scrappable; prior protected starter/support grants retain their protection. Acquired interpretation-4 candidates are not owned objects until Claim, cannot equip/upgrade/scrap, and consume one reserved position/ID. Reroll replaces their frozen full result for the approved escalating Scrap cost; no ownership duplication or partial grant. See SLOTCHA.md and FORMULAS.md.


## Current collection scarcity rules (schema 17)

Slotcha unlock still gates slot disposal. All unequipped slots, including starter/grant slots, are eligible except the last owned Resource slot. Count every owned slot, mounted or not, across both pie/rotation subtypes. At category counts≤4 warn before disposal; Resource count1 blocks outright. Support/Modifier may reach zero. The Yes/No modal defaults focus to No, Escape cancels, and confirmation binds item identity/current category count; stale confirmations reject without payout. Scrap prices/production/capacity are unchanged. Earlier protection descriptions document historical behavior, superseded by these rules.

Capacity sorts by derived slot cost; Recent uses acquisition array order, newest first when selected. List/Grid shows either existing summaries or only square icons, retaining names/effects as accessible labels, selection and unread badges. Session preferences are independent per screen/category. A newly loaded Build Resource/Support wheel selects that slot type, preserving remaining filters; manual overrides last until switching the loaded wheel. No sorting mutates canonical ownership/order. Resource slots on Resource wheels now receive pies2^L or non-pies1.5^L; Support scaling stays1.4^L. Intrinsic slot math and accepted outcomes are unchanged.


Collection thumbnails retain11px T/Q/P and centered×1.15 artwork; wheels omit tier. In List, square previews now follow row content height, capped at34% of row width for unusually long names/narrow layouts. List previews are centered vertically; Grid remains64px square. Desktop values stay in the upper-right cell; phones retain stacked values for readable names. A shared observer follows wrapping/filter/view changes and releases observers/styles on unmount. Desktop scale is continuous above720px, with the saved preference and a1600px width reference; the phone layout remains native. Sidebars remain18%. No object field, ownership, reward or serialization change. See FORMULAS.md.


Play12 non-pie Resource-wheel true scaling is1+0.5×level, replacing compounded growth for future spins. Applicable other upgrade, Support-wheel, later multiplication-slot, critical and combo factors combine inside1+log10(M) once per additive source; source order/targeting stays meaningful. Intrinsic slot values/capacity/prices and pie arithmetic are unchanged. Displayed source values/previews and payout explanations share the semantic calculation helpers; pending5..11 keeps its own accepted interpretation. See FORMULAS.md.


## Type marks

Inventory/Build thumbnails (List/Grid) and the Inventory detail icon use a centered R for Rotation resources, + for Addition and × for Multiplication. Pie/empty/undefined Modifier slots have no new mark. Play/Build sectors put the same mark near the inner sector tip, outside the hub (24 SVG units on Play,15 in Build); numeric effect labels remain separate. Marks derive from typed effects/currency, never display names or colors. Pending/retained geometry uses its frozen effect when shown. Black slots use light ink. Marks are derived presentation only, not new instance/definition/save fields. Source: presentation/slotMarks.ts, ItemIcon, ItemThumbnail, WheelView.
