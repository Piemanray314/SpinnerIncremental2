# Currency Contract

Current state schema 12 / encoding 1 / rules-2. Decimal arithmetic and canonical Amount encoding are unchanged. FORMULAS.md owns all reward, price, funding and disposal equations; FORMATTING.md owns presentation.

| Stable ID | Singular / plural | Display order | Current / lifetime state fields | Cost/refund wire code |
| --- | --- | --- | --- | --- |
| pies | pie / pies | 0 | pies / lifetimePies | p |
| rotations | rotation / rotations | 1 | rotations / lifetimeRotations | r |
| scraps | scrap / scraps | 2 | scraps / lifetimeScraps | s (schema 12+) |

All six fields are canonical nonnegative Amounts, initialized to zero and encoded explicitly as normalized mantissa/exponent tuples. Current balances, actual upgrade spending and credited refunds are distinct. Lifetimes record earned funding, never a balance recomputation or wheel-income label. Normal scrapping increments lifetimeScraps; refunds preserve lifetimes. The right bar displays all current balances, retaining its existing two lifetime rows. Exact dev disclosure includes lifetimeScraps. All labels and multi-currency quotes use central metadata.

Pies/rotations retain existing slot/travel rewards and prices. Scraps currently comes only from consuming an unequipped slot or inactive wheel. It has no spending content, slot resource, critical result, Slotcha type or modifier yet. CURRENCIES registers three economic currencies; SPIN_CURRENCIES freezes the two currencies supported by current/retained Play interpretations. Unsupported Scraps landings fail explicitly rather than silently dropping rewards. New resource support needs its own accepted-snapshot interpretation design.

Scrap is atomic with removal and source-notification cleanup. Slot gain is derived capacity; wheel gain is half maximum frame capacity, keeping fractional amounts. A slot mounted anywhere cannot be scrapped. An active wheel cannot be scrapped, so the active main wheel is protected. Inactive wheel disposal returns all mounted slots, retaining their identity, level and other properties. It does not refund individual/global upgrade spending, reset unlocks, regrant items or reuse IDs. Existing pending Play prevents disposal; independent accepted Slotcha rolls retain their reservation and outcomes. A scrapped latest acquired slot may leave lastSlotId as a historical identity; settled acquisition counters remain valid, and the screen handles the missing result object without rerolling.

Shared affordability/quotes accept partial balance views, treating an absent balance as zero funds; real saves require all declared balance/lifetime fields. Missing/invalid prices still fail configuration validation and are never Free. Per-currency payment/refund code supports scraps with the same exact-actual-paid policy. No price or progression changes accompany this registration.

Schema 11 and earlier supported saves gain scraps=lifetimeScraps=0, preserving all other progress and accepted outcomes. Previous currency-map codes remain frozen; old schemas cannot contain s payments/refunds. Current/backup migrate independently and atomically with originals retained. Unknown newer versions and malformed numeric fields are refused. See SAVE_SCHEMA.md and SAVE_COMPATIBILITY.md.

Local-only Set Balance is private fixture tooling, not gameplay or an online administrator endpoint. It validates decimal/scientific input, raises the selected lifetime only to cover funding if necessary, never lowers prior lifetime or forges refunds, and uses the existing locked archived save replacement. No pending Play/Slotcha is permitted. It remains Git-ignored and absent from hosted builds; signing in never enables it.

Sources: src/game/types.ts, currencies.ts, scrapping.ts, spending.ts; src/presentation/currencies.ts and costs.ts; src/persistence/codec.ts and schema.ts.
