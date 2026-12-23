# Battle balance and controls

## V5.15.1 · First summons and siege damage

A first hero costs 420 gold, down from 520. Revival stays at 360. Archers now deal 25% of base damage to structures before bonuses. Their damage against units is unchanged.

- `LEVELS=0,1,2 LIMIT=3600 node tests/balance-heroes.mjs` ran 684 matched bot games per build, all of which finished. On Normal, 438 of 600 commanders fielded a hero, up from 322. Among buyers the median first order moved from 4m50s to 3m07s. Median Normal game length fell from 11m10s to 10m35s. These are bot decisions and timings. Human play may differ.
- `node tests/balance-sieges.mjs` ran 972 scenarios per build. In six mirrored attacks against a base castle with no defending troops, three archer squads took an average of 10.2% of its health, down from 28.6%. Three sword squads still took 73%. The mixed five-squad attack destroyed the castle in all six runs.

## V5.12.1 · Helping nearby squads

An enemy hit alerts idle allies within 4.75 tiles. This reaches a diagonal neighbor in a normal formation without alerting the second row behind it. The first four seconds let the helper close on the attacker. The pursuit stays within ten tiles of the original hit. Helpers use shared sight, yield to orders and drop the target when it disappears. A ranged helper can fire across water without detouring to a bridge.

Run `node --test tests/nearby-help.test.js tests/response.test.js` to check the formation, line of sight, held units, retreats, riverbanks and team rules.

Using the same 360 games as V5.12.0 below, the scripted side won 133 games, lost 224 and reached the 20-minute cap in three. Those three games finished at 22m21s, 29m09s and 30m14s on extended runs. The median completed match was 5m47s. The fourth power arrived at a median of 7m12s for the 96 players who earned it. Five reached it before six minutes.

## V5.12.0 · Research and combat rewards

Equipment takes 12/24 seconds and castle projects take 15/30 seconds. With unlimited savings the forge completes all eight in 153 seconds, down from 327. Their combined price is still 4,400 gold. At 9 gold per second a player holding two sites from the first tick can buy at most five upgrades in five minutes.

Each new choice needs twice as many **additional** points as the last. Tier four alone costs as much fighting as all four tiers used to. These ranks also control the bonus against castles.

| Tier | Old total | New total | Old median unlock | New median unlock | Scripted players reaching it, before → after |
| --- | ---: | ---: | ---: | ---: | ---: |
| I | 200 | 200 | 1m10s | 1m10s | 348 → 348 |
| II | 500 | 600 | 1m47s | 1m58s | 339 → 335 |
| III | 1,000 | 1,400 | 3m00s | 4m03s | 267 → 214 |
| IV | 1,600 | 3,000 | 4m37s | 7m28s | 173 → 96 |

We replayed 360 scripted matches per version against the three bot difficulties. The sample combines 216 solo openings (six strategies, six runs, both seats) with 144 expansion and siege games across the six duel maps. Each median includes only players who reached that tier. The fourth power was available before six minutes in 3 games, down from 153. It was cast in 54 games, down from 127.

Completed games lasted a median of 5m52s, previously 5m12s. Scripted wins dropped from 143 to 126, and four games reached the 20-minute cutoff, up from three. Human play may differ, especially for strategies built around an early finishing power.

## V5.11 · Opening tempo and 2v2

Each commander gets a sword squad and zero gold. Castle income alone buys the next sword squad at 11.7 seconds and a second one at 23.3 seconds, before training time. Send the starter to a grove to accelerate that schedule. Team members have separate treasuries.

We compared 0, 40, 70 and 180 starting gold over 432 simulated duels on Normal. For each budget we used the same six scripted openings on all six duel maps with three runs per combination. The median time to the bot’s first capture rose from 11 seconds at 180 gold to about 26 seconds at zero. That gives the starting squad a longer scouting window without reducing later income.

Run `npm run balance:teams` for 384 bot matches at 30 Hz on Echo Basin. Each difficulty runs 64 lineups on both layouts, including 24 distinct assignments and 40 with duplicate factions. The full sample finished with 193 wins for the west bank and 191 for the east. The breakdown by difficulty shows more variation than that near-even total.

| Difficulty | West wins | East wins | Median time to first fight | Median duration |
| --- | ---: | ---: | ---: | ---: |
| Easy | 55 | 73 | 43 s | 10m 17s |
| Normal | 73 | 55 | 41 s | 8m 38s |
| Hard | 65 | 63 | 37 s | 8m 08s |

