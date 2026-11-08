# Master Formula Reference

Current rules: November 8, 2026 / state schema 19 / encoding 1 / rules-2 / new calculation format 12 (retained formats 5/6/7/8/9/10/11 supported) / development-4.

**Maintenance contract:** update this file whenever any formula is added, changed, or removed. This is the numeric reference; GAME_DESIGN.md owns intent and approval, and object documents own parameter contracts. Source links identify the implementations. Values marked provisional are authorized development tuning, not release balance.

## Notation and Arithmetic

- Ls = cumulative individual slot level; Lw = individual wheel level; T = slot tier.
- U(name) = global upgrade level, starting at 0. Slots begin at Level 1; wheels begin at Level 0.
- b = positive owned SlotInstance.baseValue (definition effect supplies its creation default), or WheelDefinition.baseValue for wheel pricing (currently 1). q = owned quality, p = owned purity; both are integers 1..20, default 1. Currency amounts are nonnegative decimal values.
- Arithmetic: decimal.js, 40 significant digits. In-memory canonical strings; saved value = mantissa × 10^exponent, with normalized mantissa in [1,10), or zero represented by ["0",0]; wire amounts are [mantissaString, exponentNumber] tuples. Stored exponent magnitude ≤ 10^15 is an engineering guard.
- Neutral additive value = 0; neutral multiplicative value = 1. Explanations omit these terms without changing payouts.
- Source: [numbers.ts](../src/game/numbers.ts), [amountCodec.ts](../src/persistence/amountCodec.ts), [codec.ts](../src/persistence/codec.ts).

## Individual Slot Effects and Capacity

Current formats 10..12 use corrected multiplier growth to q×b/100; resource and addition formulas remain unchanged. Accepted formats 7/8/9 retain the original q×b/5 multiplier formula. The owner approved replacing the old resource +1/level and support +10%/level rules with these intrinsic values. Use x = cumulative slot level (starting at 1):

| Intrinsic value | Formula |
| --- | --- |
| Resource V_r(x) | b × floor(q^(q/8) × x × ((x + 99)/100)^(1.5 + q/20)) |
| Addition V_a(x) | b + q×b/5 × floor(q^(q/8) × x × ((x + 99)/100)^(1.2 + q/20)) |
| Multiplication V_m(x) | b + q×b/100 × floor(q^(q/8) × x × ((x + 299)/300)^(2 + q/20)) |

Pie resource effect = (V_r + applicable Tasty Pies flat) × Scrumptious Pies × Economic Boom × wheel scaling. Pie-targeted support effect = (V_a or V_m) × wheel scaling. Non-pie production uses the compression rule below. Keep these separate trace terms; the intrinsic leaf has semantic ID slot.intrinsic. No modifier gameplay is added.

| Separate term | Formula / scope |
| --- | --- |
| Tasty Pies flat | U(Tasty Pies), pie resource slots only |
| Scrumptious Pies | 2^U(Scrumptious Pies), pie resource slots only |
| Economic Boom | 1 + 0.2 × U(Economic Boom), resource slots only |
| Resource wheel scaling, pies | 2^Lw |
| Resource wheel true scaling, non-pies | 1 + 0.5×Lw (+50% additive per level, outside logarithmic compression) |
| Support wheel scaling | 1.4^Lw, including multiplier magnitude |
| Unspecified modifier level scaling | 1 in isolated previews; playable modifier handlers require owner rules |

A base-2 addition slot at Level 1 / q=1 has intrinsic magnitude 2.4; on a Level 1 support wheel this is 3.36. The first multiplier now has base 1.5, intrinsic 1.515 and Level-1 wheel magnitude 2.121. Purity affects prices/capacity, not intrinsic production. No global flat boost is defined.

Derived capacity is independent of current level; log means **log10**:

| Slot type | Capacity |
| --- | --- |
| Resource C_r | ceil(sqrt(q×p) × max(1, floor(log10(b)))) |
| Addition C_a | ceil(sqrt(q×p) × L), L = 1 if b ≤ 2, otherwise max(1, floor(2×log10(b−2))) |
| Multiplication C_m | ceil(sqrt(q×p) × L), L = 1 if b ≤ 2, otherwise max(1, floor(4×log10(b−2))) |

Current bases 1/3/2/2 at q=p=1 consume 1 each. Clamp the entire floored logarithmic term to at least 1 before multiplying by sqrt(q×p), then ceil. Thus even b=0.1 or support b≤2 costs ceil(sqrt(q×p)); q=4,p=9 costs 6. The approved schema-11 transition returns overflow slots to inventory in position order; accepted rewards stay frozen. Historical archive schemas 6..10 are first validated against their frozen old consumed-capacity rule (final clamp only, support b≤2 capacity 1). All slots occupy one position. Modifier capacity remains undefined and fails configuration validation until designed.

Retained formats 5/6 use their frozen original arithmetic: resource base + (Ls−1) + Tasty flat, support base × (1+0.1×(Ls−1)), then original type factors and 2^Lw for all wheels. They are used only for already accepted spins, never new actions.

Sources: [itemMath.ts](../src/game/itemMath.ts), [current calculationV4.ts](../src/game/calculationV4.ts), [retained calculationV1.ts](../src/game/calculationV1.ts), [current trace wrapper](../src/game/trace.ts).

## Ordered Rewards and Criticals

1. Start each resource total at 0.
2. Main resource landing adds its evaluated slot effect.
3. Resolve pie-targeted supports in displayed order: addition adds and multiplication multiplies the running pie total. For non-pies, keep additive sources separate and attach a multiplier only to the sources already introduced (see current compression below). Empty landings perform no slot operation.
4. Apply combined critical/combo scaling to pies normally; include those factors inside each non-pie source’s combined other multiplier.
5. Add physical travel rotations separately.

A support targeting “main” uses the main landed resource's currency, falling back to the main frame's default currency for an empty landing.

For each active wheel with an occupied landing (formats 9..12; retained 5..8 keep their original rules):

- Critical Chance C = Lw + U(Lucky Wheels), measured in percentage points. Base chance before these terms is 0%.
- Critical magnitude M = 2 × 1.1^U(Power Wheels).
- Guaranteed hits = floor(C / 100).
- Extra hit = 1 when an independent uniform roll r in [0,1) is less than (C mod 100)/100, otherwise 0.
- H = guaranteed hits + extra hit for an occupied position. An empty landing has effective chance 0%, H=0 and factor 1, including when the wheel would otherwise guarantee criticals. Retain one sampled critical draw per wheel so emptiness does not change other outcomes.
- Wheel critical scaling = M^H.
- Global critical scaling G = product of all active wheel critical scalings.

