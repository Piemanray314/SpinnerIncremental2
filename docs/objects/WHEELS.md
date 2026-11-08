# Wheel Object Contract

Current state schema: 18 / encoding 1 / rules-2 / new calculation format 12 (retained formats 5/6/7/8/9/10/11 supported) / development-4. Update this document whenever wheel parameters, defaults, derived properties, placement, validation, or persistence change. Math belongs in [FORMULAS.md](../FORMULAS.md).

## Reusable WheelDefinition

Definitions and their compatibility/role lists are readonly in TypeScript. Startup catalog validation checks unique/matching IDs, finite nonnegative capacity, positive position count, known currencies/types/roles, and compatible starter/grant references before loading saves. Owned-wheel progression remains outside the global price-refund reset policy.

| Parameter | Type | Meaning / Current Values |
| --- | --- | --- |
| id | string | Known reusable content identity, separate from owned identity/name. |
| name | string | New-instance name: Basic Wheel or Basic Support. |
| description | string | Player-facing frame explanation. |
| color | color string | Placeholder wheel/list color: main warm neutral, addition support green, multiplication support blue. |
| type | Resource / Support / Modifier | Collection category and approved wheel-level scaling handler. No current Modifier frame. |
| baseValue | positive canonical Amount / 1 | Immutable b used for individual wheel-level pricing. Current definitions all use 1. |
| maxSlots | positive content integer | Number of equal angular positions, independently of capacity. Current main 4, addition support 5, multiplier support 6. |
| maxCapacity | content number | Mounted-slot budget, independent of position count. Base main 4, addition support 5, multiplier support 6; effective capacity adds level growth from FORMULAS.md. |
| compatibleTypes | readonly ItemType[] | Current main accepts Resource; supports accept Support. |
| roles | main/support array | Allowed active loadout role. Current resource frame main-only; current supports support-only. |
| defaultCurrency | Currency | Target currency when the main landing is empty. Current pies. Otherwise main-targeted supports follow the landed resource's currency. |

## Owned WheelInstance

| Parameter | Type / Default | Contract |
| --- | --- | --- |
| scrapProtected | readonly boolean / false for ordinary new acquisitions | Legacy starter/grant provenance. Preserved in z for compatibility; it no longer blocks disposal. |
| id | unique string | Stable owned identity; no effect/role branching on ID. |
| definitionId | known definition ID | Resolves frame rules/content. |
| name | string / definition name | Owned display name; duplicate names allowed. |
| level | nonnegative safe integer / 0 | Uncapped gameplay level; **no tier or prestige on wheels**. |
| quality | integer 1..20 / 1 | Affects level pricing. No random generation yet. |
| purity | integer 1..20 / 1 | Affects level pricing. |
| slots | (slot ID or null)[] | Exactly maxSlots references. null positions are legal. |
| combo | {color, count} / null,0 | Owned color history; see COMBOS.md. |
| angle | finite degrees [0,360) | Last settled play orientation; initial center offset from geometry helper. |
| lastUpgradeCost | Amount / 0 | Actual retained previous purchased wheel-level price in rotations; checked against its price revision and lifetime rotations. |
| priceRevision | wheel-1 / wheel-2 / wheel-3 / wheel-4 / wheel-5 (new default) | Retained original / Level-0 ×100 / original quality-purity / full-purity post-floor / current clamped half-purity interpretations. Next purchase records wheel-5. |

A wheel has no duplicated mutable usedCapacity, active flag, support-order index, tier, max-level, or prestige field. Those relationships/values derive from definitions or loadout.

## Loadout and Progression

- GameState.wheels owns each instance once. Loadout stores mainWheelId and ordered supportWheelIds.
- Fresh games own/activate only the main wheel. Another one? grants an inactive addition support with its slot mounted; Multipliers! grants an inactive multiplication support with its slot mounted. Unlocks also raise active support capacity to 1 then 2.
- Additional Wheel Slot raises unlocked support capacity to 3/4/5/6; it grants no wheel. Actual support capacity derives from the three unlock upgrade levels.
- Activating requires an owned inactive support and free unlocked support capacity. Removing supports preserves their mounted slots. The main wheel cannot be removed.
- Replacement exchanges compatible active wheels or activates the selected stored wheel in the loaded active position. Active-to-active swaps check both roles.
- Used capacity sums mounted slot costs. Replacing a slot reclaims outgoing cost before checking incoming cost. Max Slots and Max Capacity are checked independently.
- Every active wheel spins and consumes its critical sample. Empty landings contribute physical travel but cannot be critical.
- Level scaling is 2^level for pies and1+0.5×level as the true non-pie factor on Resource wheels, with raw1.4^level for Support wheels (inside the non-pie other-factor product) (including multiplication magnitude); fresh Level 0 means ×1 and 0% individual critical chance. Each wheel level also adds one critical percentage point. Future modifier scaling requires an explicit decision; default no change.

