# Save Compatibility and Price-Change Refunds

Current playable baseline: schema **19**, encoding **1**, rules **rules-2**, content **development-4**, Play interpretation **12**, new Slotcha interpretation **4**. IndexedDB remains spinner-incremental-local, version 1, store saves.

## Explicit owner-approved guide reset

On November 7, 2026 the owner requested **Reset progress** for the opening-guide and balance update. Recognized development schemas 1..12 are archived as the raw current/backup pair at pre-guide-reset-v13, then replaced together with a fresh pair in one transaction (schema 13 at that release; the current writer creates schema 19). This clears gameplay balances, owned/purchased progress, accepted rolls, previous statistics, notifications and settings; it starts guide/playtime anew. No old payments are reconstructed or refunded. The first multiplier is now base 1.5 and Another one? costs 100 pies. This is a specific pre-release reset exception, not authorization for future resets or an unimplemented released-price migration.

Preserve an existing archive instead of overwriting it. Validation/write failure rolls back all replacements. A current/newer or incompatible backup blocks an old-current reset; a mixed current schema-13/pre-reset backup also blocks automatic replacement. Newer schema, encoding, content family or calculation/acquisition headers stay protected. Missing current with only a recognized discarded backup can be archived/reset as a pair. Reopening schema 13 never resets again. Malformed discarded data is archived, not trusted as earned progress. No D1/profile deletion or SQL migration.

decodeSave accepts schema 19 directly and schemas 13..18 through preserving transitions; discarded pre-13 data cannot resume. decodeArchivedSave retains the bounded explicit legacy readers for structural inspection of archived records and safe cloud replacement only. Their old amount/price/capacity/pending interpretations stay frozen; producing a typed inspection result does not authorize resuming it. Old preserved-transition tests apply to the archive reader; former local migration assertions were replaced by current reset coverage. No preserving migration into playable schema 13 is claimed.

## Current state, accepted outcomes and history

Current state validates current definitions/ownership, placement/capacity, canonical amounts, guide/playtime, actual spending/refunds, supported levels/prerequisites and counters. Accepted Play freezes operands/order/geometry/critical rolls/duration/totals; upgrades during animation never rewrite it. Active placement/loadout changes wait; inactive-wheel editing and eligible unequipped-slot scrapping may proceed. Supported historical interpretation checks do not consult current owned labels/prices. Current Slotcha acceptance freezes outcomes plus the actual version-3 rotation price and charges once; reload settles once without charging again. Completed calculations remain session-only; balances/counters persist. The authorized reset deliberately clears pre-baseline pending work rather than migrating it.

## Atomic current/backup recovery

Ordinary saves require the expected write revision and one-step advance. Lock loss/stale writers cannot overwrite the winner. Supported current rules transitions archive both raw checkpoints at pre-rules-migration and rewrite independently in one transaction, never merging progress. Failed writes retain originals. Recovery rechecks both, refuses a valid current/unknown newer data, quarantines displaced malformed current, and restores one whole current-baseline backup to both records. Recovery can lose later progress; it does not merge or duplicate rewards/refunds. Storage, rule rejection, revision conflict and calculation/configuration diagnostics remain distinct and do not imply cheating.

## Released upgrade price-change policy

For eligible zero-based global upgrades only, refund **actual recorded per-currency spending** and reset purchased level/spending to zero when an explicit released rules transition names the affected ID. Upgrade spending records accumulate actual before/after balance debits atomically, including bulk, explicitly Free levels and future discounted final quotes. Never recompute historical cost using today's curve, labels, JSON equality or last-level price. Prices require explicit Free declarations; empty/missing configuration is unavailable.

Refunds restore current balances and separately record creditedRefunds; lifetimes, accepted rewards/counters and owned item levels do not increase/reset. Per-currency funding checks use lifetime+credited refunds, including scraps and Decimal quantization. Rules IDs make transitions idempotent across retries, current/backup and recovery. No unbounded payment ledger is needed. Amount precision/exponent bounds still apply.