Final pies = ordered pie total × (G × combinedComboFactor).
Final rotations = (actual travel degrees / 360 + sum of compressed non-pie contributions) + Combo Rotations.
Combo Rotations = 0 before its unlock, otherwise sum(min(actual per-wheel combo count,10+U(Combo Congo))) over all active wheels. This flat rotation reward is outside every multiplier; empty/reset streaks contribute 0.

Supports do not scale physical rotations. Different additive and multiplicative support orders are intentionally not interchangeable.

Fresh Level 0 noncritical main-only 3-pie example: 3 × 1 = 3 pies.
Current paid Level 1 main/support examples (slot levels 1, q=p=1):
Addition then multiplication: (3 × 2 + 2.4 × 1.4) × (1.515 × 1.4) = 19.85256 pies.
Reversed supports: (3 × 2) × (1.515 × 1.4) + 2.4 × 1.4 = 16.086 pies. Isolated base-2 multiplier fixtures now yield 26.47008/20.328 pies; accepted formats 7..9 retain 31.4496/23.52.
Retained format-5/6 accepted examples remain 40 and 28 pies respectively, without recomputation under format 7.

Source: [calculationV1.ts](../src/game/calculationV1.ts) / [current trace wrapper](../src/game/trace.ts), [engine.ts](../src/game/engine.ts).

## Levels, Slot Prestige, and Individual Prices

| Rule | Formula |
| --- | --- |
| Slot maximum level | 100 × T |
| Completed slot prestiges K | floor((Ls - 1)/100) |
| Maximum number of slot prestiges | T - 1 |
| Current ordinary-level block end | min(100T, ceil(Ls/100) × 100) |
| Prestige eligibility | Ls mod 100 = 0 and Ls < 100T |
| Slot prestige price | 10000^(K + 1) rotations |
| Prestige transition | Ls → Ls + 1; preserve cumulative effects |
| Ordinary slot next-level price | floor(sqrt(b) × (x^2 + 4)/4 × ((x + 100)/100)^((x/4) × sqrt((5+q)/(10+p)))) × 10^max(0,q+floor(p/2)−2) pies |
| Individual wheel next-level price | 100 × floor(sqrt(b) × (x^3 + 3) × ((x + 100)/100)^(x^2 × (5+q)/(5+p))) × 10^max(0,q+floor(p/2)−2) rotations |
| Wheel level cap / prestige | No gameplay cap; no wheel prestige |

x is the **current** individual level. At a slot prestige boundary the manual prestige price replaces the ordinary next-level purchase. Tier 1 stops at 100. Buy Max never crosses a prestige boundary or automatically pays prestige.

The quality/purity factor multiplies after all existing flooring/scaling. The current exponent is max(0,q+floor(p/2)−2): q=p=1 gives ×1; q=3,p=2 gives ×100; q=4,p=9 gives ×1000000. A floored zero remains an explicitly Free individual level. Slot prestige and global prices do not receive this factor. Retained wheel-3 payments validate the pre-factor curve; wheel-4 retains 10^(p+q−2); new payments record wheel-5 with the clamped half-purity factor.

Individual wheels start at 0; the first 0→1 purchase costs 300 rotations at b=q=p=1. The ×100 applies **after flooring**, only to this individual wheel formula. Global upgrade prices are unchanged. The old 5-pie spare purchase is removed; the starting spare remains. Slotcha now acquires slots.

Source: [costs.ts](../src/game/costs.ts), [wheelPrices.ts](../src/game/wheelPrices.ts), [itemMath.ts](../src/game/itemMath.ts), [entities.ts](../src/game/entities.ts), [engine.ts](../src/game/engine.ts).

## Global Upgrade Prices and Limits

Prices are per consecutive level, not cumulative totals. Formula x is the current global level.

| Upgrade | Maximum | Next-Level Price |
| --- | --- | --- |
| Another one? | 1 | 100 pies |
| Multipliers! | 1 | 150 pies; requires Another one? |
| Additional Wheel Slot | 4 | 10^9, 10^40, 10^1000, 10^150000 pies; requires Multipliers! |
| Tasty Pies | 3 | 5, 50, 250 pies |
| Scrumptious Pies | 1 | 1,000 pies |
| Economic Boom | 5 | 500, 1,500, 4,500, 10,000, 25,000 rotations |
| Faster Wheels | 22 | 5^x pies |
| Lucky Wheels | 50 | 3 × (10/3)^x pies |
| Power Wheels | 50 | 100 × 10^x rotations |
| Spinning for Slots | 1 | 10,000 pies; unlock Slotcha |
| Infinite Energy Glitch | 1 | 10,000 rotations; unlock Manual/Automatic |
| Combo Gamer! | 1 | 100,000 pies; visible only when lifetime pies >20,000 |
| Strongo Combo | Uncapped | 10^6 × 10^x pies |
| Combo Congo | 90 | 10^12 × 2.8^x pies |
| Combo Rotations | 1 | 1,000 rotations; requires Combo Gamer! |
| Scaling Combo | Uncapped | 10^9 × y^2 × y^(y^(y/100)) pies; y=x+1 is the level being bought |

Small fractional formula prices (<10^6) are floored. Larger fractional formula prices retain arithmetic precision, unless their formula explicitly includes floor (individual prices do). Lucky price uses the equivalent 10^x / 3^(x-1) for x≥1 to avoid a repeating-third approximation changing exact small integer prices; x=0 costs 3.

For Buy n, sum costs at x, x+1, …, x+n-1 **for every required currency**. Purchase the greatest affordable count up to the selected 1/10/100/Max and remaining cap/block. Check every currency before any deduction. A one-time unlock grants its owned objects once, in the same transaction.

Price configuration must contain canonical nonnegative amounts with a positive component. An intentionally free fixture/future level must be exactly `{ free: true }`; missing entries, empty objects, and all-zero prices are configuration errors. No global upgrade is currently free; small rolled-base individual levels can be explicitly free under the floor formula below. The 10^9 price is written `1000000000` in content to match canonical decimal encoding; its numeric value is unchanged. No formulas, prices, or progression changed in the configuration-validation pass.

Bulk tail optimization requires prices to be nondecreasing **in each currency**, with an absent currency treated as zero. It is enabled for fixed-rating individual-wheel prices and supported monotone global formula prices. For individual wheels: x³+3 and ((x+100)/100)^(x²×(5+q)/(5+p)) are positive nondecreasing for x≥0; flooring, ×100 and the positive fixed rating factor preserve this. Global 5^x, (10/3)^x, 10^x, Strongo 10^x and Congo 2.8^x are nondecreasing; Scaling uses y≥1, with positive nondecreasing y² and y^(y^(y/100)). A future changing rating, discount or curve needs a new proof before opting in. A remaining tail is skipped only when its monotone upper bound is below the existing arithmetic-precision threshold; irregular/discounted lists do not use this optimization. Configuration errors are not treated as insufficient funds or numeric limits.

