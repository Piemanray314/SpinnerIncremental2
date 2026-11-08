# Save Schema and Encoding Registry

Current writer: **state schema 19 / encoding 1 / rules-2 / calculation interpretations 5, 6, 7, 8, 9, 10, 11 and 12**. This is compact JSON, not compression, encryption, a checksum, or anti-cheat proof. Local development exports have no formatting whitespace; formatted and minified JSON inputs are both accepted. Future cloud compression can wrap this payload separately.

[SAVE_COMPATIBILITY.md](SAVE_COMPATIBILITY.md) owns migration/recovery policy. [Upgrade Contract](objects/UPGRADES.md) owns permanent upgrade IDs. The typed codecs, not English labels or property-name heuristics, define field meanings.

The owner approved a fresh schema-13 development baseline. Pre-13 transition sections below are historical archive-reader references, not playable migrations. Normal startup archives/reset recognized pre-13 pairs; transfers refuse them. See SAVE_COMPATIBILITY.md.

## Versioning rules

- `version` identifies the state contract; `encoding` identifies its wire representation. Both must be supported explicitly. Never reuse a short key, tuple position, enum code, or retired upgrade ID with a different meaning.
- New writers emit only schema 19 / encoding 1. Schemas 13..18 have preserving transitions into 19; earlier explicit readers remain for archive inspection only; normal startup archives recognized pre-13 pairs before the owner-approved reset. Supported current progress requires preserving transitions for future updates. It does not guess encodings from array shape.
- Unknown newer state, encoding, or pending-calculation versions are refused and protected from recovery overwrite. Older applications cannot be expected to open newer saves. Future releases must keep the promised readers/migrations or explicitly refuse unsupported data without destroying originals.
- `rulesRevision` governs explicit price refunds; `revision` is the optimistic write counter; `tuning` is the supported content family. They are independent of schema, encoding, and calculation interpretation. The earlier schema-8 encoding/ID transition changed no economics. Schema 9 applies owner-approved item formulas to future actions; global prices/refund policy and rules-2 remain unchanged.
- Definitions are not copied into every owned item. Owned items refer to current definition IDs. Frozen pending inputs copy the effects and parameters needed to settle an already accepted spin independently of today's definitions.

## Economic amounts and costs

Every declared Amount is `[mantissa, exponent]`, e.g. `["1.23",2]` = 123 and `["1",150000]` = 10^150000. The mantissa is a **string**, preserving existing Decimal precision; only the bounded exponent is native numeric. Zero is exactly `["0",0]`.

Mantissas are nonnegative and normalized, with no redundant trailing zero; exponent must be a safe integer of magnitude at most 10^15. Decode re-encodes to verify canonical form. Invalid tuple length, native numeric mantissa, negative/nonfinite/noncanonical amount, or out-of-range exponent is refused. Formatting never participates. A non-economic extension named `value` is not an amount.

Costs/spending maps use `p` = pies, `r` = rotations and `s` = scraps (schema 12+); omitted currency components remain omitted. Every registered upgrade must have a spending map. `{}` records known zero spending; it does not declare a free price. Only the validated purchase contract's `{ free: true }` declares a free purchase.

## Root fields

Root names stay readable. These are the complete encoded fields:

- Headers: `version`, `encoding`, `tuning`, `rulesRevision`, `revision`.
- Amounts: `pies`, `rotations`, `scraps`, `lifetimePies`, `lifetimeRotations`, `lifetimeScraps`.
- Owned collections/references: `slots`, `wheels`, `inventory`, `loadout` (`mainWheelId`, ordered `supportWheelIds`).
- Global progression: `upgrades` (six-digit ID → purchased level), `upgradeSpending` (same IDs → short currency map), `creditedRefunds` (short currency map).
- Acquisition: `slotcha` (independent accepted/settled state and frozen four-stage pending roll, detailed below).
- Guide: guide = {step: integer 0..12, welcomeDismissed: boolean, seenTargets?: GuideDestination[], seenUpgrades?: ID→questStep, seenQuestStep?:integer, hideHighlights?:boolean}. The optional bounded unique stable-ID list records opened navigation destinations; absence means unvisited and preserves the preceding schema-13 shape. Presentation metadata only.
- Playtime: playtime = {startedAt, activeMs, totalMs}, safe nonnegative integer milliseconds; totalMs≥activeMs. These fields are native counters, not Amount tuples.
- Sequencing: `nextSlot`, `accepted`, `settled`, `pending` (null or frozen spin).
- Preferences: `reducedMotion`, `showWheelResults`, `showNotifications`, `automatic`, `numberFormat`, `hideMaxed` (boolean, fresh default true), optional spinResultsMode (permanent/brief/never).
- Notifications: `notifications` with `inventorySlots`, `inventoryWheels`, `buildSlots`, `buildWheels`, `slotcha`.
- Bounded diagnostics: `diagnostics` with `checkId`, `context`, `at`.