Slots/wheels have separate intrinsic progression; no item-level refund/reset is approved. Another one?, Multipliers!, Additional Wheel Slot, Spinning for Slots and Infinite Energy Glitch remain blocked from automatic global reset until the owner defines grant/unlock/capacity/loadout retention. Dependents fail closed. Do not invent replacement grants or delete items through a price migration. Current schema-14 progress retains the schema-13 payment baseline and rules-2; no released refund plan is added by this pre-release reset. Future revisions still require explicit versioned data and safe retention rules.

## Optional cloud and private transfers

Cloud Save/Load remain explicit authenticated actions with the existing shared one-hour cooldown and configured owner exemption. Schema-13 snapshots are accepted through the preserving transition; current schema-14 snapshots are accepted directly. Discarded cloud payloads are refused without consuming a load cooldown; their raw bytes remain. An explicit current-baseline Cloud Save can validate a known old stored snapshot for archival replacement, rotating its raw payload into cloud backup atomically. Malformed/newer current or backup blocks replacement; no profile/name/cooldown reset is invented. The old backup is archival and cannot be loaded into the new game. Deploy frontend/server validation together. Account metadata stays outside gameplay.

Cloud Load stops/drains, obtains the exclusive lock, uses the final drained revision, archives displaced local checkpoints at pre-cloud-load and restores the supplied whole validated current snapshot. Local dev imports similarly archive at pre-local-dev-import. Neither earns money, merges time, resets accounts or recomputes old rewards. Discarded input is refused, never auto-reset through transfer. Only normal local startup performs the approved archive/reset.

All private transfer/reset/balance/simulation code and tests stay Git-ignored under .local-dev and absent from hosted bundles. Missing private files resolve to a null panel. Balance edits and batch grants preserve the final drained playtime; imports/Cloud Load intentionally restore supplied time, and explicit Reset starts it anew. Stop/drain/revision/cancellation protections prevent obsolete async restarts or silent overwrites.

## Compatible guide presentation metadata

Optional guide.seenTargets adds bounded unique stable destination IDs to schema 13. Missing metadata remains accepted and means no remembered visits; no reset, revision transition, balance/time adjustment or accepted-spin reinterpretation is needed. The typed codec copies the optional list explicitly. Only presentation actions change it. Red item notification records are independent. Source registry and clearing behavior are documented in PROGRESSION_GUIDE.md.

## Preserving schema 13 → 14

The owner approved preserving all progress for combos, frame expansion and individual price changes. Validate the complete source under schema-13 frame sizes/capacities and retained wheel payment formulas, then append zero new global levels/empty spending maps, expand addition/multiplication wheels to 5/6 positions with nulls, initialize each combo history to null/0, and apply capacity growth to existing levels. Balances, lifetimes, purchased levels, source payment amounts, names/colors, time and accepted outcomes stay unchanged. No individual-price refund or reset. Normal load archives the raw current/backup pair at pre-combo-update-v14 and rewrites both independently in one transaction, preserving an existing archive. Rollback retains originals; newer backup headers block replacement; repeated loads do not migrate twice. Recovery keeps the existing quarantine/archive protections.

New purchases record wheel-4; retained wheel-1/2/3 prices remain frozen for earlier last-payment validation. New spins use interpretation 8 (critical base 2 and frozen combo inputs). Older 5/6/7 outcomes retain their original criticals/arithmetic, including a pending spin across frame expansion. A retained one-position support result uses its frozen visual geometry until the next current spin; Build uses expanded positions. Completed histories still require no current ownership or price/label definitions.

For guide correction, an old Step 7 that has not bought Multipliers! returns to the second-support purchase step, clearing incompatible later notice acknowledgements. Already-completed later guide steps/unlocks remain retained. New progression explicitly requires buying Multipliers! and equipping its granted wheel.

Optional guide metadata now also records dismissed upgrade IDs with their quest step, the last acknowledged quest step and Hide Quest Highlights. Absent fields retain prior defaults. Optional spinResultsMode uses permanent/brief/never and stays consistent with showWheelResults; old true/false means Brief/Never. Typed selectors validate these without interpreting native counters as economic amounts. No D1 table/profile migration is needed; frontend/server validation must ship together.

## Local-only error recovery controls