Source: [upgrades.ts](../src/content/upgrades.ts), [costs.ts](../src/game/costs.ts).

## Support Progression and Build Budgets

- Fresh support capacity = 0.
- Another one? grants one active support position and an inactive green addition wheel: five angular positions, base max capacity 5, one mounted slot and four empty positions.
- Multipliers! raises active support positions to two and grants an inactive blue multiplication wheel: six angular positions, base max capacity 6, one mounted slot and five empty positions.
- Support capacity = U(Another one?) + U(Multipliers!) + U(Additional Wheel Slot).
- Capacity sequence is 0 → 1 → 2 → 3 → 4 → 5 → 6; the main wheel does not count.
- Additional positions do not grant more wheels.
- Used wheel capacity = sum of derived slotCapacity for its nonempty mounted positions.
- Replacement capacity = used - outgoing slot cost + incoming slot cost; require result ≤ maxCapacity.
- Occupied positions ≤ maxSlots independently of the capacity budget.
- Current starting/granted slot formulas yield 1 capacity at q=p=1; main frame = 4 positions / 4 base capacity; supports = 5/6 positions and 5/6 base capacity.
- Building is unlocked iff U(Another one?) > 0. Addition/Build glossary content follows this; multiplication content requires U(Multipliers!) > 0.
- No equip/removal currency price.
- Engineering bounds remain 256 owned slots / 64 owned wheels; Slotcha now provides repeatable slot acquisition within these engineering guards.

Source: [progression.ts](../src/game/progression.ts), [entities.ts](../src/game/entities.ts), [catalog.ts](../src/content/catalog.ts).

## Spin Timing, Geometry, and Settlement

- Automatic mode waits 1000 ms of active monotonic time after a result finishes saving, then requests the next whole spin through the same acceptance path. Enabling while idle or reloading idle starts a fresh 1000 ms wait. Accepted pending spins resume once before that wait; no offline catch-up. Manual stops future acceptance, not a pending spin.
- Duration ms = max(1000, 3000 × 0.95^U(Faster Wheels)). The 1-second floor first applies at Level 22.
- norm(d) = ((d mod 360) + 360) mod 360.
- Sector width = 360/N for N wheel positions; each position has probability 1/N under a uniform continuous angle.
- Uniform pointer angle a = r × 360, r in [0,1).
- Target orientation = norm(-a).
- Travel = 3 × 360 + norm(target - previous orientation).
- Final orientation = norm(previous orientation + travel).
- Paid index = floor(norm(-final orientation)/(360/N)) mod N.
- Initial orientation = norm(-180/N).
- Actual rotations = sum of active wheel travel / 360.
- Test-only center helper: target = norm(-(index + 0.5) × 360/N); normal gameplay uses continuous angles.
- Wheel sizing/result overlays are presentation only: shared result boxes are 260 CSS pixels wide with an 82-pixel minimum height, 24-pixel primary text and 15-pixel critical text, independent of wheel SVG scale. App.css owns responsive fitting; the underlying 300 × 310 SVG viewBox, point/travel calculations, payout operands and saved angles are unchanged.
- SVG point: radians = (degrees - 90)π/180; x = 150 + radius cos(radians), y = 150 + radius sin(radians). Sector labels use (index + 0.5) × 360/N; Build displays orientation 0 and upright text.
- Settlement requires elapsed ≥ saved duration and pending ID = settled + 1 = accepted. Credit exactly once.
- Active elapsed = resumed elapsed + max(0, monotonic now - anchor), clamped to duration for animation.
- Reload resumed elapsed = clamp(wall now - accepted timestamp, 0, saved duration), for only the one saved spin.

Source: [geometry.ts](../src/game/geometry.ts), [engine.ts](../src/game/engine.ts), [controller.ts](../src/runtime/controller.ts).

## Accounting, Integrity, and Display

- Spin: balance += reward; lifetime += reward. Purchase/prestige: balance -= total cost; lifetime unchanged.
- Global upgrade purchase: actual paid[currency] = balance before payment - balance after payment; spending[id][currency] += actual paid[currency], for the committed discounted/bulk quote; explicitly free levels add zero. This is cumulative spending on currently purchased levels, not a recomputation from their current price.
- Explicit released price migration for each named eligible global upgrade: balance[currency] += spending[id][currency]; purchased level[id] = 0; spending[id] = {}. Record cumulative creditedRefunds[currency] += balance after refund - balance before refund, separately from earnings. Lifetimes, spin counters, accepted/history rewards, and owned slot/wheel progression are unchanged. Advance rules revision and save revision once per migration step, so repeating it adds nothing. All records migrate/commit atomically.
- Global intrinsic baseline = 0. Slot intrinsic baseline = 1; wheel intrinsic baseline = 0; they are outside this refund policy. Another one?, Multipliers!, Additional Wheel Slot, Spinning for Slots, and Infinite Energy Glitch cannot reset automatically until owner retention rules are defined.
- Meaningful committed transition: revision += 1. Spin acceptance increments accepted; settlement assigns settled = spin ID.
- Current balance ≤ lifetime earned + separately credited refunds, using the existing Decimal arithmetic. This is a conservative funding check, not proof of cheating; returned amounts never increment lifetime earnings. Every owned slot has exactly one location.
- Individual wheel last purchased cost = 0 at Level 0; new purchases use current wheel price at Lw-1. Migrated wheel-1 payment metadata retains the old floored price at Lw (old level minus one); wheel-2 retains the previous ×100 curve at Lw−1; new wheel-3 records the quality/purity curve at Lw−1. Require retained cost ≤ lifetime rotations. An unaffordable next quote is not a diagnostic.
- Slot progress bar percent = 100 × Ls/(100T).
- Temporary result visibility lasts 4000 ms after settlement. Opacity stays 1 through 70% of that presentation interval, then fades linearly to 0; reduced motion can omit the fade. This never changes reward timing.
- Balance/cost display: HALF_UP to zero decimal places below 10^6, with grouping; at/above 10^6 use three significant figures in the selected UI notation. Rounded threshold crossings also use notation (999999.5 → 1M in Standard). Standard: group g=floor(exponent/3), coefficient=value×10^(−3g); suffixes g=2…11 are M/B/T/Qa/Qt/Sx/Sp/O/N/D, then scientific. Scientific uses e without +. Letters maps g=1→A, 26→Z, 27→AA via repeated decrement/modulo 26. Silly names g−1 using the Pattern short-scale ones/tens/hundreds assimilation and thousand-chunk illi/illion joins, zero chunks nilli/nillion. All modes share the million threshold; only bounded exponent/group indexes use native integers.
- Effect preview display: HALF_UP to three decimal places below 10^6, without grouping. Magnitudes below 10^-6 use three-significant-figure scientific notation. If rounding would turn nonzero into zero or a non-one magnitude into one, use significant digits; if that still suggests exact one, retain the original mantissa. Thus 0.012345 → 0.0123 and 0.9999 stays 0.9999.
- Breakdown operands, expanded details, and legends use HALF_UP six significant digits for original magnitude <10^6 and three for magnitude ≥10^6, without grouping, in the selected notation. If significant rounding a non-one into one, prefix ≈. Final pie/rotation totals use HALF_UP whole numbers when ≥1, retaining sub-one significant precision; rounded-to-one totals use singular labels while exact titles preserve original values/labels. Build/Play wheel values and Play earnings use >99 whole, >9 tenths, otherwise three significant figures; Inventory retains effect precision. No stored amount changes.
- Detailed display defaults: six decimal places / twelve significant digits. Exact display performs no rounding and uses scientific notation outside decimal exponents [-6,5], fixed notation inside. Exact means the existing stored Decimal precision, not unlimited-precision economics.
- Currency singular iff original amount = 1; otherwise plural. Multi-currency cost = metadata-ordered formatted amounts joined by ` & `. Invalid/missing/zero-only prices display Unavailable; only an explicitly free validated price displays Free.
- Multiplier text = × followed by effect-formatted number. Percentage-point text = effect-formatted number followed by %. Duration seconds = milliseconds / 1000, effect-formatted with singular/plural seconds or short s. These calculations affect presentation only and never feed state, comparisons, or saves.
- Explanations traverse the accepted reward tree and preserve ordered supports, source/currency/target boundaries, and expanded binary grouping. Omit +0/×1 identities only, with factor units required for multiplicative identities. Compact slot effects show their base/flat subtotal and one product of consecutive eligible upgrade factors. Use this product only when baseSubtotal × factorProduct equals the original effect at the existing Decimal precision; otherwise collapse the original full effect. This is presentation aggregation, never a reward-tree rewrite. Expanded selection uses stable semantic term/wheel keys. No modifier term exists until a modifier behavior is defined.

