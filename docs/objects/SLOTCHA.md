# Slotcha Contract

Current state schema 16 / encoding 1 / new Slotcha interpretation 4 (prior 3 retained for accepted pending work; 1/2 retained for archive inspection). Slotcha acquires slots; wheel acquisition and modifiers are not implemented. FORMULAS.md owns probability, timing and price math.

## Current approved behavior

Spinning for Slots retains its existing unlock/price. One purchase accepts four ordered wheels: type, quality, purity, base value. Each stage spins exactly 3000 ms, then holds the landed result for 1000 ms (16000 ms total), unaffected by Faster Wheels or reduced motion. One wheel is displayed at a time, large and left of the four revealed parameter fields; Purchase Slot is underneath. The screen retains its muted red palette. Wedges represent their actual relative weights, and continuous landing geometry agrees with the selected entry.

First normal roll is explicitly Free; subsequent prices are rotations under interpretation 3. Cooldown is 0. The intended 60000 ms cooldown is recorded but disabled; its timer UI replaces the wheel while an accepted cooldown is active. There is no cooldown between rolls while testing; the intended cooldown starts at Claim for new interpretation-4 results. No Slotcha angular-travel currency, critical roll, wheel grant, modifier or extra tier roll is added. After the four parameter draws, color and a color-word choice are sampled without another visible wheel.

## State parameters

| Parameter | Contract |
| --- | --- |
| accepted / settled | Nonnegative safe integer sequence counters; accepted = settled + 1 exactly while pending or awaiting Claim; otherwise equal. Rerolls retain the same purchase identity. Independent of Play spin counters. |
| pending | Null or one accepted SlotchaRoll. Accepted outcomes save before animation. A reroll replaces the unclaimed candidate only; there are no partial grants. |
| readyAt | Nonnegative finite wall timestamp for the next purchase. Current testing grants set 0. |
| lastSlotId | Null or latest normally granted slot identity for the result fields. Does not duplicate the item. |

## Accepted SlotchaRoll

| Parameter | Contract |
| --- | --- |
| version | Current interpretation 4 adds attempt and paidScraps. Interpretation 3 retains original automatic grants and actual rotation receipts; 1/2 remain archive interpretations. Unknown newer versions are protected. |
| id / startedAt | Accepted sequence identity / finite nonnegative acceptance wall timestamp. |
| stageMs | Exactly 3000. Four stages are always required. |
| pauseMs | Interpretations 2/3/4: exactly 1000 after every landing, including final. Interpretation 1 has no pause field and uses 0. |
| color / wordIndex | Interpretations 2/3/4: known SlotColor and integer 0..4, frozen before animation. Interpretation 1 uses its original fixed type appearance. |
| paidRotations | Interpretations 3/4: canonical accepted rotation payment, encoded as z; first explicitly Free roll records 0. |
| cooldownMs | Frozen 0 (testing) or intended 60000; not retroactively read from current tuning. |
| type | WeightedRoll of stable pies/rotations/addition/multiplier keys. |
| quality / purity | Separate WeightedRoll tables of integers 1 through the available maximum (current 5, interpretation supports at most 20). No upgrades expanding them are added yet. |
| base | WeightedRoll of canonical positive Amounts for the selected type. |

Each WeightedRoll has copied entries (value, positive finite bounded weight), selected index, and from/travel/to degrees. Geometry starts at 0, makes three clockwise turns plus continuous correction, and must land within the selected weighted sector. Tables, values, ordering, numeric domains, index, timing, geometry, and counters are validated. Base tables are fixed by both supported interpretations; quality/purity tables are independent so future approved upgrades can alter their weights. This is local consistency validation, not proof of random provenance or cheating.

## Ownership and runtime

For newly accepted interpretation-4 sequences, completion saves an unclaimed candidate. Claim grants one Level 1 / Tier 1 slot using its type definition, rolled baseValue, quality and purity, the generated interpretation-2 name and weighted random palette color. It enters inventory unequipped and marks Inventory/Build unread sources. IDs allocate from nextSlot only in the atomic Claim grant (or automatic settlement of retained v1..3 pending rolls). No currency or lifetime earnings are granted. Owned baseValue is authoritative for production, capacity and level prices; reusable definitions retain type/default metadata.