The table uses the runner’s upper middle value. Across all 384 games the two middle durations were 9m 00s and 9m 02s. Three games passed 20 minutes, all with duplicate factions. The longest took 51m 26s. All games finished within the one-hour simulation limit. Human co-op pacing still needs playtesting.

## V5.10 · Gold income

A castle still earns 6 gold per second. Each uncontested site adds 1.5. Two sites now give 9 gold per second including the castle, and four give 12. A watchtower improves sight and defense at a bridge and earns the same income as its flag.

We compared three income schedules at the new research speeds. Each ran the same 96 scripted games against Normal across Prism Crossing, Moonlit Isle, Firefly Fen and Amber Crown. The scripts used mixed armies, expansion or a siege strategy, with eight starting arrangements per map and strategy. Each game ran for up to 20 minutes. These results measure scripted play. They cannot predict a human win rate.

| Castle + each site per second | Median first fight | Median duration | Script wins | Script rebuilt in 60s |
| --- | --- | --- | --- | --- |
| 6 + 2 | 40s | 4m 52s | 34 | 70% |
| 6 + 1.5 | 40s | 5m 52s | 34 | 77% |
| 5 + 1 | 40s | 6m 35s | 27 | 48% |

Recovery starts the first time an army falls from at least four squads to two or fewer within 20 seconds during the first nine minutes. Rebuilding means fielding four squads again. The middle setting added about a minute to the median game while giving the scripts room to recover after a bad fight. One match each at 6 + 1.5 and 5 + 1 was still open at the time limit.

## V5.2 · Progression and difficulty

One forge handles all eight upgrades. Starting with one sword squad, 180 gold and an income of six gold per second, a player can still take a flag, pressure a rival, and win before the final research tier. Buying absolutely everything costs 4,400 gold. Continuous research takes 384 seconds, up from 78, before counting time spent saving. Starting with castle research unlocks the two faction units earlier but leaves the core squads without new gear.

| Upgrade | First rank | Second rank |
| --- | --- | --- |
| Melee or armor | 360 gold, 24 s | 700 gold, 68 s |
| Arrows | 340 gold, 24 s | 680 gold, 68 s |
| Castle | 440 gold, 30 s | 820 gold, 78 s |

A castle has 2,150 / 2,600 / 3,050 HP. Each level keeps the existing damage to the walls. Heroes cost 520 gold and take 36 seconds. After death they cost 360 gold and take 28 seconds. Their health and damage rise by about 15% over V5.1, with the same level thresholds. Defeating a hero still yields at most 270 combat points, so an expensive summon cannot unlock two enemy powers at once. Hero summons reserve one slot but never stall ordinary recruits. Both can run alongside research.

### V5.2.1 · Recruiting while building

The bot used to save for a champion throughout the 78-second lookout project, sometimes leaving several hundred gold idle. It now starts reserving its next purchase when 20 seconds remain. Threats at home still let it break the reserve.

All 684 battles finished. At 450 starts per faction, Bloom won 178 games, Gloam 168, Tide 167 and Dune 171. The median was 9:38. Of 1,800 commanders, 1,445 fielded a hero, 868 revived one, and six finished all eight upgrades. The first fully researched army appeared at 20:02 in this sample. The 6:24 research minimum for a player with unlimited resources is unchanged.

Here are four of the 18 groups in the 864-game scripted player run. Each row counts outcomes from the scripted player’s perspective, with a ten-minute time limit.

| Player opening | Bot | Wins | Losses | Still playing |
| --- | --- | ---: | ---: | ---: |
| Mixed army | Easy | 22 | 7 | 19 |
| Expansion and spells | Normal | 11 | 37 | 0 |
| Five-squad siege | Normal | 20 | 26 | 2 |
| Five-squad siege | Hard | 7 | 37 | 4 |

### Tests at V5.2.0

`REPEATS=8 npm run balance:skill` plays each opening 48 times per difficulty across six duel maps. At a ten-minute cutoff, the basic mixed-army script won 22 games on Easy, lost nine and was still playing 17. The same script won 44 on the previous Easy and none on the previous Normal. On Normal the two-site opening with spells went from 25 wins to 11, and a five-squad siege went from 28 wins to 19. The siege won seven games on Hard, up from five. The Hard bot kept its tactics. No difficulty has a private income or unit bonus.

`LEVELS=0,1,2 npm run balance:heroes` tested 684 bot matches over all eight maps. All ended before the 30-minute cutoff, with a median of 583 seconds. Out of 1,800 seats, 1,456 fielded a hero, 850 revived one and five finished the full tree. The earliest completion in that set was at 13:42. These scripts measure particular strategies. A human can save far more aggressively or finish much sooner.

