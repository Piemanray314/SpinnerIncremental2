# Opening Progression Guide

Implemented owner copy and unlock sequence, November 8, 2026. This document is the owner's editable design reference. Future edits are not automatically approved implementation; apply them when the owner asks. Runtime copy lives in src/content/guide.ts; pure milestone/visibility helpers live in src/game/guide.ts. FORMULAS.md owns numeric rules.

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
| 5: hold 100 pies | Now that's some awesome sauce. Let's try reaching 100 pies now. | At completion: Wheels sub-tabs in Upgrades/Inventory; Another one? then Multipliers! in Wheels upgrades |
| 6: purchase Multipliers! (second support) | That's a buttload of pies!! How about we get another wheel :) Navigate to the Upgrades tab then to the Wheels subtab. Let's buy the second support wheel with "Multipliers!"! | At completion: Other Wheels global upgrades; Build already opens after Another one? |
| 7: equip the granted second support | Okay, hold your horses! We have a second support wheel, but we have to equip it, you know?? Go to the Build tab, select your second support wheel on the Wheels subtab, and equip it! | At completion: Settings, including account/cloud controls |
| 8: hold 10000 pies | You got the basics! Good job. You have one main wheel, but other support wheels can modify your main wheel. The order matters! Eventually, you'll be able to customize slots and wheels much more! But we're not there yet. Let's try to unlock Slotcha, which allows you to make slots! | — |
| 9: purchase Spinning for Slots | 10000 pies!! That's like... four entire zeroes !! Anyway, let's buy Slotcha now. | Slotcha and slot scrapping follow the purchased unlock |
| 10: purchase Combo Gamer! | **Combo Game?** — Congrats on getting some new slots! I gave you a small gift of 4 slots as well. Hope you enjoy it! Now, let's unlock combos. | Existing combo unlock rules/prices remain unchanged |
| 11: fill equipped wheels and purchase Infinite Energy Glitch | **Decked and Loaded** — Woah. Surely we're end game now, right? Let's finish up these wheels though and make sure there are no empty slots! Get automation while you're at it too. I'm sure your fingies are tired by now. | No new gameplay unlock or reward |
| 12: indefinite | **End game!!** — Yeah, you're on your own now. | Default final quest |

Stats unlocks with Inventory/Glossary by owner confirmation. "Second wheel" in these quests means the second support, granted by Multipliers!. Its granted owned identity is the equip target; Build still unlocks with Another one?. Slot level >1 satisfies the individual-upgrade step. No quest gives currency or items itself.

## Upgrade visibility

UpgradeDefinition.visibility is optional readonly {minGuideStep?,lifetimePiesAbove?}. Without it, an upgrade has no additional guide visibility condition. Guide minima must be integer 0..12; lifetime thresholds must be canonical nonnegative amounts and require strictly greater lifetime earnings; unsupported configuration fails catalog validation. UI and purchase dispatch use the same predicate, with prerequisites checked separately. Current minima: Tasty Pies 2; remaining Slots upgrades 3; Another one? 6; Multipliers! 6; remaining original Wheels upgrades 7. Hidden categories cannot be navigated through Open Inventory. Build/Slotcha remain tied to their owned global unlocks.

## Related current decisions

- Another one? costs 100 pies. Fresh multiplier unlock grants a base-1.5 slot; Slotcha multiplier base table stays 1.6..2.5.
- Slot scrapping appears bottom-left only after Spinning for Slots. Wheel scrapping remains unavailable until a future wheel-earning upgrade is defined; no placeholder upgrade ID or hidden bypass is added.
- Upgrades, including active slot/wheel levels, can be bought during Play spins. Active placement/loadout changes wait; inactive-wheel contents and unequipped-slot scrapping remain editable. Accepted outcomes/duration/criticals remain frozen.
- First normal Slotcha roll Free; then 1000, 1100, 1300, 1600… rotations. n=0 for the first paid roll. Private batch simulation does not advance the purchase counter. No cooldown while the existing testing policy remains enabled.
- Owner approved a development progress reset for this update. Prior local checkpoints are archived before a fresh schema-13 baseline; no old spending refund/reconstruction. Account metadata is separate. See SAVE_COMPATIBILITY.md.

## Quest and unlock markers

Green dots identify only routes/actions essential to the current quest. Optional newly unlocked navigation, categories and upgrades use red dots. Green respects Hide Quest Highlights; red respects Show New Item Notifications. These independent settings hide without discarding acknowledgement. An ancestor may have both colors for different sources. Existing owned-item notices merge without duplicate red dots. Clear Notifications in Inventory/Build acknowledges that context's unlocked navigation and owned-item sources, while required green hints remain.

Current routes: Play for earning steps; Upgrades → Slots → Tasty Pies; Inventory → Slots → individual slot upgrades; Upgrades → Wheels → Another one? then Multipliers!; Build → Wheels → granted second support; Upgrades → Slots → Spinning for Slots. Combo Game? points to Play until Combo Gamer! is visible (strictly above20,000 lifetime pies), then Upgrades → Wheels → Combo Gamer!. Decked and Loaded highlights Build → Slots while any equipped wheel has an empty slot, and Upgrades → Wheels → Infinite Energy Glitch while unpurchased. End game!! has no essential green target. Glossary is optional and never quest-green.

Decked and Loaded checks every position inside currently equipped main/support wheels, plus ownership of Infinite Energy Glitch. It does not require Automatic mode to be On, fill inactive inventory wheels, or occupy unused support-wheel mounts. Completion is sticky; later removal does not undo a completed quest. No currency/items are granted by the quest; the existing Slotcha upgrade supplies its four-slot gift.

Unseen optional child notices keep a red ancestor indicator until acknowledged. Opening a screen acknowledges its shown category; changing categories acknowledges that category. Visiting a Glossary category also acknowledges its currently unlocked tracked subsections, so later support/multiplication/combo/non-pie sections can independently announce new content. Owner-written Glossary prose is untouched. Upgrade interactions dismiss optional red or essential green notices even when unaffordable; purchases acknowledge atomically. None of these acknowledgements buy upgrades or complete quests.

GUIDE_DESTINATIONS remains a bounded semantic registry, independent of English labels/DOM order. Schema19 appends Leaderboards and tracked Glossary subsection identities; the V18 registry stays frozen for source validation. See SAVE_SCHEMA.md and SAVE_COMPATIBILITY.md for the preserving18→19 transition.

## Dismissal, quest notices and current correction

Upgrade card/title interaction dismisses that upgrade's current notice (essential green or optional red) even when unaffordable; a disabled purchase area passes pointer interaction to its card. Keyboard users can focus its title button. Dismissal spends nothing and does not advance the guide. Purchases record dismissal atomically. seenUpgrades records the quest step: if a later quest specifically refers to an earlier-seen upgrade, it can highlight again for that new task. Other acknowledged unlocks remain seen. Red owned-item sources remain independent of quest highlights.

Hide Quest Highlights suppresses green dots and the green New! quest announcement without discarding unread state. Each newly reached quest displays New! beside Quests; clicking it acknowledges the displayed step, persists through reload, and never hides the quest text. A later step announces New! again. Settings retains the owner-approved unlock after equipping the second granted support.

The existing guide milestones beyond the corrected support steps remain sticky. During preserving migration, an old Step 7 without Multipliers! returns to Step 6; already completed later unlocks remain retained. New games buy Another one? then Multipliers!, then equip the multiplier support. Its extra empty positions do not affect unlock conditions.

Leaderboards navigation unlocks with the existing Spinning for Slots purchase alongside Slotcha. This adds no quest step or dialogue and does not change saved guide-destination identities.
