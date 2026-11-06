# Save Schema and Encoding Registry

Current writer: **state schema 8 / encoding 1 / rules-2 / calculation interpretations 5 and 6**. This is compact JSON, not compression, encryption, a checksum, or anti-cheat proof. Local development exports have no formatting whitespace; formatted and minified JSON inputs are both accepted. Future cloud compression can wrap this payload separately.

[SAVE_COMPATIBILITY.md](SAVE_COMPATIBILITY.md) owns migration/recovery policy. [Upgrade Contract](objects/UPGRADES.md) owns permanent upgrade IDs. The typed codecs, not English labels or property-name heuristics, define field meanings.

## Versioning rules

- `version` identifies the state contract; `encoding` identifies its wire representation. Both must be supported explicitly. Never reuse a short key, tuple position, enum code, or retired upgrade ID with a different meaning.
- New writers emit only schema 8 / encoding 1. The explicit verbose schema-6/7 reader translates those known contracts, preserving progress, then the repository atomically rewrites both checkpoints. It does not guess encodings from array shape.
- Unknown newer state, encoding, or pending-calculation versions are refused and protected from recovery overwrite. Older applications cannot be expected to open newer saves. Future releases must keep the promised readers/migrations or explicitly refuse unsupported data without destroying originals.
- `rulesRevision` governs explicit price refunds; `revision` is the optimistic write counter; `tuning` is the supported content family. They are independent of schema, encoding, and calculation interpretation. This encoding/ID transition changes no prices, payouts, refund eligibility, or rules revision.
- Definitions are not copied into every owned item. Owned items refer to current definition IDs. Frozen pending inputs copy the effects and parameters needed to settle an already accepted spin independently of today's definitions.

## Economic amounts and costs

Every declared Amount is `[mantissa, exponent]`, e.g. `["1.23",2]` = 123 and `["1",150000]` = 10^150000. The mantissa is a **string**, preserving existing Decimal precision; only the bounded exponent is native numeric. Zero is exactly `["0",0]`.

Mantissas are nonnegative and normalized, with no redundant trailing zero; exponent must be a safe integer of magnitude at most 10^15. Decode re-encodes to verify canonical form. Invalid tuple length, native numeric mantissa, negative/nonfinite/noncanonical amount, or out-of-range exponent is refused. Formatting never participates. A non-economic extension named `value` is not an amount.

Costs/spending maps use `p` = pies and `r` = rotations; omitted currency components remain omitted. Every registered upgrade must have a spending map. `{}` records known zero spending; it does not declare a free price. Only the validated purchase contract's `{ free: true }` declares a free purchase.

## Root fields

Root names stay readable. These are the complete encoded fields:

- Headers: `version`, `encoding`, `tuning`, `rulesRevision`, `revision`.
- Amounts: `pies`, `rotations`, `lifetimePies`, `lifetimeRotations`.
- Owned collections/references: `slots`, `wheels`, `inventory`, `loadout` (`mainWheelId`, ordered `supportWheelIds`).
- Global progression: `upgrades` (six-digit ID → purchased level), `upgradeSpending` (same IDs → short currency map), `creditedRefunds` (short currency map).
- Sequencing: `nextSlot`, `accepted`, `settled`, `pending` (null or frozen spin).
- Preferences: `reducedMotion`, `showWheelResults`, `showNotifications`, `automatic`, `numberFormat`.
- Notifications: `notifications` with `inventorySlots`, `inventoryWheels`, `buildSlots`, `buildWheels`, `slotcha`.
- Bounded diagnostics: `diagnostics` with `checkId`, `context`, `at`.

**`last` is never persisted.** It remains an in-memory full Spin for the current session. Loading sets it to null; the last reward header/breakdown resets until another spin finishes. Earned balances, lifetimes, orientations, and accepted/settled counters remain saved. Settlement protection uses those counters and pending identity, not the presence of last history.

## Owned rows

| Row | Key | Meaning |
| --- | --- | --- |
| Slot | i / d / n | Owned ID / definition ID / owned name |
| Slot | l / t / c | Level / tier / palette color ID |
| Wheel | i / d / n | Owned ID / definition ID / owned name |
| Wheel | l / s / a | Level / ordered slot references including nulls / settled angle |
| Wheel | c / p | Last upgrade cost Amount / price revision (1 = wheel-1, 2 = wheel-2) |

Owned names and colors are retained; there is no implicit regeneration. Slots are owned once; inventory and mounted positions store references. Unknown extra fields are not treated as gameplay parameters. Future real parameters need an explicit contract/version transition.

## Frozen pending spin

| Key | Meaning |
| --- | --- |
| i / t / d / v / c | Spin ID / accepted wall timestamp / duration ms / calculation interpretation / main currency |
| u | Six frozen effect-upgrade levels keyed by permanent upgrade IDs |
| l | Ordered landings (main, then supports in accepted order) |
| r | `[acceptedPies, acceptedRotations, acceptedGlobalFactor]`, each an Amount tuple |

Each landing:

| Key | Meaning |
| --- | --- |
| n | Position count |
| w | `[wheelId, wheelDefinitionId, wheelName, wheelColor, wheelLevel]` |
| s | `[slotIdOrNull, slotDefinitionIdOrNull, slotName, slotLevel, slotTier]` |
| a | `[fromDegrees, travelDegrees, toDegrees, selectedIndex]` |
| e | null for empty, or copied effect: `["r", currency, Amount]`, `["a", target, Amount]`, `["m", target, Amount]` |
| l / o / c | Copied level rule / operation / resolved currency |
| b / v | Accepted base / evaluated slot value as Amounts |
| k | `[criticalChance, acceptedRoll, acceptedHits]` |

Effect targets are `main` or an explicit currency. Modifier handlers remain unsupported. No calculation labels, recursive trees, or duplicate critical subtrees are written. The reader rebuilds the full semantic AST from these frozen inputs using `calculationV1`, then checks accepted slot values, critical chance/hits, all three totals, geometry, timing, level domains, sources, targets, and sequencing under the supported interpretation. It never rolls again or substitutes current catalog values. A disagreement is invalid data, not permission to replace the accepted reward.

The old verbose reader validates old ASTs before dropping completed history or rewriting pending inputs. The new compact reader regenerates English trace labels; copied owned names/source identities and exact arithmetic grouping are preserved. Labels are not saved calculation semantics.

## Bounds and source ownership

Input traversal is limited to 250,000 nodes, depth 256, and 10,000 entries per container. Domain guards still limit 256 owned slots, 64 owned wheels, and 64 pending landings. Local development text/files remain bounded at 8 MiB before parsing. Smaller JSON is not a reason to remove validation.

Sources: [codec.ts](../src/persistence/codec.ts), [amountCodec.ts](../src/persistence/amountCodec.ts), [pendingCodec.ts](../src/persistence/pendingCodec.ts), [legacyV7.ts](../src/persistence/legacyV7.ts), [schema.ts](../src/persistence/schema.ts), [snapshots.ts](../src/game/snapshots.ts), [repository.ts](../src/persistence/repository.ts).

## Optional cloud envelope

D1 stores canonical minified schema-8/encoding-1 JSON unchanged, with separate server columns for verified Discord identity, cloud revision, timestamp, shared cooldown and the last idempotent operation. Those columns are not GameState parameters or earnings. Cloud upload/load currently use compact uncompressed JSON; transport compression remains a future separate concern. The 256 KiB cloud guard does not replace local codec validation/bounds or the 8 MiB private import limit. See CLOUD_SETUP.md and migrations/0001_cloud_saves.sql.
