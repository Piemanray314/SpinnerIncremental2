// Owner-approved copy. docs/PROGRESSION_GUIDE.md is the editable design reference.
export const WELCOME_TEXT = 'Welcome to Spinner Incremental !! The one-time stop for building and spinning wheels, how exhilarating ! Your goal is to make as many pies as possible. If you ever get stuck, refer to the small guide on the right side of your screen. For now, let\'s get spinning though :)'
export const GUIDE_MESSAGES:readonly string[] = Object.freeze([
 'Click anywhere on the main play screen to spin the wheel and earn pies !',
 'Congrats on earning your first pie ! Let\'s get 5 pies now >:)',
 'Woah, 5 whole pies O_O. Let\'s spend it now. Navigate to the upgrades tab and upgrade "Tasty Pies."',
 'Great! More pies, more awesomeness!! Let\'s try to get to 25 pies now.',
 'You unlocked the inventory! Here, you can upgrade slots. Each slot has a color, tier, quality, and purity. They scale off of many factors, so feel free to view the Glossary tab to learn more. For now though, let\'s upgrade any slot.',
 'Now that\'s some awesome sauce. Let\'s try reaching 100 pies now.',
 'That\'s a buttload of pies!! How about we get another wheel :) Navigate to the Upgrades tab then to the Wheels subtab. Let\'s buy the second support wheel with "Multipliers!"!',
 'Okay, hold your horses! We have a second support wheel, but we have to equip it, you know?? Go to the Build tab, select your second support wheel on the Wheels subtab, and equip it!',
 'You got the basics! Good job. You have one main wheel, but other support wheels can modify your main wheel. The order matters! Eventually, you\'ll be able to customize slots and wheels much more! But we\'re not there yet. Let\'s try to unlock Slotcha, which allows you to make slots!',
 '10000 pies!! That\'s like... four entire zeroes !! Anyway, let\'s buy Slotcha now.',
 'Congrats on getting some new slots! I gave you a small gift of 4 slots as well. Hope you enjoy it! Now, let\'s unlock combos.',
 'Woah. Surely we\'re end game now, right? Let\'s finish up these wheels though and make sure there are no empty slots! Get automation while you\'re at it too. I\'m sure your fingies are tired by now. If you\'re really unlucky, this quest also finishes at 22 slots rolled.',
 "How does it feel to have so many pies? What will you ever do with them? Yeah, you're right. We need MORE. Let's get to a BILLION!!",
 "You've unlocked... the Muffin Monster?? Yikes... I think it wants you...",
 "Congrats on feeding yourself, I guess. With your earnt muffins, navigate to the muffin upgrades and let's make this wheel produce some more pies!!",
 "Well, we'll be making pies left right and center now. But we demand more muffins! Maybe, a hundred of them?",
 "Muffins are the new craze! We need MORE! Maybe, a million? lol",
 "Yeah, you're on your own now.",
])

export const GUIDE_TITLES:Readonly<Partial<Record<number,string>>>=Object.freeze({10:'Combo Game?',11:'Decked and Loaded',12:'Billionare!!',13:'HUH?!??',14:"Second time's a charm!",15:'Invest in pies!',16:'Invest in muffins!',17:'End game!!'})
export const LAST_GUIDE_STEP=GUIDE_MESSAGES.length-1