The existing 256-owned-slot and ID guards remain. Acceptance reserves one slot/ID; concurrent support-unlock grants respect this reservation. A high-capacity result can be owned even when it does not fit the starter frame. Capacity uses the approved minimum logarithmic term; see FORMULAS.md. Future inventory expansion and broader frames remain owner decisions.

Slotcha and Play have independent accepted outcomes and monotonic clocks but share the same serialized controller, Web Lock and atomic repository. Navigation does not stop a roll; main automatic/manual spins remain independent. Reload clamps wall elapsed to this one accepted sequence (v1: 12 seconds; v2: 16 seconds), resuming without rerolling or simulating repeated rolls. Storage failure preserves the last accepted checkpoint and grants no speculative inventory item. Stale/standby runtimes cannot accept or settle.

## Serialization and local tools

SAVE_SCHEMA.md owns the exact typed wire fields. Pending draws copy frozen tables and geometry; only base-table values use Amount tuples. Other fields named value are not economic amounts. Schema 6..9 transitions add empty Slotcha state and preserve all progress/accepted Play calculations, with frozen supported old base defaults. No reset/refund or D1 SQL migration.

Git-ignored .local-dev/SlotchaTools.tsx and slotchaSimulation.ts provide Simulate 100 Slots beneath the ordinary button during local development only. They use the same generator, require 100 free inventory positions and no pending Play/Slotcha spin, and atomically archive/replace both checkpoints through the existing stop/drain/lock/import path. The batch advances no Play/Slotcha counters, earnings, or cooldown. Its implementation/tests are absent from Git and hosted builds. Missing private files still yield a null optional component.

Sources: src/content/slotcha.ts, src/game/slotchaTypes.ts, src/game/weightedWheel.ts, src/game/slotcha.ts, src/game/slotchaValidation.ts, src/persistence/slotchaCodec.ts, src/runtime/controller.ts, src/ui/Slotcha.tsx, src/ui/SlotchaWheel.tsx.

## Frozen appearance vocabulary (interpretation 2)

Rating bands are inclusive upper bounds 1/4/9/16/25/36/49/64/81/100/121/144/169/196/225/256/289/324/361/400, with words in order: Useless, Garbage, Terrible, Lackluster, Mid, Okay, Decent, Promising, Great, Greater, Awesome, Super Awesome, Crazy Awesome, Legendary, Mythic, Transcendent, Ridiculous, Unfair, Unparalleled, Perfect. FORMULAS.md defines the significant-digit base adjective and exact assembly, including the upper-bound/normalized-digit assumptions.

| Color | Weight | Uniform choice of words |
| --- | --- | --- |
| Red | 10 | Wild, Angry, Vile, Powerful, Blood |
| Orange | 10 | Fearful, Roaring, Catlike, Juicy, Tacky |
| Yellow | 10 | Sunny, Shining, Bright, Blinding, Blooming |
| Green | 10 | Calculating, Natural, Bamboo, Gentle, Repulsive |
| Blue | 10 | Fluffy, Cloudy, Wet, Glimmering, Revitalizing |
| Purple | 10 | Luxurious, Confusing, Premium, Uncanny, Mysterious |
| Brown | 10 | Wood, Tacky, Organic, Tough, Boring |
| Gray | 4 | Silver, Metallic, Moonlight, Sleek, Strong |
| White | 1 | Cunning, Pure, Heavenly, Transparent, Everlasting |
| Black | 1 | Absolute, Resonating, Dooming, Deadly, Lethal |

Type words are Pie, Rotation, Addition and Multiplier, followed by Slot. Cosmetic duplicates are allowed. New rolls use six independent samples: four parameters, color, word. Accepted v2 inputs and vocabulary must keep these meanings through future updates; changing them requires an explicit interpretation strategy. Existing owned names/colors are retained; pending v1 grants retain original Pie Slot/Rotation Slot/Addition Slot/Multiplier Slot and brown/gray/green/blue defaults.