## Presentation and History

Play names/colors resolve through the actual owned instance/known definition. With no active supports, the main wheel uses the wider solo layout. With supports, wide Play content places the main wheel on the left and a compact support grid on the right, centered together as one group with a fixed 32px gap: up to three rows, with a second column from four active supports (six maximum). The main wheel is slightly smaller when two columns are needed; narrow content puts supports below. Play scrollbars are hidden, and desktop wheel sizes fit the available height. Supports scale for three rows, up to 220 CSS pixels across when space allows and omit idle Spin! hub text. Play sector labels round values ≥100 to whole numbers through the selected notation, while exact SVG titles and editor previews retain detail. Build places Previous/Next at the lower corners inside the right workbench. The wheel scales into the remaining space after controls/name/level/effect/support text, so the workbench itself does not scroll; the owned list scrolls separately. Compact layouts stack the list above the workbench. All Play result overlays use one HTML/CSS presentation outside the wheel SVG: 260-pixel width, 82-pixel minimum height, 24-pixel primary text, and 15-pixel critical text. The overlay is slightly wider than a support wheel, scales independently of the wheel geometry, and remains governed by the existing show-results preference/fade timing. Build presents a zero-degree upright-label preview without changing saved angle; selection strokes render above neighbors.

Accepted pending landing inputs retain wheel identity/definition/name/color/level, wheel type and owned/frozen quality/purity in formats 7/8, position count, selected index, from/travel/to, and critical roll/chance/hits. Frozen effect-upgrade levels, duration and accepted totals are stored once per spin. The codec rebuilds/validates the full semantic AST using the frozen interpreter without current definitions or rerolls. Refresh resumes the pending reward exactly once. Completed results are session-only.

## Validation and Serialization

Check unique IDs, known definitions, integer quality/purity 1..20, role/order references, maxSlots length, exclusive slot placement, compatible types, capacity budgets, active support capacity, finite angle, and purchased-level cost consistency. Initial Level 0 has lastUpgradeCost 0; an unaffordable next quote is not evidence of cheating.

Amounts use canonical decimal strings internally and decimal mantissa/exponent pairs on disk. Native levels, indexes, angles, and counters have engineering safe-number guards, not invented gameplay caps. Versioned saves archive/reset older development records only with explicit authorization; released versions require compatible migrations.

Encoding 1 selects owned wheel fields explicitly: i=id, d=definitionId, n=name, l=level, s=mounted references, a=angle, c=lastUpgradeCost Amount tuple, p=price revision code (1 wheel-1, 2 wheel-2, 3 wheel-3, 4 wheel-4), q=quality, u=purity. The existing p meaning is never reused for wheel purity. No calculation trees/history are saved. Frozen pending fields and their validation are in SAVE_SCHEMA.md; schema-6/7/8 transitions preserve purchased counts/payments and accepted operands as documented in SAVE_COMPATIBILITY.md. No individual spending refund is fabricated. Subsequent progress requires explicit compatibility handling; global price resets still exclude individual wheels.

Wheel levels/counts, slot labels, critical percentages, cost quotes, and scaling text use the [Formatting Contract](../FORMATTING.md). SVG titles expose exact effects; calculation explanations retain degrees versus rotations. Formatting never changes stored angles/travel, animation attributes, mounted ownership, level math, or save contracts.

Sources: [types.ts](../../src/game/types.ts), [entities.ts](../../src/game/entities.ts), [catalog.ts](../../src/content/catalog.ts), [progression.ts](../../src/game/progression.ts), [schema.ts](../../src/persistence/schema.ts).

Inventory's Buy 1 and Buy Max use equal-height columns with validated quoted prices (Max cumulative), level progression, current → quoted all-slot scaling, and current → quoted critical chance including Lucky Wheels. Both previews use the existing wheel scaling/percentage formatting; they do not mutate current levels, trigger rolls or alter costs.