Healing Grove restores 10 HP per second for six seconds. Sporelings have 245 HP. With the previous values of 12 HP per second and 220 HP, Bloom, Gloam, Tide and Dune won 229, 131, 149 and 175 games. The same 684 lineups at the new values yielded 177, 157, 164 and 186 wins, with 450 seats per faction across duels and free-for-alls.

## V5.1 · Watchtowers and recovery

Capturing a site raises a 100 HP guard. Destroy it before trying to claim the ground. A completed watchtower now has 360 HP and deals 20 damage every 1.8 seconds. It still costs 120 gold and takes eight seconds to build. Range stays at 7.5 tiles, leaving room for archers to pressure a lone tower from outside its reach.

On Firefly Fen, an unupgraded Bloom sword squad attacking from ten tiles out dies with 104 HP left on the tower. A sword and an archer together breach in 12.3 seconds and claim in 15.3. A lone archer can do it safely in 26 seconds if the defender ignores the raid. Run `npm run balance:outposts` to compare other compositions.

An idle wounded squad within six tiles of an uncontested tower heals 6 HP per second once both have gone four seconds without damage. Recovery uses the strongest applicable rate. It never stacks with the castle's 10 HP per second or Bloom's 4. On Normal and Hard, marching squads below 52% HP may detour to a safe post for up to 14 seconds. They resume their march by 72% HP. Orders to finish a capture or defend the castle take priority.

- On Firefly Fen, 324 pairs of raids varied the defenders, their wounds, time to recover and attacking army. The same defenders held 54 times with healing and 36 without. Run `npm run balance:raids`.
- Across all eight maps and three difficulties, `LEVELS=0,1,2 npm run balance:towers` played 684 matches, then replayed each match once per tower buyer with only that buyer saving the gold. The 1,315 buyers won 661 games with towers and 636 when saving. Buying gained 18 wins on Easy and 17 on Normal, and lost 10 on Hard, mostly in free-for-alls. These are deterministic bot results. They measure the bot's building decisions as well as tower strength.
- Of 2,456 finished towers, 1,981 fired or healed. Of those, 229 helped solely by healing. Median lifetime was 103 seconds. All 1,999 games ended within the 30-minute simulation limit.
- The same starting matchups in `LEVELS=0,1,2 npm run balance:heroes` finished in a median 463 seconds. Of 1,800 seats, 1,757 ordered heroes, 1,523 brought them back, 1,331 reached level 3 and 556 reached level 5. Champions appeared in 1,286 seats. Bloom, Gloam, Tide and Dune won 204, 154, 173 and 153 games respectively. Easy accounted for most of Bloom’s lead.

## V5.0 · Heroes

Heroes unlock at the first site capture or 200 combat points. A hero costs 270 gold on the first call, 150 on every return. Recruiting takes ten seconds either way. Max one living or queued hero per player. Level thresholds are 0, 100, 270, 510 and 820 XP. Each level adds 8.5% of base HP and 10.5% of base damage. A rank-up grants just the new HP. Equipment research does not change a hero.

A living hero within 11.5 tiles of a defeated enemy shares the army's direct damage and kill rewards. A hero also earns 40 XP the first time they witness a friendly capture at each distinct site. Healing, repaired fortifications, exchanging a single empty flag and Vesper's second life cannot refill XP budgets. The power cap does not cap hero XP.

| Hero | Base HP | Base hit | Ability timing |
| --- | ---: | ---: | --- |
| Briar | 390 | 34 | Heals every 9s when needed. At level 5 a separate 14s timer controls the thorn cage. |
| Vesper | 405 | 30 | Slashes every 7s. At level 5 revives once at 32% HP per deployment. |
| Marina | 365 | 35 | Bubbles every 9s, with a 1.75s stun and 3.8s slow at level 5. |
| Khepri | 485 | 40 | Every 10s the veil reduces incoming damage by 28% for 4s. A stronger Starlight Ward takes priority. |

In 684 deterministic bot games across all eight maps, layouts and three difficulties, all games concluded. Of 1,800 seats, 1,752 ordered a hero. Median first order was 117 seconds. Heroes reached level 3 in 1,342 seats and level 5 in 574. A total of 1,519 seats brought a hero back after a defeat. Champions still appeared in 1,289 seats. Wins by faction were Bloom 185, Gloam 157, Tide 170 and Dune 172. Human play may produce different outcomes.

On Normal and Hard we tested rushing the hero at the first opportunity in 528 duel replays. The early purchase was roughly neutral on Normal but halved wins for Hard seats. The bot builds a small army first. On Sunspire Delta the Tide bot can send Marina swimming toward shared groves while archers stay home. In 288 paired tests with varied openings that lifted Tide wins from 46 to 66. Echo Basin retained its original scouting behavior.