**`last` is never persisted.** It remains an in-memory full Spin for the current session. Loading sets it to null; the last reward header/breakdown resets until another spin finishes. Earned balances, lifetimes, orientations, and accepted/settled counters remain saved. Settlement protection uses those counters and pending identity, not the presence of last history.

## Owned rows

| Row | Key | Meaning |
| --- | --- | --- |
| Slot | i / d / n | Owned ID / definition ID / owned name |
| Slot | l / t / c | Level / tier / palette color ID |
| Slot | q / p | Integer quality / purity, each 1..20 |
| Slot | b | Positive owned baseValue Amount tuple (schema 10) |
| Wheel | i / d / n | Owned ID / definition ID / owned name |
| Wheel | l / s / a | Level / ordered slot references including nulls / settled angle |
| Wheel | q / u | Integer quality / purity, each 1..20 (p retains its old payment meaning) |
| Wheel | c / p | Last upgrade cost Amount / price revision (1 = wheel-1, 2 = wheel-2, 3 = wheel-3, 4 = wheel-4, 5 = wheel-5) |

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
| y | Frozen wheel type: Resource / Support / Modifier; required only for format 7 |
| q | [slotQuality, slotPurity, wheelQuality, wheelPurity]; required only for format 7. Empty slot ratings are 0/0; all owned item ratings are 1..20. |
| w | `[wheelId, wheelDefinitionId, wheelName, wheelColor, wheelLevel]` |
| s | `[slotIdOrNull, slotDefinitionIdOrNull, slotName, slotLevel, slotTier]` |
| a | `[fromDegrees, travelDegrees, toDegrees, selectedIndex]` |
| e | null for empty, or copied effect: `["r", currency, Amount]`, `["a", target, Amount]`, `["m", target, Amount]` |
| l / o / c | Copied level rule / operation / resolved currency |
| b / v | Accepted base / evaluated slot value as Amounts |
| k | `[criticalChance, acceptedRoll, acceptedHits]` |

Effect targets are `main` or an explicit currency. Modifier handlers remain unsupported. No calculation labels, recursive trees, or duplicate critical subtrees are written. The reader rebuilds the full semantic AST from these frozen inputs using frozen `calculationV1` for formats 5/6 or `calculationV2` for format 7, then checks accepted slot values, critical chance/hits, all three totals, geometry, timing, level domains, sources, targets, and sequencing under the supported interpretation. It never rolls again or substitutes current catalog values. A disagreement is invalid data, not permission to replace the accepted reward.

The old verbose reader validates old ASTs before dropping completed history or rewriting pending inputs. The new compact reader regenerates English trace labels; copied owned names/source identities and exact arithmetic grouping are preserved. Labels are not saved calculation semantics.

## Bounds and source ownership

Input traversal is limited to 250,000 nodes, depth 256, and 10,000 entries per container. Domain guards still limit 256 owned slots, 64 owned wheels, and 64 pending landings. Local development text/files remain bounded at 8 MiB before parsing. Smaller JSON is not a reason to remove validation.

Sources: [codec.ts](../src/persistence/codec.ts), [amountCodec.ts](../src/persistence/amountCodec.ts), [pendingCodec.ts](../src/persistence/pendingCodec.ts), [legacyV7.ts](../src/persistence/legacyV7.ts), [schema.ts](../src/persistence/schema.ts), [snapshots.ts](../src/game/snapshots.ts), [repository.ts](../src/persistence/repository.ts).

## Optional cloud envelope