The Git-ignored dev panel remains available in recovery, blocked and error modes, even without loaded state. Export preserves the raw current/backup pair and concise runtime diagnostics in a clearly marked recovery report (not an importable gameplay save). Import still validates the supplied gameplay save. An explicit import or confirmed Reset Progress stops/drains the runtime, obtains the existing exclusive lock, checks the raw pair has not changed, archives that pair under a unique pre-local-dev-recovery key, and atomically replaces both checkpoints. Failed writes preserve originals; no automatic reset or cloud change occurs. Recovery controls stay accessible beneath introductory UI; the welcome popup appears only while active. Hosted builds still exclude all private tools.

## Explicit mixed-frame repair and independent safety checkpoints

A development incident contained schema-14 addition/multiplication supports with 5/1 positions, although the contract requires 5/6. Both consecutive autosave records shared it, so neither passed the normal decoder. This is a stale-layout compatibility inconsistency, not evidence of cheating. The report cannot establish the exact HMR/session sequence that produced it. Current grants already create complete 5/6-position frames; both grant/reload paths now have a focused regression.

The normal decoder remains strict. An explicit Repair Support Wheel Layout action is offered only for the known schema-14/encoding-1 one-position support rows with pre-wheel-4 payment codes and null/zero combo history, and only when padding them to the frozen 5/6 sizes makes the entire current/backup pair valid. Other frame damage, bad ownership/economics/snapshots, incompatible content and newer versions refuse repair. Add null positions only; preserve angles, levels, payments, amounts, ownership and frozen accepted outcomes. Advance each changed checkpoint revision once. Recheck the transaction's current records, archive the untouched pair under a unique pre-support-frame-repair key, then replace atomically. No automatic repair, reset, refund or definition inference from labels. Reloading repaired records never repairs twice.

Every ordinary write now verifies its encoded payload through the current decoder before touching storage, as well as validating state before encoding. This guards serializer/read-contract drift; it cannot prove a future content revision will support an older save. Such revisions still require explicit frozen readers/transitions and grant round-trip tests.

In addition to current and the immediately preceding backup, IndexedDB retains checkpoint-recent/checkpoint-older. On the first save and then eligible writes at least five minutes apart, rotate the previous validated current snapshot into this bounded two-point history. The older point changes only on rotation. No animation polling or network traffic is added; history payloads are decoded for rotation only when due. Existing saves need no root-schema reset; checkpoints build from future successful writes. Backward wall-clock changes can postpone rotation without affecting earnings or creating a flag.

When current fails, prefer the ordinary backup, then recent, then older, using full supported validation for each. Unknown/newer primary or ordinary backup still blocks restoration. Optional unreadable/newer history is not used; normal rotation preserves newer envelopes/payloads. Recovery remains a deliberate action, may lose work since its checkpoint, and restores a whole snapshot without merging money, rewards or refunded amounts. Accepted outcomes still settle once.

Repair, normal recovery, the approved old-development reset, Cloud Load, and private import/reset archive displaced safety history and rebase both safety points to the selected replacement in the same transaction. This prevents fallback from crossing a reset/import boundary and resurrecting unrelated progress. Failed safety writes roll back the main replacement too. Preserving migrations can retain older supported history; each fallback is decoded/migrated independently. All checkpoints remain local to this browser and are not a substitute for a separate cloud/export backup.

Recovery diagnostics include the frame identity and expected/actual position counts, and the controller retains startup check IDs without rewriting saved diagnostics or assigning cheat flags. Private recovery reports also include the spaced checkpoints when present. Owner-provided incident snapshots and repaired exports stay Git-ignored; no account/database operation is needed.

Sources: persistence/frameRepair.ts, checkpoints.ts, repository.ts, schema.ts, runtime/controller.ts and tests/saveSafeguards.test.ts.


## Preserving schema 14 → 15

The owner approved preserving existing progress and accepted spins. Add protected-item provenance metadata and zero/empty records for Combo Rotations (000004). Surviving starter slot identities and initial wheel identities are protected. Old grant provenance is not recoverable exactly: for each purchased support grant, conservatively protect all extant matching definition/base/default q=p=1/color slot candidates, regardless of names/current levels. New grants mark their actual new identities directly; new Slotcha slots default unprotected. Missing/deleted items are never recreated, and previous scrap rewards are not reversed.