Current rules-2 has an explicit rules-1→rules-2 step with no global upgrade refunds: no global prices changed. This update changes individual wheel baseline and price only as approved; schema-6 wheel levels subtract one to retain purchased counts, without invented individual-wheel refunds. Accepted format-5 outcomes stay unchanged; new format-6 snapshots allow Level 0 with the same arithmetic. The owner approved a fresh schema-6 accounting baseline after archiving prototype schemas 1–5. State schema, explicit rules revision, frozen calculation interpretation, content family, and write revision have distinct purposes. See [SAVE_COMPATIBILITY.md](SAVE_COMPATIBILITY.md) and [Upgrade Contract](objects/UPGRADES.md).

Source: [schema.ts](../src/persistence/schema.ts), [arithmetic numbers.ts](../src/game/numbers.ts), [explanation.ts](../src/game/explanation.ts), [presentation numbers.ts](../src/presentation/numbers.ts), [notation algorithms](../src/presentation/notations.ts), [compact slot summaries](../src/presentation/compactCalculation.ts), [currencies.ts](../src/presentation/currencies.ts), [cost presentation](../src/presentation/costs.ts), [calculation presentation](../src/presentation/calculations.ts). Payment/refund sources: [spending.ts](../src/game/spending.ts), [rulesMigration.ts](../src/persistence/rulesMigration.ts), [revision data](../src/content/revisions.ts), [repository.ts](../src/persistence/repository.ts). API/notation/accessibility contract: [FORMATTING.md](FORMATTING.md).

The schema-8/encoding-1 change alters serialization and permanent upgrade identities only: no prices, arithmetic grouping, rewards, probabilities or timing change. Global formula inputs use the six-digit IDs in [Upgrade Contract](objects/UPGRADES.md); formulas remain owned here. Pending expressions are regenerated from frozen inputs with accepted totals verified; completed calculations are no longer saved. [SAVE_SCHEMA.md](SAVE_SCHEMA.md) owns the wire mapping.

## Optional cloud-save timing (owner-confirmed)

- Shared Save/Load cooldown: 60 × 60 × 1000 = 3,600,000 ms. An accepted non-owner operation sets nextAllowedAt = serverNow + 3,600,000. It is permitted when serverNow ≥ nextAllowedAt; owner exemption is checked against authenticated Discord ID on the server and sets the deadline to 0. A replay of the last identical request does not advance it. Invalid snapshots, conflicts and failed statements do not consume it. Response loss after commit does not undo a committed cooldown.
- Cloud Save increments an independent cloud revision by 1 and rotates the current snapshot into backup atomically. Cloud Load restores snapshot fields, rebases only local write revision to previousLocalRevision + 1, and does not add balances/lifetimes or spin earnings. Existing accepted/settled snapshot rules still apply.
- Operational guards (not gameplay): session expiry = 7 days; OAuth state expiry = 600 s; Discord request timeout = 10 s; cloud client timeout = 15 s; canonical snapshot ≤256 KiB UTF-8 with 4 KiB request-envelope allowance. These change no spin timing, arithmetic, price, prestige or progression rule.

Sources: server/cloud/saves.ts, server/cloud/auth.ts, server/cloud/http.ts, src/services/cloudApi.ts, src/runtime/cloudLoad.ts, src/persistence/cloudRestore.ts. Configuration and storage contract: [CLOUD_SETUP.md](CLOUD_SETUP.md).

## Player identities, avatars and name changes

- D1 AUTOINCREMENT assigns positive increasing player IDs. Reserve 1 at migration time; only verified OWNER_DISCORD_ID can claim it. Others allocate from 2; IDs are never reused. Default name = "Player " + full decimal player ID.
- Custom display name = NFKC(input).trim(); length is 1–24 Unicode code points, not UTF-16 units. Unique key = normalized name.toLowerCase(). Player N forms are reserved for the corresponding assigned ID. Control characters and bidi overrides are refused; there is no invented moderation/profanity system.
- Rename interval = 24 × 60 × 60 × 1000 = 86,400,000 ms. First change is available while name_changed_at is null; otherwise require serverNow ≥ name_changed_at + interval. A successful change sets name_changed_at=serverNow. Exact same-name retries, validation/duplicate/reserved-name failures and failed writes leave it unchanged. No owner exemption. This is separate from the one-hour cloud-save cooldown.
- Discord custom avatar = canonical CDN avatars/discordId/avatarHash.png?size=128. Default avatar index = (BigInt(discordId) >> 22) mod 6 for new usernames, or discriminator mod 5 for legacy usernames; use embed/avatars/index.png. Static PNG supports animated hashes without introducing animation preferences. Only verified OAuth input constructs these URLs.

