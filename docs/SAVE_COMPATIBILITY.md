# Save Compatibility and Price-Change Refunds

Current playable baseline: schema **13**, encoding **1**, rules **rules-2**, content **development-4**, Play interpretation **7**, new Slotcha interpretation **3**. IndexedDB remains spinner-incremental-local, version 1, store saves.

## Explicit owner-approved guide reset

On November 7, 2026 the owner requested **Reset progress** for the opening-guide and balance update. Recognized development schemas 1..12 are archived as the raw current/backup pair at pre-guide-reset-v13, then replaced together with a fresh schema-13 pair in one transaction. This clears gameplay balances, owned/purchased progress, accepted rolls, previous statistics, notifications and settings; it starts guide/playtime anew. No old payments are reconstructed or refunded. The first multiplier is now base 1.5 and Another one? costs 100 pies. This is a specific pre-release reset exception, not authorization for future resets or an unimplemented released-price migration.

Preserve an existing archive instead of overwriting it. Validation/write failure rolls back all replacements. A current/newer or incompatible backup blocks an old-current reset; a mixed current schema-13/pre-reset backup also blocks automatic replacement. Newer schema, encoding, content family or calculation/acquisition headers stay protected. Missing current with only a recognized discarded backup can be archived/reset as a pair. Reopening schema 13 never resets again. Malformed discarded data is archived, not trusted as earned progress. No D1/profile deletion or SQL migration.

decodeSave accepts only current playable snapshots. decodeArchivedSave retains the bounded explicit legacy readers for structural inspection of archived records and safe cloud replacement only. Their old amount/price/capacity/pending interpretations stay frozen; producing a typed inspection result does not authorize resuming it. Old preserved-transition tests apply to the archive reader; former local migration assertions were replaced by current reset coverage. No preserving migration into playable schema 13 is claimed.

## Current state, accepted outcomes and history

Current state validates current definitions/ownership, placement/capacity, canonical amounts, guide/playtime, actual spending/refunds, supported levels/prerequisites and counters. Accepted Play freezes operands/order/geometry/critical rolls/duration/totals; upgrades during animation never rewrite it. Active placement/loadout changes wait; inactive-wheel editing and eligible unequipped-slot scrapping may proceed. Supported historical interpretation checks do not consult current owned labels/prices. Current Slotcha acceptance freezes outcomes plus the actual version-3 rotation price and charges once; reload settles once without charging again. Completed calculations remain session-only; balances/counters persist. The authorized reset deliberately clears pre-baseline pending work rather than migrating it.

## Atomic current/backup recovery

Ordinary saves require the expected write revision and one-step advance. Lock loss/stale writers cannot overwrite the winner. Supported current rules transitions archive both raw checkpoints at pre-rules-migration and rewrite independently in one transaction, never merging progress. Failed writes retain originals. Recovery rechecks both, refuses a valid current/unknown newer data, quarantines displaced malformed current, and restores one whole current-baseline backup to both records. Recovery can lose later progress; it does not merge or duplicate rewards/refunds. Storage, rule rejection, revision conflict and calculation/configuration diagnostics remain distinct and do not imply cheating.

## Released upgrade price-change policy

For eligible zero-based global upgrades only, refund **actual recorded per-currency spending** and reset purchased level/spending to zero when an explicit released rules transition names the affected ID. Upgrade spending records accumulate actual before/after balance debits atomically, including bulk, explicitly Free levels and future discounted final quotes. Never recompute historical cost using today's curve, labels, JSON equality or last-level price. Prices require explicit Free declarations; empty/missing configuration is unavailable.

Refunds restore current balances and separately record creditedRefunds; lifetimes, accepted rewards/counters and owned item levels do not increase/reset. Per-currency funding checks use lifetime+credited refunds, including scraps and Decimal quantization. Rules IDs make transitions idempotent across retries, current/backup and recovery. No unbounded payment ledger is needed. Amount precision/exponent bounds still apply.

Slots/wheels have separate intrinsic progression; no item-level refund/reset is approved. Another one?, Multipliers!, Additional Wheel Slot, Spinning for Slots and Infinite Energy Glitch remain blocked from automatic global reset until the owner defines grant/unlock/capacity/loadout retention. Dependents fail closed. Do not invent replacement grants or delete items through a price migration. Current schema-13 fresh progress uses rules-2; no released refund plan is added by this pre-release reset. Future revisions still require explicit versioned data and safe retention rules.

## Optional cloud and private transfers

Cloud Save/Load remain explicit authenticated actions with the existing shared one-hour cooldown and configured owner exemption. Only schema-13 snapshots are accepted for upload/load. Discarded cloud payloads are refused without consuming a load cooldown; their raw bytes remain. An explicit current-baseline Cloud Save can validate a known old stored snapshot for archival replacement, rotating its raw payload into cloud backup atomically. Malformed/newer current or backup blocks replacement; no profile/name/cooldown reset is invented. The old backup is archival and cannot be loaded into the new game. Deploy frontend/server validation together. Account metadata stays outside gameplay.

Cloud Load stops/drains, obtains the exclusive lock, uses the final drained revision, archives displaced local checkpoints at pre-cloud-load and restores the supplied whole validated current snapshot. Local dev imports similarly archive at pre-local-dev-import. Neither earns money, merges time, resets accounts or recomputes old rewards. Discarded input is refused, never auto-reset through transfer. Only normal local startup performs the approved archive/reset.

All private transfer/reset/balance/simulation code and tests stay Git-ignored under .local-dev and absent from hosted bundles. Missing private files resolve to a null panel. Balance edits and batch grants preserve the final drained playtime; imports/Cloud Load intentionally restore supplied time, and explicit Reset starts it anew. Stop/drain/revision/cancellation protections prevent obsolete async restarts or silent overwrites.