Validate the complete supported source, archive current/backup at pre-item-protection-v15 before replacement, and migrate each independently in one transaction. Increment a source-14 revision once; retain schema-13 frame expansion and both cumulative steps when necessary. No reset, price refund, replay, time merge, D1 schema or account change. The preceding narrow mixed-frame repair still applies only to eligible malformed schema-14 rows; its result then passes this preserving transition too.

New Play acceptance uses format 9: no empty-slot critical hits, the flat-first combo formula and optional capped Combo Rotations. Frozen format 8 uses the captured old combo/critical interpreter, including critical hits on empty landings that were already accepted. Formats 5..7 remain frozen. Purchases during pending animation cannot retroactively activate the new reward. Completed results remain session-only. Local/Cloud Save validation must use the matching frontend/server revision; an older application safely refuses schema 15.

Source-14 raw golden fixtures are synthetic; owner exports remain ignored. Regression tests cover actual ordered payouts, default/Strongo/Scaling terms, capped flat awards, duplicate settlement, old pending outcomes, protected acquisition, both grant frame sizes and migration rollback/idempotence.

## Multiplier correction without a state migration

Schema 15 / encoding 1 now writes Play format 10. Multiplication growth uses q×b/100; addition/resource effects and prices are unchanged. Accepted formats 5..9 remain supported, with 7..9 retaining q×b/5 multiplication. Decode and snapshot validation select the intrinsic handler by accepted format, never current owned state. No reset, refund or balance rewrite; At that release format 11+ was protected; the schema-17 follow-up below explicitly supports 11. Frontend and cloud validation must be released together before transferring new pending spins.


## Half-purity prices without rewriting paid progression

New individual quotes apply the owner-approved 10^max(0,q+floor(p/2)−2) factor. Preserve all existing levels, balances, spending and accepted outcomes. New wheel purchases use wheel-5; wheel-4 validates its frozen previous factor instead of comparing old payments with new prices. No state-schema bump or replay is needed: the payment code is explicit and older readers already safely refuse unknown codes. Global released-price refunds are outside this individual-price change. Frontend/server validation must match before cloud transfer of wheel-5 saves; there is no D1 migration or account operation.

Inventory/Build filters, separate slot/wheel selections, workbench focus and most-recent Open source persist only inside the UI session. They never enter gameplay saves, refunds, ownership or cloud payloads. Imported/deleted item references resolve through current owned collections; navigation does not equip or scrap anything.


## Owned item renaming

Renaming writes the existing owned name field atomically with one action revision, using the same canonical codec and save lock. No amount, payment, lifetime, refund or schema transition occurs. Accepted spin names remain frozen; owner-edited current names cannot reinterpret historical calculations. Cancel/Escape never dispatch a rename. Blank, excessive-length or control-character input and unowned identities are rejected without mutation. This is distinct from the server's once-daily unique account display name.

## Preserving schema 15 → 16: unclaimed Slotcha results

Validate supported source state and its accepted rolls, retain a raw current/backup archive at pre-slotcha-choices-v16, then rewrite both independently in one transaction. Add offer=null and giftGranted=false, increment each source checkpoint revision once; preserve money/lifetimes, levels, spending, time, ownership, guide and pending Play/Slotcha outcomes. Earlier playable schemas retain their preceding transitions. A failed write rolls back archive/replacements; newer current/backup versions block migration/recovery. Reopening migrated records does not migrate twice.

After activation, existing Slotcha owners get the approved four-slot gift in one separately saved transaction using injected randomness, guarded by giftGranted. Full inventory defers delivery with an explicit Claim Starter Slots control. No random generation in the decoder, invented refund, reset or deleted item. The flag, generated objects, IDs and notifications commit together. A preceding backup can legitimately restore the whole earlier state, never merge gifts with a later checkpoint.

New accepted acquisition interpretation 4 freezes attempt, actual paidScraps and the original paidRotations. Completion persists an unclaimed offer without an owned grant. Reroll pays once/replaces only that offer; Claim atomically grants once and starts its frozen cooldown. Original v1..3 accepted acquisition behavior stays automatic. Cloud Save/Load supports pending and offered snapshots through the same validator; frontend/Worker must ship together. No D1 SQL/profile changes are required.

