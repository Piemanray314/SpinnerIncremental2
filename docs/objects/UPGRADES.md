# Global Upgrade Contract

State schema 19 / encoding 1 / rules-2 / calculation format12 (retained5..11 supported). Maintain this contract whenever upgrade parameters, purchasing, reset eligibility, or serialization change. [FORMULAS.md](../FORMULAS.md) owns all prices/effects; [SAVE_COMPATIBILITY.md](../SAVE_COMPATIBILITY.md) owns migration/recovery.

## Permanent UpgradeId registry

All global upgrade IDs are six-digit **strings**, including leading zeros: `XTTYYY`. First digit X is reserved (currently 0), TT is the category (00 Slots, 01 Wheels; later types get new codes), and YYY identifies the upgrade within that category. IDs are immutable identity, not names, array positions, or executable effect handlers. Never renumber or reuse an ID, including retired content. Existing individual slot/wheel owned IDs are outside this registry.

| ID | Readable code alias / legacy key | Current Name |
| --- | --- | --- |
| 000000 | tastyPies | Tasty Pies |
| 000001 | scrumptiousPies | Scrumptious Pies |
| 000002 | economicBoom | Economic Boom |
| 000003 | spinningForSlots | Spinning for Slots |
| 000004 | comboRotations | Combo Rotations |
| 001000 | anotherOne | Another one? |
| 001001 | multipliers | Multipliers! |
| 001002 | additionalWheelSlot | Additional Wheel Slot |
| 001003 | fasterWheels | Faster Wheels |
| 001004 | luckyWheels | Lucky Wheels |
| 001005 | powerWheels | Power Wheels |
| 001006 | infiniteEnergyGlitch | Infinite Energy Glitch |
| 001007 | comboGamer | Combo Gamer! |
| 001008 | strongoCombo | Strongo Combo |
| 001009 | comboCongo | Combo Congo |
| 001010 | scalingCombo | Scaling Combo |

`content/upgradeIds.ts` is authoritative. `UPGRADE.alias` improves source readability but evaluates to the six-digit ID in actions, prerequisites, catalog entries, quotes, global levels, payment records, migration plans, and frozen spin inputs. Catalog validation checks registered/unique IDs and category digits. Names/order changes do not change identity or behavior. New categories require explicit type/handler/catalog support, not just a new code.

Schema-6/7 verbose readers use frozen explicit legacy mappings; schema 8 writes numeric-string IDs only. Levels and actual recorded payments are preserved without refunds. Do not extend legacy lists for new upgrades. Adding/removing a registered ID or changing its category requires an explicit compatible state transition. See [SAVE_SCHEMA.md](../SAVE_SCHEMA.md).

## Readonly UpgradeDefinition

| Parameter | Type | Contract |
| --- | --- | --- |
| id | UpgradeId | Stable registered identity; never inferred from the name. |
| name | string | Replaceable player-facing name. |
| category | Slots / Wheels | Current UI group; not an effect handler. |
| description | string | Player-facing copy; not executable rules. |
| maxLevel | positive safe integer | Purchased global level cap; Number.MAX_SAFE_INTEGER is the engineering representation for uncapped Strongo/Scaling. |
| cost | list or supported formula | List has complete consecutive Price coverage. Formula is faster/lucky/power/strongo/congo/scaling; handlers are exhaustive. Canonical nonnegative paid amounts need a positive component; an intentional free level is explicitly `{ free: true }`. |
| visibility | optional {minGuideStep?,lifetimePiesAbove?} | Typed guide/lifetime predicates; absent means no additional visibility gate. |
| requires | optional UpgradeId | Existing prerequisite; catalog checks references/cycles. |
| grant | optional addition / multiplication | One-time mounted inactive support grant, committed with its payment/level. |
| refundReset | level-only / owner-policy-required | Level-only resets can use explicit price migrations if there are no dependent upgrades. Another one?, Multipliers!, Additional Wheel Slot, Spinning for Slots, and Infinite Energy Glitch require unresolved owner retention policy. |

Current effect/price handlers are code, not expressions loaded from a save. Startup validation checks definitions and price coverage. Discounts are not yet a gameplay feature; any future discount must change the final quote consumed by both charging and accounting.

## Owned state

| Parameter | Type / Default | Contract |
| --- | --- | --- |
| GameState.upgrades | Record<UpgradeId, number> / all 0 | Cumulative purchased levels since the last approved price reset; established intrinsic baseline 0. |
| GameState.upgradeSpending | Record<UpgradeId, Costs> / every map `{}` | Cumulative actual committed payments for those purchased levels, per currency. Canonical Amounts use explicit [mantissaString, exponentNumber] tuples; persisted currency map keys are p/r (pies/rotations). Empty maps record zero; missing maps are invalid. Explicitly free levels may have positive level with zero spending. Level 0 cannot retain nonzero spending. |
| GameState.creditedRefunds | Costs / `{}` | Cumulative actual balance credits from refunds, separate from lifetime earnings. Supports a conservative earned-plus-returned funding bound, including Decimal quantization; never counted as wheel income. |
| GameState.rulesRevision | supported stable string / rules-2 | Explicit rules-migration position. Separate from schema version, content family, calculation format, and per-save write revision. |

Purchasing clones state, validates affordability, deducts every final quoted currency, increments level, accumulates actual before/after balance debits at the existing Decimal precision, and grants any owned objects before returning one new revision. Any failure preserves the original state. Bulk purchases record the aggregate committed payment, never an estimate based on the new final level.