D1 stores canonical minified schema-13/encoding-1 JSON unchanged, with separate server columns for verified Discord identity, cloud revision, timestamp, shared cooldown and the last idempotent operation. Those columns are not GameState parameters or earnings. Cloud upload/load currently use compact uncompressed JSON; transport compression remains a future separate concern. The 256 KiB cloud guard does not replace local codec validation/bounds or the 8 MiB private import limit. See CLOUD_SETUP.md and migrations/0001_cloud_saves.sql.

## Schema 8 → 9 preserving transition

Assign each owned slot/wheel quality=purity=1; default hideMaxed=true. Keep all existing levels, ownership, prices actually paid, globals/spending, balances/lifetimes, angles, preferences, sequencing and format-5/6 pending outcomes. Advance each schema-8 checkpoint write revision once; direct schema-7/6 inputs apply their earlier steps as well. No economic refund/reset. New actions use format 7 with frozen ratings/type and slot.intrinsic semantics; new wheel payments use code 3. Old price codes and accepted interpreters remain frozen. Both checkpoints are archived/rewritten atomically; failures retain originals. Schema 9 requires explicit rating/preference fields; unknown newer schemas/calculations/encodings are safely refused. D1 uses the same decoder/writer; deploy its validator before uploading schema-9 snapshots. No SQL migration is needed.

## Schema 10: owned base values and Slotcha

Root slotcha contains accepted, settled, readyAt, lastSlotId and pending. Pending is null or {v:1,i:acceptedId,t:startedAt,d:3000,c:frozenCooldownMs,type,quality,purity,base}. Each draw is {e:[[value,weight],...],i:selectedIndex,a:[from,travel,to]}. Type values are stable kind keys; quality/purity values are native integer ratings; only base values use canonical Amount tuples. Explicit typed serialization does not infer economic meaning from property names. Pending version >1 is protected as newer. Structure, domains, sequence, supported base tables and weighted landing consistency validate before use.

Each owned slot persists b=baseValue. Schema-9→10 preserves all progress/preferences/payments and accepted Play outcomes, adds empty Slotcha state, and assigns the known previous base from a frozen mapping (pie1=1,pie3=3,add2=2,times2=2). It advances write revision once. Earlier supported 6/7/8 readers apply this extra step too; paired checkpoint archive/rollback semantics remain. No reset/refund or new Play interpretation. Unknown newer state/encoding/Slotcha versions are safely refused. D1 frontend/validator update together; no SQL migration.

## Schema 11: capacity transition and Slotcha interpretation 2

Root/owned fields and encoding 1 retain their meanings. New pending acquisition writes {v:2,i,t,d:3000,c,h:1000,f:[colorId,wordIndex],type,quality,purity,base}. h is the one-second hold after each spin; f freezes a known palette color and integer word index 0..4. The frozen interpretation-2 vocabulary derives the final name from accepted ratings/base/type/color/word index. Both fields are explicit typed inputs, not economic amounts. v:1 retains its original no-hold timing, fixed type name/color and 12-second settlement; its writer omits h/f. v:2 takes 16 seconds. Versions >2 are protected as newer; a schema-10 pending version >1 is also refused. Unknown cosmetic/timing domains fail validation.

Supported schemas 6..10 migrate to 11 with one additional schema write-revision step per checkpoint. Validate the complete source with the frozen former consumed-capacity rule before applying the approved ordered overflow return; validate the result under current rules. All owned names/colors/stats, balances/lifetimes, payments, globals and accepted Play/Slotcha outcomes remain. Earlier transitions still apply, including frozen owned bases. Both local checkpoints archive/rewrite atomically; failure retains originals. Repeated schema-11 reads do not move slots again. Current schema-11 over-capacity data is rejected. No reset, refund, new Play calculation interpretation, rules revision or D1 table migration. Frontend and cloud validator must update together.

## Schema 12: Scraps balances and disposal

Add explicit root Amount tuples scraps and lifetimeScraps. Current writer requires both; malformed/missing values are not inferred. Spending/creditedRefunds maps add permanent short code s for scraps, retaining p/r meanings; schemas 6..11 retain their original two-currency domains. No nested property-name inference or amount-format change.