Schema 9 preserves existing owned levels, last payments, balances, placements and pending outcomes, assigning q/p=1 to earlier items. Wheel-1/2/3/4 prices remain frozen for payment consistency; new purchases use wheel-5, current definition baseValue and owned ratings. Current first upgrade is 300 rotations at b=q=p=1, retaining ×100 after flooring. No individual refund or reset is fabricated. The established global refund policy is unchanged.

Inventory and Build use the same square preview with Q top-right/P bottom-right and no tier. Exact-quality/purity filters use Any or 1..20. Equip/Equipped navigates and selects without activating a wheel; an inactive wheel holding the selected slot can be previewed/edited without becoming active. Explicit Add Support still enforces unlocked positions.

Quality/purity and definition baseValue do not currently change after acquisition. A future feature that changes either after purchased levels must preserve the last purchase’s pricing inputs or add an explicit payment interpretation/transition, so consistency checks cannot misclassify a legitimate old payment. The present formula update retains wheel-1/2 specifically for this reason.

Slotcha wheels are transient weighted parameter selectors, not owned/loadout WheelInstances. They grant slots only here, earn no travel rotations/criticals, and change no frame budgets/level prices/scaling. Rolled rotation Resource slots fit compatible resource frames subject to capacity; slot capacity uses the owned baseValue.

Build uses equal-width list/workbench columns on wide content, retaining stacked compact layouts. Shared filters use owned-wheel Q/P values and Exactly/At Least/At Most comparisons. Frames have no intrinsic subtype: a selected subtype matches any currently mounted slot of that subtype, including inactive wheels; an empty wheel matches only All Subtypes. Changing type resets subtype. Clear Notifications clears both Build or Inventory source groups for that screen only.

Schema 11 applies the owner-approved consumed-capacity transition to old supported saves: validate the old complete build first, keep fitting slots in position order, and return overflow to inventory without changing owned stats or loadout wheel identities. Empty positions remain legal. Current frame budgets, maxSlots, wheel production/price formulas and accepted Play inputs are unchanged.

The future wheel Scrap action consumes only inactive owned wheels, granting half the definition’s maximum capacity (not used capacity or position count). Fractional scraps are preserved. Return mounted slots unchanged to inventory, remove the wheel’s unread source IDs, and retain global grants/unlocks/payments. Active/main wheels cannot be scrapped. No individual upgrade refund or automatic replacement grant. Deleted UI selections resolve to current owned content; historical accepted snapshots are independent. See CURRENCIES.md and FORMULAS.md.

Current wheel scrapping is locked: its future wheel-earning prerequisite is not implemented, so Inventory shows no wheel Scrap button and dispatch rejects it. Active wheel/slot levels can upgrade during accepted spins; active placement/loadout changes (including support order) wait. Inactive wheels’ mounted contents can change. Frozen accepted rewards/criticals/duration remain unchanged. Inventory Wheels category unlocks at guide step 6; Build follows Another one?, now 100 pies.

Schema 14 adds combo={color:null|paletteID,count:safe nonnegative integer}; current wire h=[color,count]. It is owned history, updated once from accepted format-8 outcomes. See COMBOS.md for matching, caps, reset and targeting. Frame position count remains fixed. Effective maximum capacity is definition base + floor((level+1)^2/4); every placement check, list, sort, Inventory/Build readout and wheel-upgrade preview uses the same helper. Upgrading never adds positions or moves owned slots. Initial supports retain one granted slot; additional positions start empty. An unlocked active support position with no wheel renders a No Equipped Wheel circle; it is not an owned/active wheel and earns no travel/critical/combo result.

Source-13 support frames expand with nulls, preserving levels, old payments, angle and accepted results; histories start at zero. Retained wheel-3 prices validate the old rating curve. New wheel-4 prices add 10^(purity+quality−2) after the prior floor/×100. See SAVE_COMPATIBILITY.md. Play result modes are saved Permanent/Brief/Never, with Brief default. Permanent retains the session's last result box without fading, until another accepted spin; refresh still clears session-only history. Resource popups include currency names, and positive combos add [N Combo!]. Settings Show Results remains synchronized with the mode.

Known malformed schema-14 development supports with one legacy position can use the explicit validated repair described in SAVE_COMPATIBILITY.md. It only adds null positions to the frozen 5/6-position shapes, retains the settled angle and accepted visual/reward snapshot, and archives originals before replacing both checkpoints. Normal construction and serialization must always round-trip both support grants with the complete position arrays; the ordinary validator reports frame identity plus expected/actual counts and does not accept arbitrary shortened frames.


