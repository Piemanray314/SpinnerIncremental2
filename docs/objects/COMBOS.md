# Wheel Combo Contract

Current state schema 18 / encoding 1 / new spin interpretation 12 (retained5..11 frozen). FORMULAS.md owns the arithmetic; SAVE_COMPATIBILITY.md owns transitions. This is local Play gameplay, separate from Slotcha acquisition selectors.

| Parameter | Contract |
| --- | --- |
| WheelInstance.combo.color | Last nonempty landed slot palette ID, or null; default null |
| WheelInstance.combo.count | Nonnegative safe integer, default 0; counts consecutive matches after the first color |
| ComboInputs | Frozen unlocked boolean and Strongo/Congo/Scaling purchased levels |
| Landing.slotColor | Frozen landed slot color (not wheel-frame color), or null on an empty position |
| Landing.combo.previous | Copied pre-spin owned history |
| Landing.combo.color/count | Accepted next history, committed once at settlement |
| Landing.combo.calculation | Reward AST for that wheel's actual capped combo effect |

Combo Gamer! unlocks tracking. Before it, histories remain null/0 and no combo factor is added to the reward expression. First nonempty color starts at Combo 0; the next identical color is Combo 1. A different color starts a new Combo 0. Empty landings reset to null/0. Unequipping a wheel resets its history. Reordering or swapping two already-active wheels preserves history on each owned identity. Replacing an active wheel with a stored wheel resets the outgoing wheel. Editing its slots between spins does not itself reset the wheel's color history.

Counts continue beyond the effective cap. Initially only the first 10 matches affect the reward; Combo Congo can raise this to 100. All active wheel factors multiply into global scaling after criticals. Slot-generated pies and rotations are scaled; physical travel rotations are not. No additional random draw or network traffic is introduced. Safe-integer/numeric-range guards are engineering limits, not added gameplay caps.

Acceptance freezes history, landed colors, upgrade inputs, all arithmetic and totals. Individual/global purchases during animation affect later spins. Settlement applies the saved payout/history once; refresh cannot reroll or advance the combo twice. Current-state validation checks valid palette IDs/counters, inactive/locked resets, and matching owned prior history where a pending format-8/9 wheel still exists. Frozen outcomes remain independently interpretable without today's ownership, labels, definitions or prices. Completed traces remain session-only; histories and accepted inputs persist.

Wire: owned wheel h=[color,count]; format-8/9 spin j=[unlocked,strongo,congo,scaling]; landing h=[previousColor,previousCount,landedColor,resultColor,resultCount]. Count/level fields are native bounded integers, not currency tuples. The codec regenerates factor ASTs and validates the stored outcome and reward totals. Older interpretations have no combo fields and keep their original critical magnitude.

Popup shows [N Combo!] for positive accepted counts, without truncating the displayed streak to the effective cap. Permanent/Brief/Never controls visibility only. Sources: content/comboRules.ts (frozen format 8), game/combos.ts, engine.ts, snapshots.ts, persistence/pendingCodec.ts and schema.ts, ui/WheelView.tsx.


Current format 9 uses F=1 at zero combo; otherwise 1.1+(0.1+0.1×Strongo)×(effectiveCombo−1)^(1+0.01×Scaling), with the first 1.1 outside growth. Format 8 retains its original coefficient×count^exponent through game/combosV1.ts; current code is game/combos.ts. Never reinterpret accepted totals under the new formula.

Combo Rotations (000004, Slots, one time, 1000 rotations, requires Combo Gamer!) freezes a separate boolean Spin.comboRotations. The current wire stores it as spin z; format 9 requires this field, formats ≤8 omit it. When enabled, sum each active wheel's capped positive combo count and append it as flat rotations after travel and all resource/global factors. Empty landings reset count to zero. Current counts still grow beyond the cap; only the paid flat reward and multiplier use the effective cap. Settlement credits balance and lifetime rotations once with the ordinary reward. Upgrade purchases during animation affect future accepted spins only. The resource/rotation explanations traverse this same AST with stable combo.rotations terms and source wheel IDs.


In Play12, the combined critical/combo factor remains multiplicative for pies but enters the combined other-factor product inside each non-pie source’s logarithm. It is not compressed separately per wheel. Capped flat Combo Rotations remain outside every factor/logarithm. Count, cap, history/reset and frozen input parameters are unchanged; accepted earlier formats retain their payouts.
