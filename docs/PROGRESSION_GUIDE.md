# Opening Progression Guide

Implemented owner copy and unlock sequence, November 7, 2026. This document is the owner's editable design reference. Future edits are not automatically approved implementation; apply them when the owner asks. Runtime copy lives in src/content/guide.ts; pure milestone/visibility helpers live in src/game/guide.ts. FORMULAS.md owns numeric rules.

## First-play popup

Centered popup, close X at top-right, shown once per fresh save. Dismissal is saved. Text:

> Welcome to Spinner Incremental !! The one-time stop for building and spinning wheels, how exhilarating ! Your goal is to make as many pies as possible. If you ever get stuck, refer to the small guide on the right side of your screen. For now, let's get spinning though :)

Only Play is initially visible. The Quests area follows current currency balances on the right. Milestones advance in order and never regress after spending, removing equipment or future global refunds. Thresholds mean current concurrent pies, not lifetime earnings. Completing multiple already-satisfied conditions can advance multiple steps in one action.

| Step / until | Guide text | Newly available |
| --- | --- | --- |
| 0: first completed spin | Click anywhere on the main play screen to spin the wheel and earn pies ! | — |
| 1: hold 5 pies | Congrats on earning your first pie ! Let's get 5 pies now >:) | At completion: Upgrades, only Tasty Pies |
| 2: purchase Tasty Pies | Woah, 5 whole pies O_O. Let's spend it now. Navigate to the upgrades tab and upgrade "Tasty Pies." | At completion: other Slots global upgrades |
| 3: hold 25 pies | Great! More pies, more awesomeness!! Let's try to get to 25 pies now. | At completion: Inventory, Glossary, Stats |
| 4: upgrade any slot | You unlocked the inventory! Here, you can upgrade slots. Each slot has a color, tier, quality, and purity. They scale off of many factors, so feel free to view the Glossary tab to learn more. For now though, let's upgrade any slot. | — |
| 5: hold 100 pies | Now that's some awesome sauce. Let's try reaching 100 pies now. | At completion: Wheels sub-tabs in Upgrades/Inventory; only Another one? in Wheels upgrades |
| 6: purchase Another one? | That's a buttload of pies!! How about we get another wheel :) Navigate to the Upgrades tab then to the Wheels subtab. Let's buy a second wheel! | At completion: Build and other Wheels global upgrades (existing prerequisites still apply) |
| 7: equip a support wheel | Okay, hold your horses! We have a new wheel, but we have to equip it, you know?? Go to the Build tab, select your wheel on the wheel subtab, and equip it! | At completion: Settings, including account/cloud controls |
| 8: hold 10000 pies | You got the basics! Good job. You have one main wheel, but other support wheels can modify your main wheel. The order matters! Eventually, you'll be able to customize slots and wheels much more! But we're not there yet. Let's try to unlock Slotcha, which allows you to make slots! | — |
| 9: purchase Spinning for Slots | 10000 pies!! That's like... four entire zeroes !! Anyway, let's buy Slotcha now. | Slotcha and slot scrapping follow the purchased unlock |
| 10: indefinite | Let's go gambling!! | No further guide step yet |

Stats unlocks with Inventory/Glossary by owner confirmation. "Equip the second wheel" means any equipped support after owning the first unlock; names/IDs do not determine quest meaning. Slot level >1 satisfies the individual-upgrade step. No quest gives currency or items itself.

## Upgrade visibility

UpgradeDefinition.visibility is optional readonly {minGuideStep}. Without it, an upgrade has no additional guide visibility condition. Values must be integer 0..10; unsupported configuration fails catalog validation. UI and purchase dispatch use the same predicate, with prerequisites checked separately. Current minima: Tasty Pies 2; remaining Slots upgrades 3; Another one? 6; remaining Wheels upgrades 7. Hidden categories cannot be navigated through Open Inventory. Build/Slotcha remain tied to their owned global unlocks.

## Related current decisions

- Another one? costs 100 pies. Fresh multiplier unlock grants a base-1.5 slot; Slotcha multiplier base table stays 1.6..2.5.
- Slot scrapping appears bottom-left only after Spinning for Slots. Wheel scrapping remains unavailable until a future wheel-earning upgrade is defined; no placeholder upgrade ID or hidden bypass is added.
- Upgrades, including active slot/wheel levels, can be bought during Play spins. Active placement/loadout changes wait; inactive-wheel contents and unequipped-slot scrapping remain editable. Accepted outcomes/duration/criticals remain frozen.
- First normal Slotcha roll Free; then 1000, 1100, 1300, 1600… rotations. n=0 for the first paid roll. Private batch simulation does not advance the purchase counter. No cooldown while the existing testing policy remains enabled.
- Owner approved a development progress reset for this update. Prior local checkpoints are archived before a fresh schema-13 baseline; no old spending refund/reconstruction. Account metadata is separate. See SAVE_COMPATIBILITY.md.