Supported schema-11 checkpoints gain only the two zero fields and advance write revision once. Direct 10/9/8/7/6 inputs take 2/3/4/5/6 schema steps plus any explicit rules step, retaining all previously documented transformations. Schema-11 capacity is already current and is not repaired again. Both checkpoints archive/rewrite atomically. No rules revision, price refund, reset, accepted-calculation interpretation or D1 SQL migration. Frontend/server validator update together.

Scrap removes an owned record/reference and obsolete source notifications while crediting current/lifetime scraps in one ordinary saved action. Slots returned from a scrapped inactive wheel remain owned. Historical Play snapshots need no current objects. Slotcha lastSlotId is a completed source identity, allowed to outlive a scrapped item; it is never reconstructed or regranted. No new save ledger is introduced.

## Schema 13: opening guide and playtime baseline

Current fields are explicit typed guide/playtime objects. There is no property-name amount heuristic. Schema-13 writers persist frozen Slotcha v3 as v:3 with existing h/f/draw fields plus z=paidRotations Amount tuple, including canonical zero for the explicitly free first roll. Its ID determines the frozen version-3 paid quote; validate exact receipt, sequence, timing, appearance, weights and geometry. Unknown v>3 is protected. Accepted Play format remains 7; upgrades do not alter frozen inputs.

Prior development records are archived/reset only at normal local startup under the owner’s explicit instruction. Public decode/transfer and cloud Load refuse discarded snapshots. Separate decodeArchivedSave validates supported old structure for archive/replacement checks, never gameplay restoration. No historical time reconstruction or cost refund is claimed; new counters start at real first-load time. Account metadata and D1 tables do not change. Unknown newer headers block overwrite/reset.

## Schema 14: combo histories and approved preserving transition

Current writer is schema 14 / encoding 1. Owned wheel h=[color,count] records null/0 initially; palette IDs and safe nonnegative integer counts are validated. Inactive or combo-locked wheels cannot retain nonzero/color history. Wheel p=4 records the new post-floor 10^(p+q−2) price interpretation; p=1/2/3 retain their existing meanings. Source schema 13 requires its exact old upgrade ID/spending domain, source one-position support frames and supported last-payment interpretation before normalization/expansion. New permanent IDs 001007..001010 start at Level 0 / empty spending. Preserve accepted inputs, balances and ownership. Normal paired migration archives pre-combo-update-v14. Pre-13 reset/archive policy is unchanged; another reset is not authorized.

Format-8 spin j=[comboUnlocked,strongoLevel,congoLevel,scalingLevel]; landing h=[previousColor,previousCount,landedColor,resultColor,resultCount]. Existing q/y rating/type fields apply to formats 7/8. Regenerate combo factor ASTs from the frozen interpretation and verify color/count, criticals, all accepted totals and geometry. Owned prior history is checked when that owned wheel is still present. No current catalog lookup is needed to validate an accepted outcome. Header v>8 is refused; schema 13 cannot contain v8. Old accepted v5/6/7 retains base-3 criticals; v8 uses base 2. Empty placeholder circles are UI only and are never serialized as owned or accepted wheels.

Guide optional seenUpgrades maps registered IDs to integer quest steps 0..current step; seenQuestStep is also 0..current step, and hideHighlights is boolean. Unknown IDs, duplicates in destination lists and malformed values are refused. Missing optional fields do not trigger a reset. spinResultsMode, when present, must agree with showWheelResults (Never=false, otherwise true). UI mode does not persist completed result history.

## Local checkpoint envelope (outside gameplay payload)

The IndexedDB saves store also supports checkpoint-recent and checkpoint-older, each {version:1,capturedAt:safe nonnegative wall-time milliseconds,save:encoded gameplay snapshot}. This envelope version is independent of the contained schema/encoding/rules. Unknown newer envelopes or snapshots are preserved and not used; malformed optional history is skipped. Normal saves rotate at five-minute spacing, not per animation. Ordinary current/backup wire contracts are unchanged.

Explicit replacements archive safety envelopes under the matching operation archive key plus :checkpoints, then rebase both to the replacement atomically. Repair archives use pre-support-frame-repair:<time>:<repaired revision>; normal recovery also retains the displaced raw pair at pre-local-recovery:<time>:<restored revision> in addition to the existing quarantine record. See SAVE_COMPATIBILITY.md for the narrow one-position support repair eligibility and no-reset guarantees.


