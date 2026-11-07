# Wheel Object Contract

Current state schema: 8 / encoding 1 / rules-2 / new calculation format 6 (retained format 5 supported) / development-4. Update this document whenever wheel parameters, defaults, derived properties, placement, validation, or persistence change. Math belongs in [FORMULAS.md](../FORMULAS.md).

## Reusable WheelDefinition

Definitions and their compatibility/role lists are readonly in TypeScript. Startup catalog validation checks unique/matching IDs, finite nonnegative capacity, positive position count, known currencies/types/roles, and compatible starter/grant references before loading saves. Owned-wheel progression remains outside the global price-refund reset policy.

| Parameter | Type | Meaning / Current Values |
| --- | --- | --- |
| id | string | Known reusable content identity, separate from owned identity/name. |
| name | string | New-instance name: Basic Wheel or Basic Support. |
| description | string | Player-facing frame explanation. |
| color | color string | Placeholder wheel/list color: main warm neutral, addition support green, multiplication support blue. |
| type | Resource / Support / Modifier | Collection category. No current Modifier frame. |
| maxSlots | positive content integer | Number of equal angular positions, independently of capacity. Current main 4, supports 1. |
| maxCapacity | content number | Mounted-slot budget, independent of position count. Provisional main 4, supports 1. |
| compatibleTypes | readonly ItemType[] | Current main accepts Resource; supports accept Support. |
| roles | main/support array | Allowed active loadout role. Current resource frame main-only; current supports support-only. |
| defaultCurrency | Currency | Target currency when the main landing is empty. Current pies. Otherwise main-targeted supports follow the landed resource's currency. |

## Owned WheelInstance

| Parameter | Type / Default | Contract |
| --- | --- | --- |
| id | unique string | Stable owned identity; no effect/role branching on ID. |
| definitionId | known definition ID | Resolves frame rules/content. |
| name | string / definition name | Owned display name; duplicate names allowed. |
| level | nonnegative safe integer / 0 | Uncapped gameplay level; **no tier or prestige on wheels**. |
| slots | (slot ID or null)[] | Exactly maxSlots references. null positions are legal. |
| angle | finite degrees [0,360) | Last settled play orientation; initial center offset from geometry helper. |
| lastUpgradeCost | Amount / 0 | Actual retained previous purchased wheel-level price in rotations; checked against its price revision and lifetime rotations. |
| priceRevision | wheel-1 / wheel-2 (new default) | wheel-1 identifies retained schema-6 payment metadata; wheel-2 identifies the current ×100-after-floor price. Next purchase updates it to wheel-2. |

A wheel has no duplicated mutable usedCapacity, active flag, support-order index, tier, max-level, or prestige field. Those relationships/values derive from definitions or loadout.

## Loadout and Progression

- GameState.wheels owns each instance once. Loadout stores mainWheelId and ordered supportWheelIds.
- Fresh games own/activate only the main wheel. Another one? grants an inactive addition support with its slot mounted; Multipliers! grants an inactive multiplication support with its slot mounted. Unlocks also raise active support capacity to 1 then 2.
- Additional Wheel Slot raises unlocked support capacity to 3/4/5/6; it grants no wheel. Actual support capacity derives from the three unlock upgrade levels.
- Activating requires an owned inactive support and free unlocked support capacity. Removing supports preserves their mounted slots. The main wheel cannot be removed.
- Replacement exchanges compatible active wheels or activates the selected stored wheel in the loaded active position. Active-to-active swaps check both roles.
- Used capacity sums mounted slot costs. Replacing a slot reclaims outgoing cost before checking incoming cost. Max Slots and Max Capacity are checked independently.
- Every active wheel spins and rolls criticals, including empty wheels. Empty landings have no slot effect but still contribute physical travel and any critical scaling.
- Level scaling is 2^level for eligible effects, including support magnitudes; fresh Level 0 means ×1 and 0% individual critical chance; paid Level 1 means ×2. Each wheel level also adds one critical percentage point. Future modifier scaling requires an explicit decision; default no change.

## Presentation and History

Play names/colors resolve through the actual owned instance/known definition. With no active supports, the main wheel uses the wider solo layout. With supports, wide Play content places the main wheel on the left and a centered support grid on the right: up to three rows, with a second column from four active supports (six maximum). The main wheel is slightly smaller when two columns are needed; narrow content puts supports below. Play scrollbars are hidden, and desktop wheel sizes fit the available height. Supports scale for three rows, up to 220 CSS pixels across when space allows and omit idle Spin! hub text. Play sector labels round values ≥100 to whole numbers through the selected notation, while exact SVG titles and editor previews retain detail. Build places Previous/Next at the lower corners inside the right workbench. The wheel scales into the remaining space after controls/name/level/effect/support text, so the workbench itself does not scroll; the owned list scrolls separately. Compact layouts stack the list above the workbench. All Play result overlays use one HTML/CSS presentation outside the wheel SVG: 260-pixel width, 82-pixel minimum height, 24-pixel primary text, and 15-pixel critical text. The overlay is slightly wider than a support wheel, scales independently of the wheel geometry, and remains governed by the existing show-results preference/fade timing. Build presents a zero-degree upright-label preview without changing saved angle; selection strokes render above neighbors.

Accepted pending landing inputs retain wheel identity/definition/name/color/level, position count, selected index, from/travel/to, and critical roll/chance/hits. Frozen effect-upgrade levels, duration and accepted totals are stored once per spin. The codec rebuilds/validates the full semantic AST using the frozen interpreter without current definitions or rerolls. Refresh resumes the pending reward exactly once. Completed results are session-only.

## Validation and Serialization

Check unique IDs, known definitions, role/order references, maxSlots length, exclusive slot placement, compatible types, capacity budgets, active support capacity, finite angle, and purchased-level cost consistency. Initial Level 0 has lastUpgradeCost 0; an unaffordable next quote is not evidence of cheating.

Amounts use canonical decimal strings internally and decimal mantissa/exponent pairs on disk. Native levels, indexes, angles, and counters have engineering safe-number guards, not invented gameplay caps. Versioned saves archive/reset older development records only with explicit authorization; released versions require compatible migrations.

Encoding 1 selects owned wheel fields explicitly: i=id, d=definitionId, n=name, l=level, s=mounted references, a=angle, c=lastUpgradeCost Amount tuple, p=price revision code (1 wheel-1, 2 wheel-2). No calculation trees/history are saved. Frozen pending fields and their validation are in SAVE_SCHEMA.md; schema-6/7 transitions preserve purchased counts/payments and accepted operands as documented in SAVE_COMPATIBILITY.md. No individual spending refund is fabricated. Subsequent progress requires explicit compatibility handling; global price resets still exclude individual wheels.

Wheel levels/counts, slot labels, critical percentages, cost quotes, and scaling text use the [Formatting Contract](../FORMATTING.md). SVG titles expose exact effects; calculation explanations retain degrees versus rotations. Formatting never changes stored angles/travel, animation attributes, mounted ownership, level math, or save contracts.

Sources: [types.ts](../../src/game/types.ts), [entities.ts](../../src/game/entities.ts), [catalog.ts](../../src/content/catalog.ts), [progression.ts](../../src/game/progression.ts), [schema.ts](../../src/persistence/schema.ts).