Run `LEVELS=0,1,2 npm run balance:heroes` for the stock games. Set `COMPARE=1` to replay each match with one seat's heroes disabled, or `COMPARE=early` to compare first-opportunity purchases. `npm run balance:formations` isolates exchanges in a small formation.

## V4.3

The four basic squads are immediately available. The two castle projects give each army a distinct reason to hold its territory. Castle I unlocks specialists, including the Bell jelly whose range of 7.65 narrowly beats a watchtower. Castle II unlocks the champion. A second champion cannot start training until the first falls.

| Army | Specialist | Gold | HP | Champion | Gold | HP |
| --- | --- | ---: | ---: | --- | ---: | ---: |
| Bloom | Toad sage | 150 | 230 | Sun dragon | 320 | 560 |
| Gloam | Sporeling | 165 | 245 | Moon moth | 285 | 440 |
| Tide | Bell jelly | 160 | 225 | Leviathan | 325 | 720 |
| Dune | Sunbird | 175 | 210 | Mesa Titan | 355 | 675 |

In 684 simulated matches all battles ended. On Normal and Hard, 94–98% of armies fielded a specialist and 62–81% a champion. First champions arrived roughly four minutes in. At 7.5 range a Moon moth enters a ballista’s firing radius when attacking a tower. Trying a longer range improved its duel results but made defense less effective on maps with several opponents.

Easy duel opponents spend their reserve between waves only after finishing Castle II, reaching 1,600 points and banking 550 gold. The rule stays out of three- and four-player maps. In 396 Easy duels the median length was 536 seconds and the two seats won 200 and 196 times.

## V4.2

The 100 HP guard resists a lone early raider for several attacks. A watchtower has 320 HP and can defeat a lone sword squad. Archers have 8.8 range against its 7.5, but their attacks and other ranged shots deal 85% damage to site defenses. The Mesa Titan deals double. Income and construction stop when enemies enter or attack. Site health is local intelligence. Damage taken during construction carries forward. Repairs restore 5 HP/s after nine quiet seconds.

The starting keep gained 125 HP (1,550 → 1,675). In the stock trials all 264 duels and 192 free-for-alls concluded. In order of Bloom, Gloam, Tide and Dune, duel wins were 70 / 68 / 51 / 75 and free-for-all wins were 44 / 49 / 33 / 66. All 960 additional matches with different openings and mirror factions ended. Tide still needs attention on the largest maps.

## V4.1

Bloom's sage costs 120 gold. Dune's wounded melee damage bonus fell from 30% to 25%. Tide now includes the amphibious Leviathan when picking a scout. These tests rotate positions and hidden layouts on Normal and Hard, with the same 30 Hz simulation, prices and shroud as the game. They measure the decisions of these bots. Human play can differ substantially.

| Opening and rules | Bloom wins | Gloam | Tide | Dune |
| --- | ---: | ---: | ---: | ---: |
| 264 duels before | 48 | 74 | 56 | 86 |
| 264 duels after | 67 | 60 | 66 | 71 |
| 192 free-for-alls before | 52 | 47 | 32 | 61 |
| 192 free-for-alls after | 52 | 56 | 41 | 43 |
| 528 duels with two other openings after | 113 | 148 | 107 | 160 |
| 384 free-for-alls with two other openings after | 111 | 116 | 60 | 97 |

The median duel lasted 314 seconds, down from 321. The last free-for-all ended at 22:25. Tide remains sensitive to the opening. Run `LIMIT=1500 npm run balance:bots`, `LIMIT=1500 npm run balance:ffa` and `OPEN=scout,mounted node tests/balance-holdout.mjs` to repeat these tests.

On Echo Basin, identical bots in opposite corners could keep producing identical waves. Letting them alternate the first move by one second cleared 32 timeouts among 48 mirror trials. All 48 finished within 12:06 and another 144 paired cases finished. Reproduce with `MIRROR=1 MAPS=7 OPEN=stock,scout,mounted node tests/balance-holdout.mjs`, then repeat with `MIRROR=pairs`.

## V4.0

Every seat starts with one sword squad, 180 gold and a neutral grove within sight. Income pauses as soon as another army challenges a site. Two rival armies occupying the same capture ring freeze progress, and only the original claimant can resume its partial claim. The loss of a castle releases its territory without awarding combat points for the vanishing army.

