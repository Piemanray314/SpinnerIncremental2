# First Playable Prototype Brief

Read GAME_DESIGN.md and ARCHITECTURE.md first.

## Objective and working style

Deliver a real local prototype for the owner to judge spinning, payouts, wheel editing, upgrades, support ordering, and explanations. Establish a maintainable base for small future changes. This is not the full game or several hours of balanced progression.

Work carefully through implementation, testing, and fixes. Several hours of work are acceptable. Do not stop at a plan, mockup, scaffold, or untested files. Extra time does not authorize invented systems.

## Owner decisions needed

The owner retains gameplay, balance, and visual control. Ask one concise grouped question before implementing unspecified gameplay, with concrete minimal recommendations for:

1. Starting spin duration and angular travel/speed. The minimum one second and travel-based rotations are settled.
2. First upgrade rules/prices, individual slot acquisition, and initial rotation-spending option.
3. First support wheels: slot contents, effect targeting/order, and unlock/acquisition.
4. Initial frame capacities/constraints and spare inventory for experimentation.

Label recommendations unapproved. Do not silently import Roblox formulas. Continue independent work while waiting: engine/state/numeric/persistence foundation, specified main wheel, layout, trace UI, editor mechanics, and tests.

If the owner authorizes provisional tuning, keep it clearly marked in content configuration and record the authorization. Otherwise, exercise undefined mechanics only through isolated test fixtures. No response is not approval. Deliver the functioning approved core and identify owner-dependent gaps honestly; do not claim complete scope if a required gameplay choice remains unresolved.

## In scope

- Replace the Vite demo with a neutral, responsive three-region game layout.
- Main wheel: four equal slots, alternating 1/3/1/3 pies.
- Synchronized accepted spins, at least one second, no overlap.
- Correct landing animation and travel-based rotations.
- Current pies/rotations and separately tracked lifetime earnings.
- Individually owned slots, inventory, frames, and free reversible building within approved constraints.
- Individual slot and wheel upgrades using approved or explicitly authorized provisional tuning.
- Support-wheel rendering and order editing. Prefer two different approved support operations so reordering can visibly matter.
- Brief per-wheel center result text, visible top pointer, overall color-coded reward.
- Spin breakdown beneath left navigation, explicit parentheses, selectable collapsed terms, one shared expanded-detail area.
- Small glossary for implemented effects with simple schematic examples.
- Local autosave/status, validated reload/recovery, single-active-tab handling.
- Useful presentation settings such as reduced motion; no invented gameplay toggles.
- Conservative integrity diagnostics; no actual cloud account flagging.

Automatic spinning is intended to unlock after roughly a few hours, but its cost/efficiency/unlock is undefined. Do not silently enable it on fresh saves. A scheduler can be exercised through isolated fixtures; ordinary progression can wait for design approval.

## Fixtures and deferred mechanics

Use isolated fixtures for additive/multiplier support effects, order, inventory constraints, trait/wheel modifiers, expression collapsing, and save recovery if approved normal progression cannot reach them yet.

Fixtures must never overwrite normal saves, send cloud reports, or leak gameplay-changing debug controls into ordinary product UI. Tests alone may suffice; any optional development-only lab needs separate storage.

Angle-based support effects are future context, not required. Ask about geometry, duplicate awards, and targeting before implementing them. Color metadata is acceptable without inventing factorial bonuses. Demonstrate a trait-selection modifier path in tests instead of building a speculative upgrade catalog.

Defer doors/sectors, prestige/cap ladders, dimensions/offline rewards, challenges, XP/levels, active bonuses, tier/quality rolls, elaborate crit/reroll systems, Discord, cloud saves, leaderboards, D1, ads/payments, encryption/obfuscation, and final art.

Accommodate future features through clear modules, not empty frameworks or speculative implementations. Undefined features should not look like approved playable systems.

## Acceptance criteria

### Gameplay

Fresh saves start correctly. Displayed landed slot matches reward. Spam clicks cannot overlap rewards. Travel math and rotation earnings agree. Purchases affect spendable balances without reducing lifetime earned totals. Slot IDs/upgrades survive moves. Invalid/unaffordable transactions have no partial effects. Approved support order changes match the displayed expression.

### Explanations

Actual rewards and trace totals agree, including global grouping. Selecting a collapsed term replaces the single shared detail view. Historical results do not change after an upgrade. Text and color identify contributors.

### Persistence and lifecycle

An accepted spin cannot reroll or pay twice on refresh. Completed progress survives reload. Test delayed callbacks, background/resume, Strict Mode, multiple tabs, malformed/newer saves, and unavailable storage. No silent overwrite, duplicate grants, or permanent accusations from normal failures.

### Verification

Use meaningful tests for timing/idempotency, angle/slot agreement, rotations, ordered effects, expression grouping, purchases/lifetime accounting, slot moves, save validation/recovery, and numerical serialization. Exercise boundaries and adverse cases.

Pass npm ci, the test command, npm run lint, and npm run build. Check the real app in a browser at desktop and narrow sizes if tooling permits. State limitations instead of inventing passes.

### Handoff

Update README with run/build/test commands and document owner-approved answers/architecture choices. Create a concise PROTOTYPE_STATUS.md with completed scope, tuning/approval status, verification, known issues, deferred scope, and next owner decisions.

Preserve unrelated changes. Review the final diff for accidental files/secrets. No commit, push, forced audit changes, account modifications, or deployment without instruction. Finish with the playable result, checks run, and any remaining design decisions.

## Implementation authorization

The owner authorized the grouped opening recommendations provisionally on November 5, 2026. The working implementation, exact provisional rules, verification, limitations, and remaining design work are recorded in [PROTOTYPE_STATUS.md](PROTOTYPE_STATUS.md). The baseline brief above is preserved; this authorization does not expand scope into deferred systems.

## Current follow-up scope

The owner subsequently authorized the interface touch-ups, typed Resource/Support/Modifier entities, separate position/capacity budgets, formula-priced individual levels, six global upgrades, bulk purchases, and the basic critical rules recorded in GAME_DESIGN.md Section 15. Initial spin time is now 3 seconds, with 5% Faster Wheels scaling and the one-second floor at Level 22. These explicit decisions supersede the initial unresolved/deferred items only for that bounded scope. The owner also authorized a one-time reset of older development saves; releases will require backward-compatible migrations.

## Current progression follow-up

The owner authorized support unlocks, up to six support positions, progressively revealed glossary/build content, slot-only prestige at 100-level boundaries, and simplified persistent breakdown groups. Wheels remain uncapped. This bounded slot prestige does not authorize any account-wide reset/prestige system. Schema-3 development saves may reset once to schema 4 with archived originals. FORMULAS.md is the current numeric master; docs/objects/SLOTS.md and WHEELS.md document object parameters.

The later bounded serialization/explanation refactor uses schema 5 / calculation format 4 with unchanged development-4 economics. Valid schema-4 saves transition without a reset, preserving accepted outcomes and original disk records until a successful meaningful write. Explicit typed codecs and semantic reward-tree traversal replace field-name encoding and reconstructed display formulas. Runtime disposal is idempotent and HMR-aware. Current transition details and verification limits are in ARCHITECTURE.md and PROTOTYPE_STATUS.md.
