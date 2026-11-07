# Slotcha Contract

Current state schema 10 / encoding 1 / Slotcha interpretation 1. Slotcha acquires slots; wheel acquisition and modifiers are not implemented. FORMULAS.md owns probability, timing and price math.

## Current approved behavior

Spinning for Slots retains its existing unlock/price. One purchase accepts four ordered wheels: type, quality, purity, base value. Each stage lasts exactly 3000 ms (12000 ms total), unaffected by Faster Wheels or reduced motion. One wheel is displayed at a time, large and left of the four revealed parameter fields; Purchase Slot is underneath. The screen retains its muted red palette. Wedges represent their actual relative weights, and continuous landing geometry agrees with the selected entry.

Testing price is explicitly Free and cooldown is 0. The intended 60000 ms cooldown is recorded but disabled; its timer UI replaces the wheel while an accepted cooldown is active. There is no wait between test rolls. No Slotcha angular-travel currency, critical roll, wheel grant, modifier, random color, name roll or extra tier roll is invented.

## State parameters

| Parameter | Contract |
| --- | --- |
| accepted / settled | Nonnegative safe integer sequence counters; accepted = settled + 1 exactly while pending, otherwise equal. Independent of Play spin counters. |
| pending | Null or one accepted SlotchaRoll. Accepted outcomes save before animation; no rerolls or partial grants. |
| readyAt | Nonnegative finite wall timestamp for the next purchase. Current testing grants set 0. |
| lastSlotId | Null or latest normally granted slot identity for the result fields. Does not duplicate the item. |

## Accepted SlotchaRoll

| Parameter | Contract |
| --- | --- |
| version | Supported frozen Slotcha interpretation 1; unknown newer versions are protected. |
| id / startedAt | Accepted sequence identity / finite nonnegative acceptance wall timestamp. |
| stageMs | Exactly 3000. Four stages are always required. |
| cooldownMs | Frozen 0 (testing) or intended 60000; not retroactively read from current tuning. |
| type | WeightedRoll of stable pies/rotations/addition/multiplier keys. |
| quality / purity | Separate WeightedRoll tables of integers 1 through the available maximum (current 5, interpretation supports at most 20). No upgrades expanding them are added yet. |
| base | WeightedRoll of canonical positive Amounts for the selected type. |

Each WeightedRoll has copied entries (value, positive finite bounded weight), selected index, and from/travel/to degrees. Geometry starts at 0, makes three clockwise turns plus continuous correction, and must land within the selected weighted sector. Tables, values, ordering, numeric domains, index, timing, geometry, and counters are validated. Base tables are fixed by interpretation 1; quality/purity tables are independent so future approved upgrades can alter their weights. This is local consistency validation, not proof of random provenance or cheating.

## Ownership and runtime

A completed sequence grants one Level 1 / Tier 1 slot using its type definition, rolled baseValue, quality and purity, default name and fixed type color (pies brown, rotations gray, addition green, multiplier blue). It enters inventory unequipped and marks Inventory/Build unread sources. IDs allocate from nextSlot only in the final atomic grant. No currency or lifetime earnings are granted. Owned baseValue is authoritative for production, capacity and level prices; reusable definitions retain type/default metadata.

The existing 256-owned-slot and ID guards remain. Acceptance reserves one slot/ID; concurrent support-unlock grants respect this reservation. A high-capacity result can be owned even when it does not fit the starter frame. Capacity rules are unchanged. Future inventory expansion/disposal and broader frames remain owner decisions.

Slotcha and Play have independent accepted outcomes and monotonic clocks but share the same serialized controller, Web Lock and atomic repository. Navigation does not stop a roll; main automatic/manual spins remain independent. Reload clamps wall elapsed to this one accepted 12-second sequence, resuming without rerolling or simulating repeated rolls. Storage failure preserves the last accepted checkpoint and grants no speculative inventory item. Stale/standby runtimes cannot accept or settle.

## Serialization and local tools

SAVE_SCHEMA.md owns the exact typed wire fields. Pending draws copy frozen tables and geometry; only base-table values use Amount tuples. Other fields named value are not economic amounts. Schema 6..9 transitions add empty Slotcha state and preserve all progress/accepted Play calculations, with frozen supported old base defaults. No reset/refund or D1 SQL migration.

Git-ignored .local-dev/SlotchaTools.tsx and slotchaSimulation.ts provide Simulate 100 Slots beneath the ordinary button during local development only. They use the same generator, require 100 free inventory positions and no pending Play/Slotcha spin, and atomically archive/replace both checkpoints through the existing stop/drain/lock/import path. The batch advances no Play/Slotcha counters, earnings, or cooldown. Its implementation/tests are absent from Git and hosted builds. Missing private files still yield a null optional component.

Sources: src/content/slotcha.ts, src/game/slotchaTypes.ts, src/game/weightedWheel.ts, src/game/slotcha.ts, src/game/slotchaValidation.ts, src/persistence/slotchaCodec.ts, src/runtime/controller.ts, src/ui/Slotcha.tsx, src/ui/SlotchaWheel.tsx.