## Schema 15 / calculation 9

Owned slot and wheel rows require z:boolean for scrapProtected. This row field is not currency and is distinct from format-9 pending spin z:boolean (the frozen Combo Rotations unlock). Spin j remains the exact four-field combo input tuple; formats 8/9 use the same five-field per-landing h outcome tuple. Format 9 preserves the critical roll in k but empty landings require effective chance/hits zero. Its combo AST and capped flat rotation terms are regenerated by the version-specific interpreter and compared against accepted totals.

Frozen V14_UPGRADE_IDS retains the preceding 15 upgrade identities; schema 15 requires the new 000004 level/spending maps too. Source-14 input must have the exact old key domain; normalize zero new purchase/empty spending, initialize protection using the approved legacy matching rule, preserve every economic/owned/time/pending field, and advance revision once. Source 13 takes its existing frame transition plus this step. Format-8 pending calculations remain version 8; no new flag or arithmetic is added to them. Unknown state >15, spin >10, newer encoding/payment/acquisition headers remain protected.

Normal schema-14 current/backup migration archives the untouched pair at pre-item-protection-v15 and rewrites both atomically. Migration failure retains originals; repeated loading is idempotent. Safety checkpoint envelopes remain version 1 and their supported payloads are decoded through the same preserving readers.

## Play format 10: corrected multiplication growth

State schema 15 and encoding 1 are unchanged. New pending v=10 uses q×b/100 multiplier growth; retained formats 7..9 use q×b/5. Format 10 has the same fields and combo/critical/rotation semantics as format 9 (including j, h and z); selection of the intrinsic handler is the only interpretation change. Both codec and snapshot validator dispatch by v. At that release v>=11 was protected; current supported versions are in the header. No owned amounts, progress or prices are migrated.


## Individual wheel payment code 5

Schema 15 / encoding 1 adds the explicit wheel price code p=5 (wheel-5) for clamped half-purity scaling. Existing p=1..4 keep frozen meaning; p=4 still validates the full-purity factor even when today's quote is cheaper. New factories and subsequent level purchases record 5; current balance/levels and old p fields do not migrate or reset. Source schemas ≤14 refuse code 5, and older schema-15 builds already refuse unknown newer wheel-payment codes. Code 6+ remains protected. Play interpretation 10 and all accepted snapshots are unchanged.

Collection filters, selected item identities, navigation focus counters and highlight source are not serialized; ui/uiSession.ts holds them only for the current mounted app session. Reload starts fresh UI controls without altering gameplay.

## Schema 16 / Slotcha interpretation 4

Current writer is schema 16 / encoding 1, rules-2, Play 10. Schemas 13/14/15 preserve into 16; earlier readers remain archive-only. No reset or SQL migration. Source-15 checkpoints advance revision once. Existing historical field/enum meanings are unchanged.

slotcha adds required offer (null or a frozen acquisition) and giftGranted (boolean). pending and offer are mutually exclusive; accepted=settled+Number(pending||offer). offer must use interpretation 4. Both reserve one inventory position/ID. Encoding an acquisition uses existing keys plus j=attempt and k=paidScraps Amount tuple; v=4 and z=paidRotations retain the normal purchase identity/payment. These apply to pending and offer identically. No owned item or ID is created for offer. Future root/acquisition versions are protected, including unknown versions in offer. All numeric, geometry/table/appearance, sequence and payment semantics validate.

Schemas <=15 default offer=null and giftGranted=false. Source pending v1..3 remains unchanged and auto-grants under its retained interpretation. Newly accepted v4 results require Claim. Existing owners' once-only gift occurs through a separate runtime transaction after the preserving paired migration; no random values are generated while decoding. A full inventory defers gift delivery instead of deleting objects or invalidating progress. See SLOTCHA.md for the full contract and SAVE_COMPATIBILITY.md for archives/retries.

## Explicit player progress reset metadata