Schema 15 persists readonly scrapProtected as z. Fresh starter and both upgrade-granted wheels are protected even when inactive; future ordinary acquisitions default false. This does not unlock wheel disposal. In format 9 an empty landed position has effective critical chance/hits 0 and factor 1; a critical random sample is still consumed. Retained accepted formats 5..8 preserve their own empty-critical semantics. The frame color remains on rim/hub/identity visuals, while occupied sectors use each slot's palette color and empty positions use background color.


Current individual prices multiply by 10^max(0,quality+floor(purity/2)−2), after the unchanged floor/×100. Existing wheel-4 payments retain 10^(purity+quality−2), and next purchases record wheel-5; validation checks the saved interpretation, not today's quote. There is no reset/refund or new gameplay limit. Wire price code 5 is explicit; unknown newer codes stay protected.

Inventory and Build remember wheel filters and selected owned identities independently for the current UI session, including their Wheels subtab. Build Open targets the latest selected left-list wheel, even if a different wheel is loaded on the workbench. Latest selection uses a warm orange outline; the other retained selection stays yellow. Explicit Open/Equip focus resets only filters hiding the target; ordinary navigation keeps them. UI memory is not a wheel parameter or gameplay save field.


Inventory Rename edits only an owned instance's name through the validated rename-item action. The native modal preselects the current name and provides Cancel/Confirm, Enter submission and Escape cancellation. Names are trimmed, nonempty, at most the existing 128 UTF-16 units, and single-line; Unicode and duplicates are allowed. There is no item-name fee/cooldown or account-profile rename. Saving uses the existing name field with no schema change. Renaming active items during a spin is allowed: accepted snapshots retain original names/identity/calculations, and future spins use the new owned name. ID, base, levels, protection, ownership and loadout never change.


## Collection QoL and disposal (schema 17)

Wheel scrapping unlocks permanently when four owned wheels are reached; GameState.wheelScrapUnlocked records this, not each instance. Inactive starter/grant wheels become eligible too; active wheels remain blocked. Warn if disposal leaves fewer owned wheels than all unlocked main+support positions. A confirmed transaction returns mounted slots intact, pays effective capacity/2 once and prunes the wheel's unread sources. Count-bound confirmation is rechecked atomically. No new wheel acquisition method is introduced.

Lists support Capacity (effective max capacity) and Recent (owned acquisition array order, newest first on selection) sorts plus icon-only List/Grid toggles. Their independent Inventory/Build preferences persist for the UI session. Switching the loaded Build wheel selects Resource/Support filtering for its slot list while preserving other filters/view; manual type overrides persist until the next wheel switch. Grid retains identity/selection/notifications/accessibility. Owned arrays/loadout are never reordered by presentation sorts.

New Play11 uses the updated currency-specific growth; accepted formats5..10 keep their original effects. Inventory previews and Build labels show both pie/non-pie factors for a Resource wheel. See FORMULAS.md and SAVE_COMPATIBILITY.md.


Collection thumbnails retain11px T/Q/P and centered×1.15 artwork; wheels omit tier. In List, square previews now follow row content height, capped at34% of row width for unusually long names/narrow layouts. List previews are centered vertically; Grid remains64px square. Wheel list levels use Lv N with the same item-meta font and title gap as slots; uncapped wheels have no maximum-level denominator. Slot counts remain right-aligned. Desktop values stay in the upper-right cell; phones retain stacked values for readable names. A shared observer follows wrapping/filter/view changes and releases observers/styles on unmount. Desktop scale is continuous above720px, with the saved preference and a1600px width reference; the phone layout remains native. Sidebars remain18%. No object field, ownership, reward or serialization change. See FORMULAS.md.


Play12 non-pie Resource-wheel true scaling is1+0.5×level, replacing compounded growth for future spins. Applicable other upgrade, Support-wheel, later multiplication-slot, critical and combo factors combine inside1+log10(M) once per additive source; source order/targeting stays meaningful. Intrinsic slot values/capacity/prices and pie arithmetic are unchanged. Displayed source values/previews and payout explanations share the semantic calculation helpers; pending5..11 keeps its own accepted interpretation. See FORMULAS.md.


Occupied Play/Build sectors now carry type marks: R/+ /× for Rotation/Addition/Multiplication, near the sector tip outside the hub (24 SVG units in Play,15 in Build). Pie and empty sectors are unmarked. Existing values, colors, pointer/travel/landing geometry and interaction regions remain unchanged; marks rotate with their sector in Play and stay upright in Build. Generic wheel inventory icons remain unchanged. See the slot contract for source-effect handling.