## Owner-approved irreversible player reset

The Settings pi-confirmed reset is an explicit exception to normal preserving replacements. It erases every local gameplay backup/archive rather than creating an undo archive, clears current and backup cloud snapshots for the authenticated account, and removes its leaderboard report. Identity remains unchanged; signed-out resets affect this browser only. A durable pre-request reset intent plus idempotent server consumption resumes interrupted confirmed resets before gameplay/leaderboard publication. Unknown commit outcomes remain paused; no network error can silently authorize returning to old progress after a possible cloud reset. Stale reports are fenced by a progress generation independently of CloudInfo revision. See objects/PROGRESS_RESET.md; no GameState schema reset/migration or individual refund is introduced.


## Preserving schema 16 → 17: collection disposal and Play growth

Preserve current progress and all accepted Play/Slotcha outcomes. Add wheelScrapUnlocked from owned wheel count≥4, then retain it permanently through ordinary actions (including disposal below four). Earlier supported sources take their cumulative prior steps. Each schema-16 record advances its revision once; no level reset/refund or economic rewrite. Historical scrapProtected/z stays encoded/validated as provenance; starter/granted items now use the current placement/scarcity rules.

Archive raw current/backup together at pre-collection-qol-v17 before replacing both in one transaction. On failure retain originals; retries/reloads do not advance again. Recover each whole checkpoint independently; never merge milestone flags, balances or refunds across snapshots. Spaced older supported checkpoints still decode through the preserving path. Unknown newer schemas/interpretations remain protected. Reset receipts, pending reset intent and external progress-generation fences are unchanged.

Play11 uses currency-targeted Resource wheel growth. Accepted formats5..10 stay frozen, with the same outcomes and exactly-once settlement even if current definitions/names/levels change. New actions use calculationV4; retained format10 uses calculationV3. Slotcha4 offers/receipts/gift flags retain their existing schema-16 interpretation. Frontend/server validators ship together. No D1 schema/account operation.


## Preserving schema17 →18

Add saved guiScale=85 for old supported inputs; keep all funds/lifetimes, actual payments/refunds, levels, ownership, time, unlocks and pending outcomes. Source17 increments revision once, earlier sources cumulatively. Normal migration archives the raw pair at pre-resource-scaling-v18 then writes both independently in one transaction. Failure retains originals; retry/reload cannot repeat the step. Unknown newer backups block replacement; supported fallback restores a whole checkpoint, never merging balances/preferences across revisions. Existing reset intent/epoch and checkpoint-chain rules remain unchanged.

New spins use Play12: additive non-pie Resource-wheel true scaling and a single log10 compression per ordered additive source. Frozen Play5..11 interpreters remain supported, including11’s compounded1.5^L and original non-pie support/critical payouts. Historical labels/definitions/current ownership still cannot reinterpret accepted inputs. No individual/global price changes, payment reconstruction, released refund migration or reset. GUI confirmation is an ordinary atomic saved preference action and may occur during accepted Play without modifying its snapshot. Frontend/server validators must match on the next deployment; there is no D1 schema/setup change.


## Preserving schema18 →19

The expanded guide needs a new supported state contract (steps0..12 and appended stable notice destinations), not an economic migration. Fully validate the source under its old guide domain before extending the sticky sequence from already-purchased Combo Gamer!/Infinite Energy Glitch and filled equipped-wheel slots. Old terminal10 gets a fresh quest announcement; only its same-step Combo Gamer dismissal is cleared. Existing progress, actual spending/refunds, all accepted outcomes, and old visited/notification settings stay intact. No refund/reset or price/progression unlock changes.

Archive both untouched checkpoints at pre-guide-extension-v19 before replacing either; migration and archive roll back together on failure. Source18 increments once, retries/reloads do not repeat it, and unknown newer backups block replacement. Recovery restores one complete independently decoded checkpoint. Spaced checkpoints retain their supported readers. Confirmed reset intents bind their original validated source revision rather than a decoder-incremented migration revision; finishing an already-confirmed reset writes the validated fresh state in the current schema. This is receipt compatibility, not authorization to reset any account. Newer/invalid reset sources remain blocked. Matching frontend/Worker ship together without D1 changes.