The first Sunspire Delta trial favored the northern island with 31 of 48 Normal wins. Reinforcements now leave the angled gates from the center. Scouts finish a claim before redeploying. Bots contest the shared groves on the Delta and approach supply sites along their first front in the Basin. The public lineup determines their initial attack direction. They need actual scouting to identify hidden sites. After six minutes they regroup more quickly to finish sieges.

Run `npm run balance:ffa` for 192 fixed-step matches at 30 Hz. Each row covers 24 distinct faction assignments on both hidden layouts. The 15-minute limit is a measurement cutoff. The game has no time limit.

| Map and level | Wins by seat in map order | Median first fight | Median finish | Unresolved |
| --- | --- | --- | --- | --- |
| Sunspire Delta, Normal | 19 / 13 / 16 | 24s | 6m 47s | 0 |
| Sunspire Delta, Hard | 17 / 13 / 18 | 20s | 6m 50s | 0 |
| Echo Basin, Normal | 11 / 12 / 13 / 12 | 29s | 7m 03s | 0 |
| Echo Basin, Hard | 11 / 14 / 12 / 11 | 27s | 6m 54s | 0 |

Bloom won 52 games, Gloam 47, Tide 32 and Dune 61. These results measure bot decisions as well as the armies. The uneven Tide and Dune results warrant a separate look at head-to-head matchups.

The unit harness now treats the Sunbird as Dune’s opening specialist and the Mesa Titan as its champion. It stops on an illegal opening. The 10,010 fixed skirmishes all resolved. Swords beat pikes, pikes beat cavalry and cavalry beat swords for every faction at every equipment level. Of 10,176 repeated-purchase skirmishes, eight reached the 50-second cutoff.

## V3.4

Castle I adds twin arrow towers. They alternate shots every 1.36 seconds. A volley takes 0.14 seconds longer to arrive than a base bolt. It deals 32% of its direct damage to other enemy ground troops within 2.75 tiles. A flying target draws a single arrow with no splash damage. This rewards spacing around a castle and gives a single siege unit a little more time to swing. The same 4,336 specialist and champion trials as V3.3 found that an unequipped Mesa Titan removed 86%, 54% and 39% of a castle’s health at levels 0, I and II. First-tier gear and combat rank let it remove 95% of a level II castle alone.

The Watch Jelly trades Tide’s first speed power for permanent vision at one location until the jelly is destroyed or replaced. It cannot claim land, attack, earn combat points or absorb a squad slot. Enemies can move out of sight, destroy it from range or close with melee troops on land.

## V3.3

A healthy Phoenix now has 190 HP and hits for 27 plus a short burn within 3.45 tiles. Its 3.05 reach keeps it inside the 3.15 reach of stationary pikes. Raising its reach to 3.5 let it win all 48 held-pike trials without taking a hit. At 3.05 it lost all 48. Cinder melee troops deal 30% extra damage below half health.

The team ran 3,024 field fights, 288 team fights, 672 sieges, 288 Phoenix openings and 64 sustained Phoenix attacks. No castle fell in the 352 early Phoenix scenarios. With no escort or equipment, the Titan alone removed an average 86%, 54% and 37% of a castle’s health at levels 0, I and II. A Moon moth claimed an empty post in 1.5 seconds. A Titan took 2.5 seconds to dismantle an occupied tower before capture could begin.

The scripted technology strategy now prefers Moon moths and Phoenixes for raids and saves the Titan for sieges. In 352 games across eleven layouts, the first player won 127, lost 121 and drew 25. Another 79 were still underway at six minutes. Strategy, scouting routes and training order matter. The tuning trials for Cinder against the other three factions returned 62 wins in 132 games with the original openings and 48 wins in 132 with different openings. These results describe the scripts. Human matchups may play out differently.

```sh
WAVES=1 npm run balance:elite
MODE=duel MAPS=0,1,2,3,4,5 SEEDS=2 POLICIES=tech npm run balance:v3
```

## V3.2

Firefly Fen, Amber Crown and Starfall Rift each have four times the playable area and eight neutral sites. The opening sword squad can claim its nearby grove in 5–6 seconds. A direct march to the undefended enemy walls takes about 28–32 seconds. Normal and Hard recruit local defenders when patrols are too far away to help.

The territory test ran 864 scripted matches at 30 Hz across nine plans and two difficulties. Each plan faced each difficulty 48 times across three maps, both grove layouts, both seats and four player factions with rotating opponents and power choices. The six-minute cutoff applies only to the test.

| Plan against Hard | Wins | Losses | Still playing at 6 min | Mean gold/s after minute one |
| --- | ---: | ---: | ---: | ---: |
| Take only the home grove | 0 | 38 | 10 | 7.9 |
| Raid public sites | 20 | 8 | 20 | 12.7 |
| Scout and raid | 42 | 0 | 6 | 15.4 |

