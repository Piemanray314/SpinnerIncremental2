# Playtime Contract

State schema 14. These are client-recorded future leaderboard inputs, not authoritative proof of activity. No account/online leaderboard implementation is added. FORMULAS.md owns equations and intervals.

| Field | Meaning |
| --- | --- |
| startedAt | Safe integer wall timestamp in milliseconds, assigned when this fresh baseline first loads |
| activeMs | Nonnegative safe integer loaded time committed by the controlling runtime |
| totalMs | Nonnegative safe integer elapsed age, including offline time; at least activeMs |

Stats is a purple, centered one-column text list with compact 16px rows: bold Stat: followed by its value on the same line, with 3px vertical padding. It unlocks with Inventory/Glossary. Its live projection updates once per second; committed time is saved with actions and normally every 15 seconds, with best-effort release/pagehide/HMR flush. Total age comes from first-start plus the nondecreasing saved projection. Clock rollback cannot erase recorded age. Background loaded time counts; standby tabs do not. Refresh/restart starts a new active anchor and adds no offline active catch-up. Browser suspension/termination can prevent final writes, so unsaved active time may be lost. No timer interval is a hard durability guarantee.

Time commits use the same revision/lock/repository path as gameplay, without changing balances, lifetimes, upgrade spending, guide rewards, pending outcomes or spin anchors. Count a sample only after its write succeeds; failed writes pause normally and are not cheating flags. Disposal/start/stop waits for in-flight work. Cloud/private transfers use the final drained revision because release may checkpoint time. Private balance edits and simulations retain that drained playtime; explicit imports/Cloud Load intentionally restore the supplied whole progress snapshot, including its time. Dev Reset starts both counters over, as requested.

First-start and counters belong to the gameplay snapshot, not Discord identity, profile name or session metadata. Explicit cloud restoration is not a time merge across devices. Future leaderboard trust, offline clock manipulation and multi-device reconciliation need an owner/server policy. The approved schema-13 reset begins measurement now; no historical active time is invented.

Sources: src/game/playtime.ts, src/runtime/controller.ts, src/runtime/lifecycle.ts, src/ui/Stats.tsx, src/presentation/playtime.ts, src/runtime/cloudLoad.ts, src/persistence/codec.ts and schema.ts.

Explicit pi-confirmed reset creates fresh playtime at the local Confirm/preparation timestamp and retains no previous active/total history. The validated fresh candidate is durable while server confirmation is pending; actual gameplay resumes only after local completion/recovery. See PROGRESS_RESET.md; this is an explicit reset, not an automatic migration.