Sources: src/services/playerProfile.ts, server/cloud/players.ts, migrations/0002_player_profiles.sql. Contract: [PLAYERS.md](objects/PLAYERS.md). No economic, reward, price or spin formula changed.

Schema 9 preserves existing progress and assigns quality/purity 1 and Hide Maxed On to old schemas 6/7/8. No refund or reset is approved for individual math changes. At that historical schema-9 release new actions used format 7 and wheel-3 pricing; current actions use format 8 and wheel-4. Accepted formats 5/6 keep old operands, totals and timing. Global prices, spending/refund policy and rules-2 are unchanged. See SAVE_SCHEMA.md and SAVE_COMPATIBILITY.md.

## Slotcha acquisition (owner-approved testing mode)

- Type weights: Pies 5, Rotations 1, Addition 3, Multiplier 2. P(type) = weight / 11. Weighted sector [start,end) = [360×priorWeight/totalWeight, 360×cumulativeWeight/totalWeight). Select from one uniform continuous angle; three full clockwise turns plus landing correction, with geometry checked against the selected sector. Slotcha travel does not earn rotations.
- Available quality and purity maxima are independently 5. For maximum N, entry i=1..N has weight 2^(N−i), so P(i)=2^(N−i)/(2^N−1). At N=5 weights are 16/8/4/2/1; the highest has weight 1. Separate copied tables permit later independent quality/purity upgrades; no such upgrades exist yet. Interpretation guard N≤20.
- Uniform base tables (10 entries, each weight 1): Pies b=1+i; Rotations b=0.1+0.1i; Addition b=0.5+0.5i; Multiplier b=1.6+0.1i; i=0..9. Construct using Decimal, never accumulated native fractions. Each conditional P(base)=1/10. Rolls use independent random samples.
- Slotcha interpretations 2/3: four stages ×(3000 ms spin +1000 ms landing hold) =16000 ms total. For t=max(0,acceptedElapsed), stage=min(3,floor(t/4000)), start=4000×stage, completed=min(4,floor((t+1000)/4000)); holding iff t−start≥3000. Reveal at each landing, hold the landed wheel for one second, then advance; final hold precedes the atomic grant. Retained interpretation 1 uses 0-ms holds/12000-ms total. Faster Wheels/reduced motion do not change accepted durations.
- Current acquisition price: first normal accepted purchase is explicitly { free:true }; subsequent prices use the interpretation-3 curve below. Intended cooldown=60000 ms after the accepted sequence; current frozen cooldown=0. Next allowed time is 0 in testing, otherwise acceptedStart+4×(stageMs+pauseMs)+cooldown (pauseMs=0 for interpretation 1). An active cooldown replaces the wheel with ceil((readyAt−wallNow)/1000) remaining seconds, formatted minutes:seconds.
- Grant exactly one individually owned slot at Level 1/Tier 1, rolled quality/purity/baseValue, unequipped. Settlement changes no balances/lifetimes or Play spin counters; acceptance pays the price below. Both accepted/granted states save atomically; accepted=settled+1 while pending.
- Current owned slot baseValue replaces the old definition-only b source. Existing slots retain b=1/3/2/2 through explicit frozen schema-6..9 defaults; formulas and accepted Play format 5/6/7 are unchanged. Some new positive fractional bases make P_s floor to 0; such computed levels explicitly return {free:true}, never an implicit empty/missing price. Example b=0.1,q=p=1: current levels 1 and 2 cost 0; at level 3 the next costs 1 pie.
- The local-only 100-result batch samples six values per slot (600 samples: four parameter draws, color and color-word choice), grants all 100 or none, and leaves lifetime earnings, Play/Slotcha counters and cooldown unchanged. Requires existing inventory/ID space; no batch action ships in the production engine.

Sources: content/slotcha.ts, game/weightedWheel.ts, game/slotcha.ts, game/slotchaValidation.ts, runtime/controller.ts, ui/Slotcha.tsx. Object/state contract: [SLOTCHA.md](objects/SLOTCHA.md).

### Slotcha appearance and naming (interpretations 2/3)

After the four parameter draws, sample color with weights Red/Orange/Yellow/Green/Blue/Purple/Brown=10 each, Gray=4, White=1, Black=1 (total 76). P(color)=weight/76. Sample one of its five approved words uniformly with index=floor(5r), r∈[0,1). These cosmetic outcomes are frozen at acceptance; they add no fifth animation wheel.

Name = rating adjective + optional base adjective + color word + type word + “Slot”, separated by single spaces. Rating index=ceil(sqrt(q×p))−1 in the owner’s ordered 20-word list, interpreting square thresholds as inclusive upper bounds: 1 Useless, 2..4 Garbage, 5..9 Terrible, …, 362..400 Perfect. Round b to three significant digits for naming only; use normalized mantissa digits without insignificant trailing zeros, take the last two (duplicate a sole digit), and let d=(digit1+digit2) mod 10. d=0/2/4/6/8 gives Silly/Sussy/Slimy/Stinky/Scary; odd d omits the word. Examples: 10 or 0.1 → digits 11 → Sussy; 1.235 → rounded 1.24 → digits 24 → Stinky; 2.5 → digits 25 → omit. No economic rounding occurs. Exact vocabulary and type labels are in objects/SLOTCHA.md and content/slotNames.ts; game/slotNames.ts owns assembly. Existing owned names/colors and interpretation-1 pending grants remain unchanged.

Rating filters compare both selected values using the shared Exactly (=), At Least (≥), or At Most (≤) condition; Any imposes no constraint. Dropdown domain is the sorted unique owned ratings in that item category, independent of other filters. No reward or saved amount uses these comparisons.

## Scraps (owner-approved)