Sources added: content/slotNames.ts, game/slotNames.ts, game/slotchaTiming.ts, persistence/capacityMigration.ts. Schema 11 validates supported old builds before the owner-approved ordered overflow return; no progress reset or accepted reward/timing rewrite.

Scraps adds no acquisition type or reward. Normal grants keep their independent timing/reservation. If the latest completed slot is later scrapped, lastSlotId remains its completed source identity; the result view tolerates its absence and never grants it again. Schema 12 initializes disposal funds only, preserving accepted v1/v2 outcomes.

Interpretation 3 freezes paidRotations, a canonical Amount copied from the validated quote and encoded as z. First accepted ID 1 pays 0 under the explicit Free policy; ID 2 pays 1000, ID 3 pays 1100, ID 4 pays 1300, etc. The accepted counter is the normal purchase count, incremented with payment/outcomes before animation. Settlement never pays again. Legacy v1/v2 are archive interpretations only across the approved reset; they are not resumed through discarded saves. The private +100 batch does not change purchase counters and preserves drained playtime. Scrapping slots unlocks with Spinning for Slots.

## Claim, rerolls and unlock gift (schema 16)

- New state fields: offer = null or a complete frozen interpretation-4 roll; giftGranted = boolean, initially false. Exactly one of pending/offer may exist. Both reserve one owned position/next ID. lastSlotId continues to identify the last claimed or legacy-settled item, not a candidate. Owned items never reference the preview.
- Interpretation 4 adds attempt (safe nonnegative integer; 0 on a new purchase) and paidScraps (canonical Amount; 0 on attempt 0, otherwise the actual 2^(attempt−1) payment). paidRotations retains the initial normal purchase receipt throughout rerolls. Accepted/settled count purchases/claims, not attempts. Roll geometry, frozen timing, appearance, tables and all receipts validate before storage.
- Completion after four 3-second spins and 1-second holds saves offer without granting an item, starting cooldown, incrementing settled, or allocating an ID. Reroll? atomically pays 2^attempt Scraps, discards that candidate and accepts a fresh full four-stage roll (including type/color/name). No extra rotation price. Unaffordability leaves Claim available. Claim grants the exact saved candidate once, clears offer, advances settled, and starts the frozen cooldown from claim wall time. Testing cooldown stays 0; intended 60 seconds remains disabled. The next normal purchase resets attempt to 0.
- Spinning for Slots now grants four slots total, one per type: Pie base 2.5, Rotation base 1.5, Addition base 3, Multiplier base 1.8. All are Level/Tier/Quality/Purity 1, unequipped, with independently weighted random colors and generated names. Ordinary gift slots are scrappable; protected original starter/support grants retain protection. Notify Inventory/Build as usual. Purchase, gifts and giftGranted save in one transaction; insufficient room rejects the unlock without payment.
- Existing owners migrate preserving progress, then receive the gift once in a separate atomic activation transaction with injected randomness. If four positions/IDs are unavailable, play is not blocked: Slotcha shows Claim Starter Slots until room exists. No replacement of existing owned objects or refund occurs. Source v3 pending rolls retain their accepted automatic-grant behavior across the update.
- The unclaimed result and reroll receipt survive navigation/reload/Cloud Save; storage failure retains the preceding whole checkpoint. Controller busy/lock/revision handling serializes repeated buttons. Private batch simulation refuses any pending or unclaimed result and advances no normal counter.

Sources: game/slotchaGift.ts, slotchaChoice.ts, slotchaPricing.ts, runtime/controller.ts and persistence/slotchaCodec.ts. Wire keys and preserving transition: SAVE_SCHEMA.md / SAVE_COMPATIBILITY.md.

The unclaimed-result view stays on the frozen Base Value wheel, keeping its landed angle, table and stage palette after settlement. Bottom-left/right arrows preview the four accepted wheel results at their saved landing angles, without replaying animation or changing the candidate. End arrows disable at Slot Type/Base Value; a new attempt starts its result view at Base Value again. Preview selection is UI-only and is not saved.
