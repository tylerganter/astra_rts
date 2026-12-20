# Battle balance and controls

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