- Slot disposal gain = its current derived capacity C_r/C_a/C_m from the capacity formulas above, independent of level spending.
- Wheel disposal gain = effective wheelCapacity / 2, independent of occupied positions or used capacity. Do not floor fractional scraps; wheel disposal unlocks permanently after four owned wheels.
- Scrap balance and lifetimeScraps each increase by that gain in the same immutable transaction that removes the selected owned item. Pies/rotations, their lifetimes, actual upgrade payments and accepted outcomes are unchanged. Inventory disposal is not a wheel reward or price refund; no critical/production scaling applies. Equipped slots (including on inactive wheels) and active wheels cannot be scrapped. Starter/grant provenance no longer blocks disposal. Scrapping an inactive wheel returns mounted slots unchanged to inventory; only the wheel is consumed.
- Scraps is disposal-earned currency and now pays Slotcha rerolls under interpretation 4 below. It is not a spin resource or Slotcha subtype. Shared validated cost/refund machinery supports all three currencies without changing existing prices. Frozen spin formats 5/6/7 retain pies/rotations only.
- Conservative funding for currency c: currentBalance(c)≤lifetime(c)+creditedRefunds(c). Add lifetimeScraps to the same bound; this is local consistency validation, not proof of provenance or cheating.
- Private local dev editor: balance(c)=requested canonical nonnegative amount; lifetime(c)=max(oldLifetime(c), max(0,requested−creditedRefunds(c))). Other currencies, payments, refunds and accepted counters are unchanged. No production action exposes this test-fixture operation. It requires no pending spins, archives/replaces both checkpoints under the existing lock/revision/cancellation path, and changes no cloud data. Scientific inputs such as 1e1000 stay Decimal amounts.

Sources: game/scrapping.ts, game/currencies.ts, game/engine.ts, presentation/currencies.ts, persistence/codec.ts and schema.ts. Currency contracts: objects/CURRENCIES.md. The balance editor implementation and tests remain Git-ignored under .local-dev/.

## Opening guide, purchase access and loaded time (schema 14)

Guide step is an integer 0..12 and advances in order through: completed spin; current pies ≥5; Tasty Pies level >0; current pies ≥25; any slot level >1; current pies ≥100; Multipliers! level >0; its granted second support equipped; current pies ≥10000; Spinning for Slots level >0; Combo Gamer! level >0; every slot in each currently equipped wheel is non-null AND Infinite Energy Glitch level >0. Step12 is terminal. Unused wheel mounts/inactive wheels and Automatic mode do not affect completion. Each satisfied step is sticky; no quest reward is invented. Guide thresholds use current pies, while Combo Gamer visibility retains its existing lifetimePies>20000 rule. Formatted amounts never determine milestones. Visibility = guideStep≥optional minimum, plus existing prerequisite/unlock rules. Exact copy/unlocks: PROGRESSION_GUIDE.md.

For purchased normal Slotcha count k: price(k=0)=explicit Free; for k≥1 set n=k−1 and price=1000+100×n(n+1)/2 rotations, calculated with Decimal. Sequence Free/1000/1100/1300/1600/2000. Accept once, deduct once, increment accepted purchase counter, freeze paidRotations in interpretation 3; settlement does not charge again. New paid receipt at ID i equals price(i−1). Private +100 does not advance counters or pay this curve. Accepted v3 pricing must remain frozen if a future version changes prices. Each roll still takes four ×(3000+1000)=16000 ms; testing cooldown remains 0.

Playtime fields are native bounded safe-integer milliseconds, not economic Amounts. activeMs += floor(max(0,controlling monotonic time−last committed anchor)); carry fractional milliseconds between ordinary commits. totalMs=max(previousTotal, activeMs, floor(wallNow−startedAt),0). Offline time increases total only; wall rollback never reduces either counter. The controlling loaded tab counts background time; standby tabs add no active credit. Save time with actions and normally every 15000 ms of loaded time; release/pagehide/HMR attempts a final drained checkpoint before unlocking. Abrupt termination or suspended browser timers can lose unsaved active time; no offline active reconstruction. Total is also projected from first-start on display and the next commit. These clocks never award currencies or change spin timing.

Duration display: floor(ms/1000), split into days/hours/minutes/seconds using 86400/3600/60, omitting zero larger units. Stats displays all lifetime currency totals, completed spins, normal rolls, owned counts and support count; right bar retains only current active currencies plus Quests. Scraps appears when its unlock is owned or its balance is positive.

Sources: content/guide.ts, game/guide.ts, game/actionRules.ts, game/playtime.ts, game/slotchaPricing.ts, runtime/controller.ts, presentation/playtime.ts. Owner explicitly approved resetting pre-13 development progress rather than refunding the 25→100 pie grant-price change or transforming old owned multiplier bases. The reset creates the current zero-spending baseline; future released price revisions still follow the actual-paid global refund policy.

## Wheel capacity growth and color combos (current format 10)

At wheel Level L, capacity bonus B(L)=floor((L+1)^2/4). Effective maximum capacity = definition base maxCapacity + B(L). Thus bonuses for L=0..6 are 0,1,2,4,6,9,12 and per-level increases are 1,1,2,2,3,3,… . Position count never changes through levels. Capacity growth applies to retained purchased levels during the preserving schema-14 transition.

After Combo Gamer!: matching the wheel's preceding nonempty slot color increments combo count; a first/different color yields 0. Empty/unequipped wheels reset; active reordering preserves history. Let c be the actual count, S=Strongo Combo level, C=Combo Congo level (0..90), E=Scaling Combo level. Effective count e=min(c,10+C). Factor at e=0 is 1; otherwise F=1.1 + (0.1+0.1S) × (e−1)^(1+0.01E). The first 1.1 is flat and remains outside growth. Thus default Combo 1/2/3 gives 1.1/1.2/1.3, and capped Combo 10 gives 2. Strongo grows matches after the first; Scaling raises that additional-count term to its exponent. Retained format 8 keeps its frozen F=(1.1+0.1S) × e^(1+0.01E), including old payouts. Actual counts continue past the bonus cap. Combined combo factor is the product of all active wheel factors. Apply after criticals to resource totals, never physical travel rotations.

Independent Level-0 examples with current base-1.5 multiplier and no criticals: (3+2.4)×1.515=8.181. At Combo 1 on all three active wheels: 8.181×1.1³=10.888911. At Combo 2: 8.181×1.2³=14.136768. Reversed support order at Combo 1: (3×1.515+2.4)×1.1³=9.243795. Three current critical hits multiply by 2³=8. Retained format-7 criticals still use base 3 and preserve the captured 262.44-pie pending payout; no completed history is recalculated.

New global levels start at 0. Scaling Combo price uses next purchased level y=x+1, with coefficient 10^9: its first price is 10^9 pies. Strongo and Scaling have no gameplay cap; bounded counters/Decimal exponent exhaustion can still produce an explicit unavailable quote. All new prices participate in existing atomic actual-paid spending/refund contracts. Only Combo Gamer! requires owner retention rules before a future reset of its unlock.

Presentation: result mode defaults Brief (4-second expiry/fade); Permanent suppresses expiry/fade in the current session; Never hides result boxes. The saved mode cycles Permanent→Brief→Never→Permanent. Resource popups use currency metadata; positive combos show the actual count. Completed result trees remain session-only. Unfilled unlocked support positions render circles and earn no travel/criticals/combos. Upgrade Currently text is a pure formatted contribution from purchased levels. No display string changes arithmetic.

