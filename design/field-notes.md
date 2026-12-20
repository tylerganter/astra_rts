# Why the bridge fight felt better than winning

**A playtest and design review of Bloom vs Gloam** · 20 December 2026 · [Play the published build](https://tylerganter.com/blog/assets/bloom-vs-gloam.html)

I'd start with the consequences of winning a fight. **Can I lure the riders onto my pikes, get my swords across the river and hold the far grove long enough to pay for armor before the counterattack?** The first part is already possible. The last part gives me a reason to risk it.

## How a skirmish should become a siege

My initial priority was a spectacular first charge. Tyler's point about compounding advantages changes the order. A clever defense should buy time to take ground. Holding ground should pay for a better army. Fighting well should unlock a power that creates a new way to break the next defense. A player who strings those decisions together ought to be able to finish a game decisively.

**Territory.** Try four income sites, the two existing flags and one exposed grove on each bank. Each side starts with its nearby grove. A castle pays 6 gold per second throughout the game, and each uncontested site adds 2. No extra button is needed. Towers remain optional defenses. The two sides earn 10 each at a 2–2 split. Stealing one site makes it 12 against 8. Holding that lead for 75 seconds builds a 300-gold difference, the price of Armor I. A player who has lost every site can still afford swords and pikes at home.

**Combat.** Try giving each enemy squad its purchase price in power points. Earn half for damage, counting each part of its health bar once, and half for the kill. A 70-gold scout is worth 70 points in total and a dragon is worth 265. Only direct troop attacks count. In one variant the side taking those hits earns a quarter of the points the attacker earned. Test a choice of utility powers at 200 cumulative points, a stronger faction ability at 500 and a siege ability at 1,000. Keep permanent unlocks separate from spendable gold. Put the progress on the two existing spell controls.

**Converting the lead.** A siege ability could let Bloom grow a living bridge for a limited time, or let Gloam cloak one advance until the first attack. Both should signal the general threat and require troops to finish. The defender can raid an exposed grove or destroy expensive escorts to earn their own next power. If the leader protects the route, builds a lead and executes the assault, let them win. Revisit Eclipse after testing whether successful attacks end more games on their own.

### Two isolated checks

In the [advantage study](advantage-study.mjs), each side begins the comparison at 2:15 with four squads and an empty treasury. Both buy two each of swords, pikes and cavalry for 600 gold and then spend 300 on Armor I. The actual game handles training and research. There are no casualties or other purchases. A single recapture returns the map to even control. Times are measured from the start of the comparison.

| Territory lead | Income per second | Armor ready, leader / opponent | Lead if control holds | Lead if retaken after 30s |
|---|---|---|---:|---:|
| Live, both flags | 14 / 12 | 71.3s / 82s | 10.7s | 4.6s |
| Four sites, 3–1, matched total income | 15 / 11 | 67s / 88.8s | 21.8s | 9.2s |
| Four sites, 3–1, 6 from home | 12 / 8 | 82s / 119.5s | 37.5s | 12s |

The biggest gap comes partly from lowering total income. The middle row isolates the effect of giving a larger share of the same 26 gold per second to the leader.

I separately scored 336 existing Normal games without changing their outcomes. Unlocking a spell at two squad kills left one player waiting at least 30 seconds after the other in 120 games. With the quarter-credit variant and a 200-point threshold that happened in 52 games. The first side reached the proposed tiers at median times of 49, 77 and 138 seconds among games that reached each. The median lead grew from 7 to 22 to 29 seconds where both unlocked that tier. The original spells still fired during these replays. The timings tell us when to try new powers. They cannot tell us whether a different spell wins a match.

Run `node design/advantage-study.mjs` to reproduce both checks. A joint playtest still needs an opponent that raids income sites, a visible power choice and results from both seats. Watch for two failures. If the first skirmish routinely settles the match, soften the first reward. If losing the entire map barely interrupts a player's plan, shift more income onto the field.

## Two moments in one match

| 2:18 · The trap | 2:22 · The payoff | 4:38 · The win |
|---|---|---|
| ![The middle bridge is packed with overlapping squads. Both spells are ready.](frames/bridge-before.png) | ![Three surviving teal squads take the crossing. Both spells are recharging.](frames/bridge-after.png) | ![The pink castle falls while my army is still on the bridge.](frames/eclipse.png) |

I took both outside flags early and built a tower. Two minutes later I was looking straight down the middle. At 2:18 the enemy archers and swords were squeezed together. I dropped Meteor on them and immediately healed my front line. Two enemy squads died, all three of mine survived, and the enemy castle came into view as we crossed. I could point to what I'd done.

At 4:38 I killed another sword squad on that same bridge and won. The nearest friendly squad was 19.62 map units from the keep. Even an archer needs to be within about 9.5 to shoot it. The castle had 14.77 HP left and Eclipse took 80. A rule intended to end long battles had taken the final assault out of mine.

These are frames from a touch-emulated Chrome match at 390 × 844 on the version before the sword adjustment. I paused between decisions and replayed the inputs against the combat log. The 80-gold portrait belongs to that build. All simulation results below use the [70-gold release](https://github.com/tylerganter/blog/commit/34edd6b947598085423da655c77945ab35317abb) as their starting point.

## What each game gets right

### Battle for Middle-earth · Give me someone to save

The first game gives ordinary soldiers a past. Campaign battalions could carry experience and upgrades into later battles. Heroes added a familiar face to a rescue. A limited number of building plots also gave each home a history of decisions. Soldiers prepared for fights and celebrated afterwards. That last detail costs the player zero extra clicks. [GameWatcher’s campaign review](https://www.gamewatcher.com/the-lord-of-the-rings-the-battle-for-middle-earth/review) · [PC Review on how troops react](https://www.pcreview.co.uk/articles/lord-of-the-rings-battle-for-middle-earth.132/)

Consider a specific defense. At Helm’s Deep the archers covering the wall also have to stop the mine approaching it. Pulling cavalry out to clear the gate risks losing them outside. A breach means falling back to the inner wall, buying time for relief. A setback changes the next order. That structure can work in a single skirmish even without a famous setting. [Contemporary siege walkthrough](https://www.supercheats.com/pc/walkthroughs/thelordoftheringsbattleformiddleearth-walkthrough01.txt)

**Our gap.** Losing the six little swordsmen costs a replacement and some travel time. The replacement inherits the same armor and weapons. Recovery at home already works after four seconds without damage, but there's little personal reason to pull one particular squad back. The starting swords died in 335 of 336 Normal runs, typically around 55 seconds. Those scripts never deliberately evacuated a veteran.

**What I'd borrow.** Give the first squad a distinctive banner. Bring it home after surviving a fight and the castle plays back its little musical phrase as the ranks refill. The squad keeps a visible pennant and gains a one-use fast regroup. If it dies, the banner returns to the castle and the next swords can carry it. Keep their attack and health cheap. A first-time player can lose the opening fight and still discover the feature.

### Battle for Middle-earth II · Make the map worth reading

Free placement tied income to the space around a resource building. A forward Dwarven mine could also be a doorway for reinforcements. Finding it told you where the next raid might come from. Destroying it bought time as well as costing the opponent money. Stances and planned routes gave you ways to exploit that information. [WorthPlaying’s PC review](https://worthplaying.com/article/2006/4/17/reviews/32578-pc-review-the-lord-of-the-rings-the-battle-for-middle-earth-ii/) · [Forward mine strategy](https://gamefaqs.gamespot.com/pc/929245-the-lord-of-the-rings-the-battle-for-middle-earth-ii/faqs/46277)

The sequel also gave you two different kinds of anticipation. Keeping a hero fighting unlocked personal abilities. Combat earned the commander reusable powers, so even a messy exchange could bring a new possibility closer. Fortress expansions and siege weapons created targets with different functions. [WorthPlaying on heroes, powers and fortresses](https://worthplaying.com/article/2006/4/17/reviews/32578-pc-review-the-lord-of-the-rings-the-battle-for-middle-earth-ii/)

**Our gap.** Gold rises from 6 to 12 per second on a clock. An outside flag adds 1 per second. A tower offers useful vision and fire, yet losing a flank rarely changes how I attack the keep. The default castle order already knows the destination through fog. A coordinated mixed army won 48 of 48 Normal games without a friendly flag, a completed friendly upgrade or a flying beast on either side. All 872 of its tracked ground squads that reached the river centerline did so in the middle. The dedicated tower plan also won 48 of 48. The scripts favor direct attacks, so this shows how much of the map a winning plan can skip.

**What I'd borrow.** Run one visible strand of lights from each castle to a vulnerable stage rig off the main road on its bank. Four seconds of unopposed sabotage cut the defending bolts for ten seconds. Defenders can interrupt, the rig recovers automatically, and it needs a cooldown. There's no permanent income penalty. A raid can pull defenders away even when it fails. Towers stay optional. Reuse the selected-squad drag to preview a route through a chosen bridge. Keep ordinary taps on friendly structures safe for selection.

### Rise of the Witch-king · Change when a player commits

An Angmar Thrall Master could scout, see the opposition, then choose which troops to summon in the field. A Sorcerer spent a limited group of replenishing acolytes on spells. One reported encounter captures the appeal beautifully. A Sorcerer froze an ambush long enough for a Thrall Master to reach the fight and call up defenders. The units made each other interesting. [Softpedia on the four summons](https://www.softpedia.com/reviews/games/pc/The-Lord-of-the-Rings-The-Battle-for-Middle-earth-II-The-Rise-of-the-Witch-king-43058.shtml) · [GamesRadar’s ambush account](https://www.gamesradar.com/lotr-the-battle-for-middle-earth-ii-the-rise-of-the-witch-king/2/)

**Our gap.** Bloom’s healing toad and fire-breathing dragon reward keeping a group together. Gloam’s bursting spores and slowing moth punish predictable movement. Those are promising differences. Both sides still have the same core recruits, prices, upgrades, income, spells and routes. Only 184 of 336 Normal games fielded a dragon or moth on either team. Among those games the median first arrival was 2:38.

**What I'd borrow.** Let the first engagement charge one faction trick, including for the losing player. Bloom can plant a short-lived healing circle. Staying in it invites a Meteor. Gloam can send fragile doubles down a bridge to draw a volley while the real troops change routes. Doubles can't scout, block or capture. Use one contextual command on the banner, with a clear silhouette showing the opponent what's happening. Preserve all four basic troop types on both sides.

### What I'd want to do even in a losing game

The films gave those games an enormous head start. Seeing a famous hero arrive came with a lifetime of expectations. Our snail riders and flower swords have to earn that affection on the battlefield. One way to earn it is to let a unit do something so satisfying that I want another try even after losing. Think of how [Fell Wind gathers enemies into a clump](https://worthplaying.com/article/2007/3/18/reviews/40603-pc-review-the-battle-for-middle-earth-ii-the-rise-of-the-witch-king/). The next move is yours.

Today a castle upgrade and beast cost 605 gold together. The reward is mostly an automatic attack. Give the dragon one spectacular, player-aimed pass. Drag from its badge across a line of archers, preview the trail, then release. The dragon must finish at the far end, exposed if you chose badly. Give the moth a different relationship to space. Let it hang a slowing curtain across one approach, forcing a detour while your spores land. A visible windup and a real risk to the creature give the other player a turn in that story. I'd try this after making the basic charge fun.

## What the match experiments changed my mind about

### 1. Bring the charge forward and let me bait it

One of the first game's most immediate pleasures is [riding down a line of foot soldiers](https://psillustrated.com/gamevortex/soft_rev.php/2409). We already track momentum. A running snail squad can trample swords or archers and stun them. A pike intercept can cancel the charge. The riders then stop to fight, and trample, impale and death share [the same sound](../src/sound.js).

I swapped the Normal bot's third and fifth planned recruits for its first cycle, keeping its emergency responses. Median time to first fighting stayed at 30.4 seconds. Trample or impale happened in the first minute in **258 of 336** trials, up from **91**. Among games with a trample, its median arrival moved from 103 to 55 seconds.

The catch is the fog. In 158 of the 218 trials with an early enemy cavalry encounter, those riders were continuously visible for less than four seconds before impact. Training pikes alone takes four seconds. I would mix this opening with the existing one, and have the lights along a bridge wake up when riders commit to it. Test a six-to-nine-second warning that reveals the threatened route while keeping exact positions hidden. Give pikes time to get in front, swords time to pull back and the attacker a chance to turn away. A high clack and recoil for a stop, a rolling bass hit and falling petals for a breakthrough. Let the score answer on the next beat. Resolve orders immediately and make both outcomes readable with sound off.

### 2. Give players time to answer a big spell

Here are wins out of 48 attempts with the same plans and command timings. The middle experiment gives Normal the spell logic from Hard and leaves its recruitment, scouting and wave rules alone.

| Scripted plan | Normal | Normal with Hard’s spells | Hard |
|---|---:|---:|---:|
| Steady recruitment, send everyone | 35 | 0 | 3 |
| Coordinated mixed attack | 48 | 37 | 34 |
| Take a flank and build a tower | 48 | 26 | 19 |
| Save immediately for a flying beast | 47 | 5 | 0 |
| Gather a large force before marching | 46 | 41 | 44 |

Hard can punish a greedy opening. It also makes staying home attractive. On Normal the steady recruitment script won 35 times with both spells, 14 with Heal alone, 8 with Meteor alone and once without either. A 155-damage Meteor nearly erases a full 158-HP archer squad. Heal can restore 160 per squad. Both are available from the start, and only the Hard bot casts them in solo play.

**A warning can promise a choice that the game doesn't actually give you.** I placed each core troop type alone on open ground at the center of an incoming Meteor. Even cavalry ordered away on the very first tick got hit. The radius is 4.6 units. The fastest squad travels about 3.8 in the 0.82 seconds before impact. A unit near the edge can escape.

With a 2.8-second windup, all four types escaped after half a second of simulated reaction time. At one second the archers and pikes were caught. At 3.2 seconds all four could escape after a full second in open terrain. An occupied bridge is harder. I'd try a single highly visible enemy cast on Normal after the first minute. A local 2.8-second version kept 256 of 336 scripted wins, close to the current 262. These scripts don't dodge on purpose. Try this on a phone before changing player spells or friend duels.

### 3. Make the end a siege I can see

Once Eclipse starts at three minutes, every squad lost costs a damaged friendly keep 80 HP. A 70-gold sword squad and a 265-gold dragon carry the same penalty. The rule makes throwing away cheap troops dangerous late. It also produced the last hit in 174 games. In **128 of those 174**, no surviving attacker was within its own siege reach when the keep fell. In 113, it had been at least ten seconds since the last direct strike.

I tried several endings. Each row covers the same 336 Normal starts. A direct finish means a squad or projectile dealt the deciding damage. It can still happen off camera.

| Rule | Direct finishes | Still playing at 8 min | Median observed time |
|---|---:|---:|---:|
| Live Eclipse | 155 | 7 | 4m 35s |
| Remove Eclipse | 191 | 145 | 6m 48s |
| Stop at 1 HP, bolts stay off | 322 | 14 | 4m 36s |
| 12 seconds to kill an enemy squad | 265 | 11 | 4m 37s |
| 12 seconds to hold the gate | 279 | 11 | 4m 36s |

**I'd prototype “Hold the gate.”** Once per castle, the first lethal Eclipse pulse leaves one HP, shuts off its bolts and suspends further pulses for 12 seconds. The stage goes dark, the defenders can body-block, and a direct hit can finish it. Survive and the lights come back with 80 HP restored. Further Eclipse pulses work normally. The ring of lights around the keep can show the seconds left.

Both 12-second rules turned eleven Normal losses into wins in paired trials. Surviving is easier to explain and still works when the other army is far away. The kill version gives you something more aggressive to do, but it also rewards another casualty far from the siege. Both need work on Hard. Holding the gate raised direct finishes from 86 to 185 there, but also increased unfinished games from 24 to 32. Check simultaneous breaches, castle research completing during a blackout and ties before release.

## The order I'd playtest after the economy and powers

1. **One great first minute.** Show a charge coming, let the player bait it, and make a successful stop spectacular. Vary the bot's next attack if it saw the center defended. Give it the same scouting limits as the player. Test a different opening on the immediate rematch.
2. **A second use for the side road.** Add a route preview. Only try the interruptible raid on the lighting rig if the exposed income sites still leave too little to fight over. Can I spare my starting swords? Can I make a feint work against a friend?
3. **A recognizable ending.** Let the same lights connect the raid, castle defenses and last stand. Test the simpler survival rule separately from the raid. The player who just lost should be able to tell a friend what they could have tried.
4. **A reason to care across matches.** Add the recoverable banner and distinct faction trick. If people want a campaign, try three linked battles with a different objective each and one returning squad. The expansion's [War of the Ring changes](https://worthplaying.com/article/2007/3/18/reviews/40603-pc-review-the-battle-for-middle-earth-ii-the-rise-of-the-witch-king/) show how a larger war can give a skirmish context. A three-battle run fits this game's scale.

Keep the fast recruiting, one currency, four shared counters, healing near home, optional towers, quiet forest edges and immediate QR rematch. I'd leave construction workers, more troop portraits and permanent damage bonuses out of this pass. On a muted phone, give someone two rounds with no coaching. Ask which moment changed the battle and what they'd do differently. Watch whether they actually try that idea in the rematch.

## Evidence and limits

The only release was the [sword adjustment and related opening timing](../BALANCE.md). Every other change described here is either a local simulation or a design proposal. The title comparisons draw on the original PC games, campaign examples and contemporary strategy writing. Community patches can change particular balance values.

The [match study](field-study.mjs) reuses the [existing solo policies](../tests/balance-solo.mjs) and [battle simulation](../src/battle.js). Each variant uses seven plans, 24 seeded timing schedules per plan and both factions, stepping at 30 Hz. The eight-minute cutoff belongs to the test harness. Capped runs count at 480 seconds in medians. The simulations vary input timing and some recruit choices. They don't measure enjoyment, human win rates, or play against friends. All spell and opening experiments were run in memory.

From the game directory, run `node design/field-study.mjs` for all sets or `node design/field-study.mjs normal once hard respite` for a subset. Results go to `test-output/strategy-review/` with source hashes, individual outcomes and per-plan summaries. Run `node design/dodge.mjs` for the [open-ground check](dodge.mjs).