With the same recruitment cycle, searching amber clearings gave the raiders another 2.7 gold/s after the first minute. The scouts used only their own discoveries. These results describe the scripted strategies.

```sh
node --test tests/large-battle.test.js tests/maps.test.js tests/tactics-v3.test.js
MAPS=3,4,5 LEVELS=1,2 npm run balance:territory
```

## V3.0.2

Both armies start with a single sword squad, 180 gold, and 6 gold per second. Six neutral objectives each pay 2 gold per second while held uncontested. Two bridge flags accept watchtowers. Two groves are marked on the map and two more can be discovered among the amber mushrooms. A raid cuts the site's income as soon as it is contested. Holding one extra site for a minute funds an archer squad with 20 gold left over.

### Does exploring pay off?

In 2,560 simulated battles the attacking script trained the same cycle of swords, archers, cavalry and pikes. Both plans took the home grove and raided. One chose only public targets. The other also searched candidate clearings and raided discovered groves. It had no access to the hidden layout. Each row covers all 16 faction pairs, both starting sides, four opening and power profiles, and five terrain layouts across the three maps.

| Opponent | Plan | Wins | Losses | Still playing at 6 min | Gold/s in minute one | Gold/s after minute one |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Normal | Public raids | 537 | 77 | 26 | 8.8 | 11.7 |
| Normal | Scout and raid | 625 | 13 | 2 | 10.7 | 14.8 |
| Hard | Public raids | 254 | 336 | 50 | 8.6 | 9.8 |
| Hard | Scout and raid | 502 | 124 | 14 | 10.2 | 13.3 |

Against Hard the scouting plan went from a mean deficit of 725 gold to a lead of 88. This comparison measures two repeatable strategies in a 30 Hz simulation. Human players can use different build orders, react to each raid or punish a lightly defended castle. A six-minute cutoff is only a testing limit. Gold rates include ongoing games and exclude any window a game never reached.

### How much does the opening matter?

The shorter test rotates opponents and plans over 40 matches per row. It overlaps the larger comparison. On Normal, issuing no site orders produced 12 wins, taking just the nearby grove produced 26, raiding public sites produced 34 and scouting as well produced 38. On Hard the same sequence produced 0, 2, 12 and 29 wins.

Normal can send a patrol every six seconds, down from nineteen. It sends units from its actual army, giving a new player space at the gate while contesting other routes. Hard checks the outer bridgeheads on Prism Crossing first. Both bots use public landmarks and their own sight. The solo hint highlights the home grove if the player has yet to contest a site.

### Can each army still answer the others?

All 10,010 fixed skirmishes and 10,176 distinct production-wave trials settled within 50 seconds. The fixed tests use even upgrade ranks and reverse the starting sides. The wave tests also account for a free starting squad, prices and training times. They isolate troop combat from powers and castle defenses.

- Swords beat pikes, pikes beat cavalry and cavalry beat swords in all 1,440 checks across the four factions, five distances and three equipment ranks.
- Cavalry beat a lone archer squad in all 480 direct encounters. Armor leaves new and existing archers at 158 HP. Arrow research still applies.
- Two archer squads defeated one flier in all 480 formation checks, including the Sun dragon, Moon moth, Leviathan and Phoenix.

### Reproduce the V3 tests

Use the game repository at `v3.0.2` with dependencies installed. The territory runs use the same simulation as play. The fixed and wave reports count repeated formations only once per distinct scenario.

```sh
npm test
LEVELS=0,1,2 npm run balance:territory
FACTORIAL=1 LEVELS=1,2 npm run balance:territory
npm run balance:units
WAVES=1 npm run balance:units
```

## V2.0.1

The following are deterministic 30 Hz scenarios. They measure the behavior of specific strategies. Human players can change plans, dodge a spell or break a stalemate by raiding the opposite bank. All matches continue until a castle falls. The time limits below apply only to the tests.

### What territory buys

The castle brings in 6 gold/s. Each player starts with one grove and 8 gold/s total. Two bridge flags are neutral. Taking a second site adds 120 gold a minute, enough for an extra archer squad and 20 gold left over. Taking a site directly from a rival also denies them 120 gold a minute. Entering its capture circle cuts off its income immediately.

The territory check against Hard uses the same recruitment cycle in each row, four opening and power profiles on each side, and a six-minute cutoff. Mean income measures production before spending. The armor pair banks gold for the same research once it has four squads, including those in training.