Sources: content/comboRules.ts, content/upgrades.ts, game/combos.ts (current 9), game/combosV1.ts (retained 8), itemMath.ts, wheelPrices.ts, entities.ts, snapshots.ts, engine.ts; presentation/upgradeEffects.ts; game/spinResults.ts. Schema-14 transition preserves levels, balances/payments and accepted outcomes, expands support frames with nulls, and initializes combo histories at zero without refunds or resets.


### Current visual precision and item-protection boundaries

Build/Play visible wheel magnitudes, Play earnings and result/critical popup values use absolute magnitude: >99 rounds HALF_UP to whole quantities; >9 rounds to tenths; ≤9 uses three significant figures. Large amounts retain the shared notation/three-significant-figure boundary rather than expanding huge native numbers. Exact titles remain unrounded. Inventory values, right-bar balance formatting and final totals in the left breakdown keep their existing context-specific contracts. Source: presentation/numbers.ts wheelLabelOptions, ui/WheelView.tsx, ui/BuildEditor.tsx and App.tsx. No display rounding changes stored values or rewards.

Historical starter/grant protection (superseded by schema-17 scarcity rules below) changed eligibility only, not disposal prices. All fresh starter slots (including the spare), starter wheels, and the two global-upgrade slots/wheels are protected. New Slotcha slots are not protected. Schema-14 transition protects matching legacy default grant candidates conservatively without regranting deleted items. Source: game/scrapping.ts, persistence/itemProtection.ts.

### Multiplier growth correction (format 10)

Owner-confirmed coefficient: multiplication q×b/100; addition q×b/5. For b=2.2, q=2, x=38, multiplier growth floors 57.691157… to 57, yielding 2.2+0.044×57=4.708 intrinsic, or 6.5912 on a Level-1 Support wheel. Existing owned values, prices, balances and levels are preserved; accepted formats 7..9 keep their original payouts. Sources: game/itemMath.ts (current and retained intrinsic handlers), game/calculationV2.ts (retained), game/calculationV3.ts (current), game/snapshots.ts, persistence/pendingCodec.ts.


## Half-purity price-scaling follow-up

For new individual slot/wheel level quotes, F(q,p)=10^max(0,q+floor(p/2)−2), multiplied after the existing floor and wheel ×100. The owner explicitly retained −2 and clamped the exponent to zero. Thus prices never gain a sub-one scaling factor; q=p=1 still costs 1 pie for the first base-1 slot level and 300 rotations for the first base-1 wheel level. For q=2, p=1/2/3/4 yields factors 1/10/10/100. Intrinsic production (including the separate format-10 multiplier correction), capacity, global prices, slot prestige and accepted rewards do not change.

Already purchased levels/balances remain. Last individual-wheel payments use their saved version: wheel-4 retains the old full-purity exponent, while wheel-5 identifies new half-purity payments. No historical payment is recomputed using the new curve and no individual refund/reset is invented. Fixed positive rating factors preserve the existing monotone-price proof. Sources: game/itemMath.ts itemPriceFactor/wheelPriceAtV1, game/wheelPrices.ts.

## Slotcha Claim / rerolls and introductory gift (interpretation 4)

New normal acquisition keeps the existing Free/1000/1100/1300/... rotation curve. Let a be the number of rerolls already accepted for the current unclaimed purchase, starting at 0. Next reroll price = 2^a Scraps: 1,2,4,8,16,... . Deduct at acceptance once, freeze attempt=a+1 and paidScraps=2^a, and keep the original paidRotations receipt. Each attempt independently uses the same four parameter and two appearance samples/weights, four × (3000+1000) =16000 ms, and allocates no owned ID before Claim. The discarded result is not scrapped and gives no refund/earnings. Normal purchase count is unchanged by rerolls.

Claim sets settled=accepted, allocates exactly one slot, and sets readyAt=claimWallTime+acceptedCooldown when cooldown>0, otherwise 0. Intended cooldown is 60000 ms, still disabled for testing. Existing accepted interpretations 1..3 keep their automatic grant and accepted-start-based cooldown. New purchases reset a=0. The provisional no-wait policy is unchanged.

On first Slotcha unlock, grant four total Level/Tier/Quality/Purity-1 slots with bases Pie 2.5 / Rotation 1.5 / Addition 3 / Multiplier 1.8. Colors independently sample the existing 76-weight palette and color words uniformly, producing eight random samples for the four gifts. These gifts cost no additional currency and do not advance normal purchases, reward lifetimes or Play counters. Source: content/slotcha.ts, game/slotchaGift.ts, slotchaChoice.ts, slotchaPricing.ts.

## Lifetime leaderboards

Automatic loaded-time report/refresh interval = 15 × 60 × 1000 = 900000 ms. Initial signed-in activation reports once; manual Refresh also reports. No repeated offline work is simulated. Minimum authenticated submission interval and UI manual refresh wait = 60000 ms; successful server update requires no prior row or prior updated_at ≤ serverNow−60000, then sets updated_at=serverNow. Cloud Save/Load's 3600000-ms cooldown is independent and unchanged. Public per-isolate ranking cache expires at generatedAt+60000.

For each currency, rank up to 100 submitted Discord-linked players by (amount>0 descending, normalized exponent descending, canonical positive mantissa BINARY-text descending, playerId ascending). Zero sorts after all positive fractions. Equal exact totals use increasing playerId, yielding ordinal positions 1..N. Do not use formatted text, approximate floats, sums of other currencies, or a personal-best maximum. Latest submitted totals replace preceding totals, including legitimate decreases after reset/restore. Source: services/leaderboardTypes.ts and server/cloud/leaderboards.ts. LEADERBOARDS.md owns the object/API/lifecycle contract.

## Explicit pi-confirmed progress reset

Pi is stored as exactly 1,000,000 digit characters with leading 3 at index 1. Challenge length=10; uniform valid start=1..(1,000,000−10+1)=999,991; end=start+9; answer=digits.slice(start−1,start+9). Unsigned 32-bit rejection limit=floor(2^32/999991)×999991; redraw at/above that limit, otherwise index=(sample mod 999991)+1. Challenge expiry=10×60×1000=600000 ms until consumed. The confirmed account reset increments cloud_revision and progress_epoch by 1, clears save/load cooldown to 0, erases both cloud payloads and removes its leaderboard stats. Local revision advances by 1 while freshState resets gameplay/guide/time/preferences. No economic prices/rewards or identity/name cooldown changes. See objects/PROGRESS_RESET.md for the exact scope, recovery and source contracts.