Price migrations refund recorded spending, clear the named global level and payment map, and advance revision atomically. They do not alter lifetimes, accepted/history snapshots, owned item levels, or other upgrades. A cumulative record is sufficient; no per-purchase ledger is stored. Newly repurchased levels begin a new total. The current catalog has no price-change migration or newly free purchase.

Slots/wheels are separately owned items with intrinsic baselines 1/0 respectively; the owner explicitly limited this policy to global upgrade records. Grant/capacity and new Slotcha/automatic-unlock resets remain blocked until the owner defines retention of items, unlocks, prerequisites, positions, and active loadouts.

## Added one-time unlocks

- Spinning for Slots: Slots category, 10,000 pies, maximum 1, grants no item; reveals the four-stage Slotcha acquisition screen and its saved unread notification. Visiting Slotcha clears that source.
- Infinite Energy Glitch: Wheels category, 10,000 rotations, maximum 1; reveals the saved Manual/Automatic control, initially Manual. Automatic uses the existing accepted-spin path, across UI tabs, with a fresh one-second gap after each successfully saved result. No offline simulation.
- Both use owner-policy-required reset eligibility because resetting their levels could invalidate unlock/preferences. No global prices changed; rules-1→2 refunds no upgrade. Schema-6→7 adds both records at level 0 / empty spending and preserves all existing payments.

Sources: [upgrades.ts](../../src/content/upgrades.ts), [types.ts](../../src/game/types.ts), [costs.ts](../../src/game/costs.ts), [spending.ts](../../src/game/spending.ts), [engine.ts](../../src/game/engine.ts), [rulesMigration.ts](../../src/persistence/rulesMigration.ts), [codec.ts](../../src/persistence/codec.ts).

Hide Maxed is a saved presentation preference (GameState.hideMaxed), default true for new and earlier saves. It survives navigation/reload and is independent of purchased levels, spending and price migrations. Quality/purity and new individual formulas do not change global prices or reset policy; slot/wheel contracts and FORMULAS.md own that separate progression.

Scraps is registered as a third cost/spending/refund currency in schema 12. No current upgrade price changes or uses it. Shared quotes/payments and actual-spending serialization include it; older s-coded maps are refused. Scrapping a granted item does not reset the granting upgrade, refund payments or allow repurchase. Grant-reset retention decisions remain required.

UpgradeDefinition.visibility is optional readonly {minGuideStep}, integer 0..12. Default means no guide condition. UI and purchase dispatch share the predicate; prerequisites are separate. Current Slots visibility: Tasty 2, other Slots 3; Wheels: Another one? 6, others 7. Wheels categories appear at guide step 6. Another one? now costs 100 pies. The owner approved resetting all pre-13 development gameplay rather than refunding/resetting this grant upgrade in place. Released global refund/retention policy remains unchanged. Levels/global purchases and individual upgrades are allowed during accepted Play; their effects apply to later spins.

Combo Gamer! is visible above 20,000 lifetime pies and costs 100,000 pies. Its three dependent combo upgrades require the purchased unlock; exact formulas are in FORMULAS.md. Combo Gamer! is owner-policy-required for future reset retention; its level-only dependents use existing actual-paid accounting. All new records start at zero under schema 14. Current effects display through pure presentation/upgradeEffects.ts and never drive rewards. Unaffordable card/title clicks may dismiss a green highlight without purchasing; actual purchases acknowledge their hint atomically. Visibility now supports optional minGuideStep and canonical lifetimePiesAbove, checked jointly with prerequisites. Multipliers! uses Step 6 so the second-support quest is achievable.


Combo Rotations (000004) is a level-only one-time Slots upgrade with the explicit price {rotations:'1000'} and purchased Combo Gamer! prerequisite for both visibility and dispatch. It records actual payment through the existing spending contract. Current effect text reports the capped per-wheel flat-rotation reward; its frozen boolean belongs to format-9 spins, not the six retained resource/critical upgrade inputs. Existing schema-14 saves append level 0 and empty spending without refund/reset. Strongo's current contribution is the growth coefficient after the first match; Scaling applies to the same additional-match count. Their prices/caps do not change.

Spinning for Slots additionally grants the four introductory slots defined in SLOTCHA.md, atomically with its unchanged 10000-pie purchase. It still requires owner retention policy before any future refund/reset; the new gift must not be silently regranted by resetting its global level. Existing owners receive the gift once via saved giftGranted metadata, without refunds/reset. New glossary sections must use owner-written copy or TBA, with their unlock conditions declared.

The owner-approved pi-confirmed full progress reset is separate from automatic price-change refunds. It replaces gameplay with freshState (including starter items, zero upgrade levels/spending and a fresh guide), rather than refunding purchases or selectively retaining grant unlocks. Identity is retained. See PROGRESS_RESET.md.


Play12 keeps every listed price, purchased level, payment/refund record and nominal upgrade contribution unchanged. For non-pie spin income, applicable production/critical/combo factors now combine inside the single per-source logarithmic factor; only additive Resource-wheel level scaling stays outside. Pies keep their prior arithmetic. GUI scale is a saved preference, not a purchasable upgrade. See FORMULAS.md / SAVE_SCHEMA.md.


Economic Boom explicitly stacks +20 percentage points per purchased level:1+0.2×level, reaching ×2 at Level5. It is multiplicative with separate upgrade factors, and enters the approved non-pie other-factor log product. The slot-mark update only verifies this existing behavior; no new price/effect revision or refund.


Guide follow-up: existing Combo Gamer! and Infinite Energy Glitch purchases satisfy post-Slotcha quests, without changing their costs, effects, prerequisites, caps, retention policy or visibility. Green upgrade markers are limited to the current quest; other unseen visible upgrades have red notices and can be acknowledged without buying. See PROGRESSION_GUIDE.md.