| Plan | Wins out of 8 | First minute, gold/s | After minute one, gold/s | Mean income lead |
| --- | ---: | ---: | ---: | ---: |
| Wait 150 seconds before attacking | 1 | 7.6 | 6.5 | −1,336 |
| Take both flags and leave | 3 | 10.9 | 9.9 | +26 |
| Raid and retake exposed sites | 8 | 12.1 | 14.0 | +721 |

Active raiders reached the first power in 34 seconds on average. Campers took 50 seconds. In the separate armor comparison, raiders completed the upgrade in seven of eight matches. The plan that ignored sites never completed it. Fourteen of all 56 matches reached the cutoff.

### What combat buys

Only fresh damage and finishing blows from squads pay out. The maximum reward for killing a previously unwounded squad is its training price. The side taking damage earns a quarter of the points awarded to the attacker. Heals and armor cannot replenish a squad's point budget. Spells, castle bolts, watchtowers and residual acid award zero. Points unlock a choice of two powers at each tier, plus an automatic 40% of base attack damage against castles per tier.

| Normal solo, 144 scenarios | First power | Second | Third | Fourth |
| --- | ---: | ---: | ---: | ---: |
| Points | 200 | 500 | 1,000 | 1,600 |
| Players reaching threshold | 144 | 141 | 115 | 81 |
| Median time among those who did | 43s | 72s | 149s | 234s |

### Tuning

* **Faction balance.** After both sides chose their first faction power and then Meteor, Starlight Ward and Siege Chorus, Healing Grove at 25 HP/s produced 252 Bloom wins and 145 Gloam wins, with 35 games ongoing. At 12 HP/s the same scenarios produced 196 and 191 wins, with 45 ongoing. The six-second duration and cooldown are unchanged. Across four paths, 12 recruitment plans per side and three attack cadences, the revised split was 765 to 731 with 232 of 1,728 games still playing at eight minutes. Of those 232, 72 were identical recruitment plans. All 232 had combat in the last minute.
* **Easy.** The bot waits to start castle research until 210 seconds and shortens its attack interval from 39 to 25 seconds when it earns the fourth tier. In a fresh set of 216 Easy tests (seeds 8 through 19), the number still running at eight minutes fell from 31 to 17. The beginner script went from 10 to 19 wins out of 24. Normal and Hard retain their earlier V2 timing.
* **Formation checks.** All 2,330 isolated scenarios ended within 50 seconds. Swords beat pikes, pikes stopped cavalry and cavalry beat swords at all five tested starting gaps. An unupgraded archer squad beat swords from long range but lost at the two shortest gaps.
* **Sieges.** The controlled siege check covered 972 formations, routes and defenses. In all 18 single-archer attacks the castle could fire back. No lone archer squad destroyed a castle.

Across the final 432 solo scenarios, 20 were still playing at eight minutes (8 Easy, 5 Normal, 7 Hard). Every one had combat in the last minute. No squad stalled for ten seconds on an outstanding order. These scenarios include intentionally weak single-unit plans and expensive openings such as rushing a flying beast. Their overall win rate is not a difficulty target.

To repeat the checks, run these commands from the game directory. Each duel path writes a separate JSON report. The strategy scripts use information available to their side. Duel and solo tests stop at 480 seconds.

```sh
npm test
npm run balance:units
npm run balance:sieges
LEVELS=1,2 npm run balance:territory
RUNS=8 npm run balance:solo
OFFSET=8 RUNS=12 LEVELS=0 npm run balance:solo
for path in 0 1 2 3; do
  npm run balance:duels -- --cases=magic,mass,pulse --plans=sword,pike,horse,bow,mixed,screen,court,beast,flag,tower,steel,acid --seconds=480 --path="$path" --tag="path$path"
done
```

### Phone controls in V2

Tap a friendly landmark to inspect it. **Defend here** sends only selected squads to its center. A shield represents this action on compact screens. The order is canceled if the site is lost before release. Tap the gold total for current income. An orange, underlined rate indicates a raid. The attack command goes straight to the enemy keep, including when it is hidden.

The browser checks are `test:groves`, `test:sites`, `test:selection`, `test:touch`, `test:powers` and `test:power-layout`. They run against the built game or an in-memory test bundle. No simulation controls are exposed on the published site.

## V1 historical results

The remaining sections cover V1. Use the [V1 worktree](RELEASES.md) to repeat them. V2 has removed timed Eclipse damage and replaced the two opening spells.

### Swordsmen in `34edd6b`

Both factions pay 70 gold for a sword squad, down from 80. Training still takes three seconds. A squad now has 240 HP and deals 19 base damage per strike, down from 300 and 24. Its 2.35× bonus against pikes is unchanged. Normal launches the first raid at 27 seconds to account for the faster opening purchases. Later raids use the same interval as before.