## Collection scarcity and currency-targeted wheel growth (schema 17 / Play 11)

Let R be the count of all owned Resource slots, including mounted slots and both resource currencies. Slot scrap requires Slotcha, an inventory location, and R>1 for a Resource target. For target category K, warn when ownedCount(K)≤4 (Resource R=1 is blocked instead); Support/Modifier can reach zero. A low-count confirmation binds the target ID and current category count, then the engine rechecks before consuming anything. Historical scrapProtected/z is preserved provenance and no longer an eligibility rule.

Wheel scrap eligibility = saved wheelScrapUnlocked OR ownedWheels≥4. On reaching four, save the unlock permanently; disposing the fourth does not relock. Target must be inactive. Warn if ownedWheels−1 < 1+supportCapacity(upgrades); this counts all unlocked positions including the main. Prices/rewards remain slot capacity or effective wheel capacity/2, with exact fractional Scraps.

Play 11: a Resource wheel at level L gives pies 2^L and non-pies 1.5^L. Support remains 1.4^L for all eligible effects. Undefined Modifier scaling remains neutral, with no invented gameplay. Individual/global flat and multiplier terms retain their order, followed by supports, criticals/combos, physical rotations and flat combo rotations as already documented. Physical travel never receives production scaling. Accepted formats 7..10 keep 2^L for Resource wheels. Examples at L=2: base-2 rotation resource =4.5, plus 1125°/360 physical rotations =7.625 without criticals; the retained format-10 total is 11.125. A base-3 pie with Tasty 2, Scrumptious 1, Economic 1 gives (3+2)×2×1.2×4=48.

Sources: game/scrapping.ts, calculationV4.ts, trace.ts, engine.ts; UI SlotList/WheelList/itemFilters and WheelProduction. Capacity sort uses slotCapacity or wheelCapacity; Recent uses owned-array acquisition order (newest first initially), never lexical IDs or current loadout. These presentation sorts do not alter state order or reward order.


## Desktop presentation scale

Above the phone-layout breakpoint (CSS width W>720px), GUI scale S=(saved guiScale/100)×max(0.8,W/1600px). The default85% preference yieldsS=0.68 atW≤1280px,1.02 at1920px and1.36 at2560px. This is continuous at1280px and independent of window height/orientation; the minimum maintains desktop readability. AtW≤720px, the existing phone layout remains native (S=1). Each desktop sidebar remains18% of viewport width. The saved50..125% slider and separate Confirm contract are unchanged; no saved values are rewritten. The1600px reference makes desktop controls20% larger than the former1920px proportional rule. Logical height=100dvh/S; Play artwork still fits available height. Desktop text and list geometry no longer change at legacy1250/1400px rules.

List rows have112px minimum height,6px padding and4px borders. Preview side=floor(min(row inner height,0.34×row inner width)), measured in unzoomed CSS pixels, so normal/wrapped-name previews fill their row while unusually tall/narrow rows reserve readable text space. List preview vertical center is row midpoint (top50%, translateY−50%), including when the width guard makes a preview shorter than its row. Reset grid-area to auto for these absolute previews so legacy grid-row spans cannot change their centering reference at narrower widths. Previews are out of normal flow to avoid increasing the measured height; a shared ResizeObserver updates only changed sizes, with mutation/resize cleanup on unmount. Grid retains64px square previews and clears List sizing. T/Q/P stays11px; inner artwork keeps×1.15. Desktop list values occupy the upper-right grid cell; phone values retain their readable stacked layout. Browser zoom remains separate; no economic, save, SVG landing or timing change. Sources: App.css, ui/fitListPreviews.ts, useItemReveal.ts, GuiScaleSettings.tsx.

## Current non-pie spin compression (owner-confirmed, Play12)

For each non-pie additive contribution i, compute E_i=(B_i+F_i)×T_i×(1+log10(M_i)). B_i is the intrinsic base/level/quality value, F_i any applicable type flat (currently0 for non-pies), and T_i=1+0.5×L for a Resource-wheel contribution, otherwise1. Only T_i stays outside compression. M_i is one combined product: applicable resource upgrade factors, Support-wheel scaling, every later targeting multiplication-slot magnitude (including that slot’s Support-wheel scaling), and all active occupied-wheel critical/combo factors. Take log10 of the product once. M=1/10/100/1000 yields1/2/3/4. No native-number conversion; 10^1000 yields1001. Current factors are≥1; sub-one/nonfinite products explicitly fail until a future weakening effect has approved rules. Do not silently clamp negative logarithmic results.

Process additions in order, retaining a distinct source. Later multiplication supports attach to all preceding contributions of that currency and never to a later addition. Addition-slot intrinsic magnitude stays a flat source; its Support-wheel factor belongs inside M. Sum the resulting source credits in order. Pies retain their existing ordered arithmetic. Travel rotations and capped flat Combo Rotations are appended unchanged and never compressed. Scraps is not spin income. This policy covers non-pie spin resources; adding a new currency still requires its catalog/serializer/accounting support.

Independent examples: base2, Resource-wheel Level2 gives T=2; a later ×25 support and two ×2 criticals give M=100, so credit=2×2×3=12. With six physical rotations the total is18. Base10 at T=2, then +5 then ×100 gives(10×2+5)×3=75; reversing supports gives10×2×3+5=65, because the later flat source does not inherit ×100. Without this nerf those orders would pay2500/2005. GUI scale and display rounding never affect these values.

Slot previews use the same intrinsic/true/local-other terms; actual spin traces attach subsequent supports/global factors before compression. Log AST nodes explicitly record argument and base10, units and stable source IDs. Source: game/calculationV5.ts, resourceRewards.ts, logarithmicMultiplier.ts, terms.ts; retained calculations V1..V4 and formats5..11 stay frozen.


## Slot-type mark presentation

Mark(effect)=R for resource currency rotations, + for add, × for multiply, otherwise none (including empty/Pie/reserved Modifier). Icon mark anchor=(50,48) in the existing100×100 SVG, font24 SVG units. Wheel mark anchor=point(360×(i+0.5)/N,58), font24 SVG units on Play and15 in Build, outside the existing36-radius hub and separate from the100-radius numeric label. Play retains the sector's text rotation; Build is upright. No hit geometry, angular travel, landing odds, numeric effect, price or reward changes. Sources: presentation/slotMarks.ts and ui/ItemIcon.tsx/ItemThumbnail.tsx/WheelView.tsx.

Economic Boom confirmation: its purchased levels stack additively as1+0.2×level (0..5 gives1/1.2/1.4/1.6/1.8/2). This existing factor remains separate from other upgrades and remains inside the combined other-factor product for non-pie compression, as previously approved. No balance or saved interpretation changed.
