# Battle balance and controls

## Swordsmen in `34edd6b`

Both factions pay 70 gold for a sword squad, down from 80. Training still takes three seconds. A squad now has 240 HP and deals 19 base damage per strike, down from 300 and 24. Its 2.35× bonus against pikes is unchanged. Normal launches the first raid at 27 seconds to account for the faster opening purchases. Later raids use the same interval as before.

Compared with `424b2fa`, a single cavalry squad beat two sword squads in 30 of 30 skirmishes, up from 4. The armies now each cost 140 gold. In the full duel simulations, a swords-only army beat the four-unit mix in 0 of 22 games, down from 16. It still beat pikes in 22 of 22 games and lost to cavalry in all 22. These tests cover 11 order timings with each army on both sides.

## Earlier balance pass

The reference build is blog commit `d62b700`. The comparison build is `f66f977`. These scripted matches use a 30 Hz battle simulation. They help find stalled orders, repetitive defenses and unfair starting positions. The win rates describe the scripts. They cannot predict how often a person will win.

## Match duration

The table counts matches still in progress at eight minutes. The game has no time limit.

| Scenarios | Games | Before | After |
| --- | ---: | ---: | ---: |
| Solo, Easy | 266 | 54 | 0 |
| Solo, Normal | 266 | 95 | 0 |
| Solo, Hard | 266 | 138 | 21 |
| Duels, different recruitment plans | 2,310 | 419 | 2 |
| Duels, same plan on both sides | 165 | 128 | 54 |

All 266 Hard games finished with a longer limit. The last ended at 14:34. The two long duels with different plans were the same matchup with seats swapped. An archer-heavy force with a melee screen beat archers alone at 13:06 in both. Neither side had damaged the opposing castle at eight minutes. Perfectly mirrored orders can keep both armies fighting indefinitely.

## Decisions

- **Give each side a way to finish a siege.** The Eclipse begins at 3:00 after a 15-second warning. A side with a damaged castle loses 80 castle HP per squad lost. Leaving an untouched castle safe requires both players to cross the river if they want to win. The game resolves simultaneous destruction as a draw.
- **Keep the archer's field range.** Archers retain 8.8 units of range against troops. Shooting a castle exposes them to its bolts. In 18 tests of a lone archer squad, unopposed castle kills dropped from 12 to zero.
- **Respect player commands.** Idle defenders react to ranged fire. Hold, retreat, rally and explicit attack orders take precedence. The guard response ends when the shooter dies or disappears into the shroud.
- **Keep the opening affordable.** At the time, training a sword squad cost 80 gold and took three seconds. After scouting two enemy sword squads and reacting two seconds later, a script that kept one cavalry squad in service won 30 of 32 games against swords alone. Two cavalry squads won 32. Keeping pikes in reserve is useful against that response.
- **Help new players recover.** Easy spends more time between recruits after its first castle upgrade and trains a replacement flier less often. The no-spell learner script won 13 of 24 games. Normal and Hard retain their own timers.
- **Give equivalent orders equivalent results.** Rally slots and tied ranks rotate with the army. Across 165 paired rallies, swapping seats changed eight winners before the fix and zero afterward. The final pairs also matched on elapsed ticks, squad losses and remaining castle HP.

## Repeat the checks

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

## Phone controls

Build first with `npm run build`. Then run `npm run test:touch`, `npm run test:crowd` and `npm run test:eclipse`. These checks run in Chrome with touch emulation. The test bundles expose the running game only in memory.

The crowded scenarios use 320 × 568, 390 × 844 and 844 × 390 viewports. All 1,080 touchscreen taps on badge centers and 8,640 hit tests seven pixels from center chose the correct squad. The hit detector picked 3,779 of 3,786 unobstructed soldier centers correctly. Where soldiers overlap, use the badge. To inspect the same cases zoomed in, run `ZOOM=1.7 PROJECTIONS_ONLY=1 npm run test:crowd`.