Compared with `424b2fa`, a single cavalry squad beat two sword squads in 30 of 30 skirmishes, up from 4. The armies now each cost 140 gold. In the full duel simulations, a swords-only army beat the four-unit mix in 0 of 22 games, down from 16. It still beat pikes in 22 of 22 games and lost to cavalry in all 22. These tests cover 11 order timings with each army on both sides.

### Earlier balance pass

The reference build is blog commit `d62b700`. The comparison build is `f66f977`. These scripted matches use a 30 Hz battle simulation. They help find stalled orders, repetitive defenses and unfair starting positions. The win rates describe the scripts. They cannot predict how often a person will win.

### Match duration

The table counts matches still in progress at eight minutes. The game has no time limit.

| Scenarios | Games | Before | After |
| --- | ---: | ---: | ---: |
| Solo, Easy | 266 | 54 | 0 |
| Solo, Normal | 266 | 95 | 0 |
| Solo, Hard | 266 | 138 | 21 |
| Duels, different recruitment plans | 2,310 | 419 | 2 |
| Duels, same plan on both sides | 165 | 128 | 54 |

All 266 Hard games finished with a longer limit. The last ended at 14:34. The two long duels with different plans were the same matchup with seats swapped. An archer-heavy force with a melee screen beat archers alone at 13:06 in both. Neither side had damaged the opposing castle at eight minutes. Perfectly mirrored orders can keep both armies fighting indefinitely.

### Decisions

- **Give each side a way to finish a siege.** The Eclipse begins at 3:00 after a 15-second warning. A side with a damaged castle loses 80 castle HP per squad lost. Leaving an untouched castle safe requires both players to cross the river if they want to win. The game resolves simultaneous destruction as a draw.
- **Keep the archer's field range.** Archers retain 8.8 units of range against troops. Shooting a castle exposes them to its bolts. In 18 tests of a lone archer squad, unopposed castle kills dropped from 12 to zero.
- **Respect player commands.** Idle defenders react to ranged fire. Hold, retreat, rally and explicit attack orders take precedence. The guard response ends when the shooter dies or disappears into the shroud.
- **Keep the opening affordable.** At the time, training a sword squad cost 80 gold and took three seconds. After scouting two enemy sword squads and reacting two seconds later, a script that kept one cavalry squad in service won 30 of 32 games against swords alone. Two cavalry squads won 32. Keeping pikes in reserve is useful against that response.
- **Help new players recover.** Easy spends more time between recruits after its first castle upgrade and trains a replacement flier less often. The no-spell learner script won 13 of 24 games. Normal and Hard retain their own timers.
- **Give equivalent orders equivalent results.** Rally slots and tied ranks rotate with the army. Across 165 paired rallies, swapping seats changed eight winners before the fix and zero afterward. The final pairs also matched on elapsed ticks, squad losses and remaining castle HP.

### Repeat the checks

Run from the game directory with the npm dependencies installed. The solo set uses 11 active plans, 12 timing seeds, two factions and three difficulties, plus an idle commander on each side of each difficulty. The duel set crosses 15 recruitment plans with 11 timings.

```sh
npm test
npm run balance:units
WAVES=1 npm run balance:units
npm run balance:sieges
npm run balance:rally
npm run balance:duels -- --full --seconds=480 --tag=release
npm run balance:duels -- --cases=magic --plans=bow,screen --seconds=1800 --tag=archers
export POLICIES=learner,casual,assault,towers,beast,veteran,patient,swords,archers,pikes,riders,idle
RUNS=12 npm run balance:solo
RUNS=12 LEVELS=2 LIMIT=1200 npm run balance:solo
```

The two unit runs exercise 2,330 skirmishes and a varying number of timed deployments as prices change. The siege run compares 972 combinations of approaches, castle levels and defenders. The rally run uses mirrored positions on the banks and bridges.

### Phone controls

Build first with `npm run build`. Then run `npm run test:touch`, `npm run test:crowd` and `npm run test:eclipse`. These checks run in Chrome with touch emulation. The test bundles expose the running game only in memory.

The crowded scenarios use 320 × 568, 390 × 844 and 844 × 390 viewports. All 1,080 touchscreen taps on badge centers and 8,640 hit tests seven pixels from center chose the correct squad. The hit detector picked 3,779 of 3,786 unobstructed soldier centers correctly. Where soldiers overlap, use the badge. To inspect the same cases zoomed in, run `ZOOM=1.7 PROJECTIONS_ONLY=1 npm run test:crowd`.
