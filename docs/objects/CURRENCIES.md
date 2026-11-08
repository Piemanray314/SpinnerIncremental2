# Currency Contract

Current state schema 18 / encoding 1 / rules-2. Decimal arithmetic and canonical Amount encoding are unchanged. FORMULAS.md owns all reward, price, funding and disposal equations; FORMATTING.md owns presentation.

| Stable ID | Singular / plural | Display order | Current / lifetime state fields | Cost/refund wire code |
| --- | --- | --- | --- | --- |
| pies | pie / pies | 0 | pies / lifetimePies | p |
| rotations | rotation / rotations | 1 | rotations / lifetimeRotations | r |
| scraps | scrap / scraps | 2 | scraps / lifetimeScraps | s (schema 12+) |

All six fields are canonical nonnegative Amounts, initialized to zero and encoded explicitly as normalized mantissa/exponent tuples. Current balances, actual upgrade spending and credited refunds are distinct. Lifetimes record earned funding, never a balance recomputation or wheel-income label. Normal scrapping increments lifetimeScraps; refunds preserve lifetimes. The right bar displays all current balances, with lifetime totals/completed spins moved to Stats. Exact dev disclosure includes lifetimeScraps. All labels and multi-currency quotes use central metadata.

Pies/rotations retain existing slot/travel rewards and prices. Scraps currently comes from consuming an unequipped slot after Slotcha unlocks. Wheel disposal unlocks permanently after four owned wheels. It has no spending content, slot resource, critical result, Slotcha type or modifier yet. CURRENCIES registers three economic currencies; SPIN_CURRENCIES freezes the two currencies supported by current/retained Play interpretations. Unsupported Scraps landings fail explicitly rather than silently dropping rewards. New resource support needs its own accepted-snapshot interpretation design.

Scrap is atomic with removal and source-notification cleanup. Slot gain is derived capacity; wheel gain is half maximum frame capacity, keeping fractional amounts. A slot mounted anywhere cannot be scrapped. An active wheel cannot be scrapped, so the active main wheel is protected. Inactive wheel disposal returns all mounted slots, retaining their identity, level and other properties. It does not refund individual/global upgrade spending, reset unlocks, regrant items or reuse IDs. Active placement changes wait during pending Play; eligible unequipped-slot disposal remains available. Independent accepted Slotcha rolls retain their reservation and outcomes. A scrapped latest acquired slot may leave lastSlotId as a historical identity; settled acquisition counters remain valid, and the screen handles the missing result object without rerolling.

Shared affordability/quotes accept partial balance views, treating an absent balance as zero funds; real saves require all declared balance/lifetime fields. Missing/invalid prices still fail configuration validation and are never Free. Per-currency payment/refund code supports scraps with the same exact-actual-paid policy. No price or progression changes accompany this registration.

The historical schema-12 archive interpretation gives schema 11 and earlier supported saves scraps=lifetimeScraps=0, preserving all other progress and accepted outcomes. Previous currency-map codes remain frozen; old schemas cannot contain s payments/refunds. The current guide update instead uses the explicit owner-approved schema-13 archive/reset boundary; future current-baseline changes require preserving transitions. Unknown newer versions and malformed numeric fields are refused. See SAVE_SCHEMA.md and SAVE_COMPATIBILITY.md.

Local-only Set Balance is private fixture tooling, not gameplay or an online administrator endpoint. It validates decimal/scientific input, raises the selected lifetime only to cover funding if necessary, never lowers prior lifetime or forges refunds, and uses the existing locked archived save replacement. No pending Play/Slotcha is permitted. It remains Git-ignored and absent from hosted builds; signing in never enables it.

Sources: src/game/types.ts, currencies.ts, scrapping.ts, spending.ts; src/presentation/currencies.ts and costs.ts; src/persistence/codec.ts and schema.ts.

Another one? now costs 100 pies; Slotcha acquisition spends rotations after its first Free normal roll. No Scraps sink is added. Right-bar active currencies are Pies/Rotations and Scraps once its unlock is owned (or positive funds exist); Stats lists lifetime currency totals.

Combos and critical base 2 apply only to slot-generated pies/rotations in new format-8 spins; travel rotations remain separate. New combo upgrades spend pies and record actual payments in the existing per-currency maps. Individual level prices gain a post-floor rating factor; no global upgrade price or refund policy changes. Effective wheel capacity (base plus level growth) is the capacity used by the wheel-scrap calculation.


Combo Rotations adds a new rotation earning source in spin interpretation 9: sum capped combo counts from all active wheels, appended flat after every multiplier and physical/resource rotation calculation. It increments current and lifetime rotations exactly once at settlement, never scraps or pies. Its one-time price is 1000 rotations. Initial/granted provenance remains recorded, but current disposal uses placement/scarcity rules instead of provenance; the last owned Resource slot cannot be scrapped.

Scraps now funds Slotcha rerolls: 1/2/4/8/... per successive attempt on one unclaimed purchase. Spending never reduces lifetimeScraps, is frozen as paidScraps, and grants no spin reward/refund. Claim is Free; the normal acquisition rotation curve is unchanged. See FORMULAS.md / SLOTCHA.md.


Schema17 preserves all economic fields and pending payouts. Slot disposal warnings count categories across inventory/mounted slots; wheel warnings compare remaining ownership with all unlocked positions. Neither warning nor cancel grants income. Count-bound Yes is revalidated atomically. Resource wheel production in new Play11 compounds pies by2^L and non-pies by1.5^L; physical rotations, Support1.4^L and flat combo rotations are unchanged. Accepted formats5..10 retain prior factors. See FORMULAS.md.


Play12 nerfs only non-pie slot-generated spin resources, currently rotations. Each additive source is its intrinsic/flat value times the additive Resource-wheel true factor, times1+log10(the product of all other applicable factors). Supports retain order and explicit currency targeting. Pies, physical rotations and flat capped Combo Rotations retain prior rules; disposal/reroll/refund accounting is unchanged. Accepted formats5..11 remain frozen. Native guiScale preferences do not enter currency math.