The reset envelope is independent of GameState schema (currently 18 / encoding 1). The saves store can temporarily hold confirmed-progress-reset-v1: {version:1,input:{accountId:string|null,id:UUID,answer:10-digit-string},revision:expectedLocalRevision,fresh:validatedFreshStoredState}. A reset resumes before normal activation. On server confirmation the entire saves store is cleared atomically and only fresh current/backup/checkpoint-recent/checkpoint-older are written. No old gameplay archive survives this explicitly confirmed irreversible action. Optional browser metadata spinner-local-progress-epoch-v1:<accountId> binds local score generation; it is outside GameState and is not proof of earned progress. CloudInfo adds progressEpoch (legacy responses default 0); leaderboard requests include the local generation. Full behavior: objects/PROGRESS_RESET.md.


## Schema 17 / Play 11

Root wheelScrapUnlocked is an explicitly serialized/validated boolean, initially false; it persists the four-owned-wheels milestone. Source schemas ≤16 derive it from owned count≥4 (wheel disposal was previously locked); source-16 revisions advance once, with earlier transitions cumulative. No objects, levels, funds, lifetimes, payments, time, guide, notifications, progress epochs or pending acquisitions are reset. Owned z remains a validated legacy provenance flag but no longer prevents disposal. UI view/filter preferences remain session-only and are not encoded.

Local startup preserves the untouched raw current/backup pair at pre-collection-qol-v17 before atomically replacing independently decoded checkpoints. Keep prior archives and supported spaced recovery checkpoints. Failed writes roll back both records and the archive; newer primary/backup versions block replacement. Known pre-13 reset policy is unchanged.

New Play v=11 keeps the exact compact field layout of v10. Only Resource-wheel production is interpreted differently: pies ×2^level, non-pies ×1.5^level. Preserve accepted 5..10 under their retained handlers, including v10 multiplier growth. No reinterpretation of accepted landings/totals, ownership or labels. State 16 cannot contain Play11; state>17, pending>11 and newer encoding/acquisition/payment codes remain protected. Deploy frontend and cloud validator together; no SQL migration.


## Schema18 / Play12: non-pie compression and GUI preference

Required root guiScale is an integer 50..125 in 5-point steps, default 85. It is a native presentation percentage, never an Amount. Source schemas≤17 default only this new preference and take their cumulative preserving revision steps; source17 advances once. Preserve every economic/owned/payment/time/notification/milestone field and accepted Play5..11/Slotcha1..4 outcome. No reset/refund or SQL migration. Local startup archives the raw current/backup pair at pre-resource-scaling-v18 before atomically rewriting both independently; preserve earlier archives, supported spaced checkpoints and reset-generation metadata. Failures roll back all replacements; newer headers remain protected.

Play12 keeps the compact pending shape of11. Frozen effect/level/type/currency/upgrade/critical/combo inputs regenerate the new non-pie contribution tree and check accepted totals. In-memory Trace adds binary log with left=argument, right=base; new semantic terms distinguish true production, other factors, logarithm and compressed contributions. Traces are still not saved recursively. Pending11 retains compounded Resource-wheel non-pie growth and uncompressed other factors. Source17 refuses pending12; current18 accepts supported5..12 and protects state>18/pending>12. Frontend/server validators must ship together before cloud transfer of new snapshots.


## Schema19: post-Slotcha quests and unlock notice colors

Wire fields/amounts/pending formats are unchanged. Guide step now ranges0..12;10 is Combo Game?,11 Decked and Loaded,12 End game!!. The old V18_GUIDE_DESTINATIONS domain remains frozen. Appended IDs: screen:Leaderboards, glossary:types:support, glossary:types:multiply, glossary:calculations:combo, glossary:calculations:non-pie. Source≤18 must retain its old0..10/domain; reject forged future guide metadata before transitioning.

Validate the complete source before deriving current quest progress from already-owned upgrades/equipped slots. An old terminal10 announces the replacement quest again; its same-step Combo Gamer dismissal is cleared. Existing visited destinations, unrelated dismissals, funds, levels, time, payments, inventory, notifications, and pending Play5..12/Slotcha1..4 remain intact. Source18 increments revision once; earlier supported sources take cumulative steps. No new calculation interpretation, balance/reset/refund or SQL migration. Current and backup migrate independently and atomically after retaining the raw pair at pre-guide-extension-v19. Unknown newer records remain protected. Frontend/server validators must ship together.
