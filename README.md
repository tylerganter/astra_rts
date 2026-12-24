# AI is getting ridiculous!

[Play the published game](https://tylerganter.com/blog/assets/astra-rts.html) · [Read the post and see the original](https://tylerganter.com/blog/2026/12/19/a-few-prompts-and-an-rts/)

An original real-time strategy game built with Three.js. Lead one of four factions in a duel, free-for-all or 2v2 battle. Pick your faction, battlefield, opponent and difficulty on the opening screen, then press **Start battle**. You always start on the left in solo duels. Three- and four-player maps let you choose your starting position. In solo play, send your starting swords to a grove to start the clock and earn gold. For a different matchup, open **Settings → New battle**.

Choose **Play a friend** on the opening screen to bring your map and faction into the QR lobby. The host picks the map. Each player picks their own faction, including mirror matches. Share a single invite with up to three friends. The room starts when full. On a larger battlefield the host can also fill empty seats with bots. A QR invite opens the join screen directly. Backing out returns you to your previous choices.

[Version history and rollback](RELEASES.md) · [V2 archive](archives/bloom-vs-gloam-v2.html) · [V1 archive](archives/bloom-vs-gloam-v1.html). Download an archived HTML file and open it locally for solo play. The early experiments under `design/` use the V1 engine.

The animated models render at up to three device pixels per CSS pixel. On a slower device, the game adjusts battlefield resolution while keeping the controls sharp.

## Armies and maps

Every army fields swordsmen, pikemen, archers and cavalry. Each also has two exclusive units, one hero, four signature powers and a faction trait. Bloom starts in neon green, Gloam in pink, Tide in blue and Canta in yellow. The first seat of each faction gets its usual color. Duplicate picks get an unused color. In solo mirror matches your army keeps its usual color. The castles on the opening screen show how they look before research.

| Faction | Advantage | Specialist after Castle I | Champion after Castle II |
| --- | --- | --- | --- |
| Bloom | Recover 4 HP per second in the field after five seconds without damage | Toad sage costs 150 gold and heals nearby allies | Sun dragon flies over rivers and burns packed formations |
| Gloam | See two tiles farther and reveal hidden groves at greater range | Sporelings hit clusters | Moon moth slows pursuers and captures undefended sites twice as fast |
| Tide | Ground squads move 12% faster | Bell jelly chains lightning between two enemies | Leviathan swims 65% faster in open water and stops cavalry charges with waves |
| Canta | Melee squads hit 25% harder below half health and deal 10% more damage to castles | Sunbird burns nearby enemies on a fast, close flyby | Mesa Titan stuns groups, smashes gates and deals double damage to site defenses |

You can read those traits on the field. Daisies sprout around recovering Bloom squads. Moths mark a Gloam scout’s discovery. Tide cavalry ride a breaking wave, and gold seams appear on wounded Canta melee fighters when their damage bonus kicks in. Watchtowers carry the owner’s color and the faction’s own silhouette, even in mirror matches.

**Prism Crossing** offers a direct rainbow bridge and two outer crossings. **Split Falls** forces a choice between the two flanks. **Moonlit Isle** has two staggered rivers and four bridges. Its moon dial records each discovery.

As Tide, choose **Watch Jelly** at 200 combat points to place a floating lookout. It reveals a nine-tile radius, including hidden groves. Enemies can target its bell or eye badge to destroy it. It has 120 HP, costs no squad slot and cannot capture sites. Casting again after 34 seconds replaces the old jelly.

Choose **Battlefield → Large · 4×** for four times the playable area at the same unit size and zoom range. Start at your castle and use the minimap to explore. A tablet or desktop gives you more room for controls. Phones can play all eight maps.

- **Firefly Fen** has five bridges. Slip cavalry past a central defense to raid the outer groves.
- **Amber Crown** has an island with two gold groves and staggered crossings. Reinforcements can approach from either end.
- **Starfall Rift** has three rivers. Hold a central pass or loop around the other one.

Choose **3–4 players** for free-for-all or team battles. In solo play the computer takes every other seat. Choose your starting position and use the minimap to find the other gates. Select troops and press **F** or **Attack keep** to pick a rival. When a castle falls, its troops and towers disappear and its sites become neutral. In a free-for-all, defeated players can follow the remaining armies by tapping a crest. All human players must agree to a rematch.

- **Sunspire Delta** seats three. Two southern banks face a northern island. Eight bridges lead to flanking paths, shared groves and two buildable tower sites.
- **Echo Basin** seats four. Five bridges divide the two banks. Choose **Free-for-all** or **2v2**. Positions 1 and 3 team up against 2 and 4.

To play **2v2 with friends**, select **Echo Basin → 2v2 → Invite friends → Create room**. Share one link or QR code. Guests choose **With host**, **Against host** or **Auto**. Auto fills the host’s team first. Start with two bots for co-op, or bring three friends for a full game. To play solo with a bot ally, use **Start battle** instead of opening a room.

A white diamond marks your ally. Tap their crest to focus their castle. You share vision, healing and victory. Each player gives orders to their own squads, buys their own upgrades and earns gold from their own claims. Taking a position together lets the first commander finish the claim. If your castle falls, you can watch through your ally’s vision. The team wins when both enemy castles fall.

All sites start neutral. Classic maps have two bridge flags, two public groves and two hidden groves. Large duels add two public groves. Three- and four-player maps have a nearby grove and a hidden grove per seat plus shared land. Search rings of amber mushrooms with a scout or Lantern Sight. After the scout leaves, the map remembers the location and hides changes in ownership until you return. Rematches rotate the hidden sites except on Moonlit Isle, where the groves stay at opposite ends of the island.

## Heroes

Claim a flag or grove, or earn 200 combat points. The portrait with the gold rim unlocks for the rest of the battle. A hero costs 420 gold, takes 36 seconds to summon and fills one squad slot. Regular troops keep training during the summon. Their countdowns run alongside the hero’s. You can field a hero and a champion together.

Tap the last card again to center your hero and see their health. A broken heart on the portrait warns you when they fall below one third health, even offscreen. All hero abilities trigger automatically. Fight nearby and capture fresh territory to fill the gold bar. If your hero falls, the same card lets you bring them back in 28 seconds for 360 gold with their level and experience intact. Each match starts fresh.

| Hero | First ability | Level 3 | Level 5 |
| --- | --- | --- | --- |
| **Briar** · Bloom | Heals nearby allies | Cleanses poison, hexes and burns | Traps up to four enemies in a thorn cage |
| **Vesper** · Gloam | Slashes three nearby foes | Drains life from wounded enemies | Survives a lethal hit once per deployment |
| **Marina** · Tide | Swims across rivers and snares a foe in a bubble | Traps up to three enemies | Summons a whirlpool that slows and stuns up to five |
| **Khepri** · Canta | Protects nearby allies with a veil of sand | Shatters defenses with extra siege damage | Calls a solar storm around the front line |

## Play

Choose **Tutorial** beside the faction heading for a guided Bloom mission. Follow the gold pointer to claim a grove, train archers, save and recall a group, build a watchtower, hunt a scout and ride through a line of guards. Aim for the gold flag beyond the guards to charge.

Next, ride to the grove across the river and build a forward camp. Recruit pikes with their usual card and watch them arrive at the camp. Send them to the marked flag, then use **Hold** (shield or **H**) to keep them in the path of the incoming cavalry. The pikes stop the charge and stun the riders. Once the riders fall, bring all four squads to the enemy keep.

Only the current action is available. Take as long as you like, or use Settings to restart or return to your original setup.

- Tap a squad and then tap the ground to move, or tap a visible enemy’s badge to attack. A red crosshair marks the target. Tapping an already selected squad on a touch screen keeps the selection. Use × to clear it, then tap an enemy to inspect it.
- **Select several squads** by tapping the first one and holding each additional squad for about half a second. Hold a member again to drop it. Double-tap a squad to select all of its type or tap **Select all** for the whole army. Desktop also supports drag selection and Shift-click.
- **Save a group** with the **+** above the small squad symbol. Tap its number to select the survivors anywhere on the map. Hold the number with a different selection to replace it, or with nothing selected to clear it. Each battle has four group slots.
- Switch directly to another squad. Tap your castle, flag or watchtower to open its controls without changing the selected squads or their orders. To regroup, right-click your castle or drag a selected squad onto it. Do the same on a friendly post to send reinforcements there.
- On a phone, drag a selected soldier or badge to preview a move, attack or capture. Release to give the order, or slide back to cancel. Drag open ground to pan. On large maps you can pan even at minimum zoom, or use two fingers to move the view without moving a selected squad.
- Tap or drag the minimap to look around. The yellow frame on a large map shows your current view. Tap your faction crest or press **Home** to return to your castle. These controls preserve your selection and orders.
- Use the portraits to train squads. Keys **Z X C V** train swordsmen, pikemen, archers and cavalry in that order. Hover or press and hold to inspect a unit. Tap the squad count to refund a recruit or choose **Set rally point**. You can do this from anywhere. Pan, pinch or use the minimap to frame your destination, then tap the ground. Only new recruits head there.
- Swords counter pikes, pikes stop cavalry and cavalry trample swords. Protect archers behind the line. They excel against fliers but deal only 25% of base damage to castles, watchtowers and other sites before bonuses. They always have 158 HP, even at maximum armor. The feathers on the bow and the volley show your faction’s arrow upgrade.
- **Charge through a line** by giving cavalry a straight run at swords or archers and choosing ground beyond them. Target a squad directly to turn back for survivors. A charge knocks infantry down for 1.15 seconds. Wounded riders do less damage, while a full squad with both melee upgrades can wipe out unarmored swordsmen. Braced pikes stop the charge.
- Your castle starts with 2,150 HP and makes 6 gold per second. Each side starts with zero gold and one sword squad. Your first 70 gold takes about 12 seconds at base income. Online, income starts after the countdown. The tutorial provides its own budget. Every uncontested grove or bridge flag adds 1.5 gold per second. A claim gives 9.5 tiles of vision. A watchtower extends it to 14. Send a squad to hold a site alone for three seconds to claim it. Raids interrupt income immediately.
- Tap the gold counter for an income breakdown. If a raid interrupts income, the rate turns orange. Select troops, tap the threatened grove, flag or tower, then choose **Defend here** (the shield on narrow screens). Tap a captured bridge flag to build a watchtower. A claimed grove or flag has a 100 HP guard. A watchtower costs 120 gold and takes eight uncontested seconds to build. It has 360 HP. Three lanterns rise over the crossing and fire bolts in your color. The tower also heals nearby troops. Order a squad to attack an enemy site to break its defenses and move in to claim it. Holding position lets archers fire without moving in. Defenses repair 5 HP per second after nine quiet seconds.
- Tap an uncontested gold grove you own and choose **Build camp**. After 10 seconds the next three basic squads you train arrive there for a shorter march. The camp costs 180 gold, and you pay normal recruitment costs. You can have one camp at a time. **Use castle** saves the remaining deployments for later. **Use camp** resumes them. Raids interrupt construction and return reinforcements to your castle until the grove is safe. Losing the grove destroys its camp.
- Tap a built tower to see its firing range (dashed gold) and recovery area (solid mint). A wounded squad can rest within six tiles of an uncontested tower. If neither has taken damage for four seconds and the squad has no target, it recovers 6 HP per second. The mint crosses show who is healing. Retreat all the way to the castle for 10 HP per second.
- The forge researches one upgrade at a time. You can prepay one more, even the next rank of the current upgrade. Cancel the waiting upgrade for a full refund before it starts. Equipment takes 12 seconds for rank I and 24 seconds for rank II. All eight upgrades cost 4,400 gold. With two uncontested sites it takes just over eight minutes to earn that much, even if you spend nothing else. You can train troops and summon a hero during research. Castle I takes 15 seconds and costs 440 gold. It unlocks the specialist on card 5 and adds twin arrow towers. They take turns firing volleys at ground squads and single arrows at flying targets. Castle II takes 30 seconds and costs another 820 gold. It raises a central lookout and unlocks your champion on card 6. You can have one champion at a time, including recruits still training. Each level adds 450 HP and improves damage, range and sight. Troops change equipment as soon as research finishes.
- Castle I cuts squad training time by 10%. Castle II brings the total reduction to 20%. Cavalry take 6, 5.4 and 4.8 seconds respectively at the starting castle and its two upgrades. Squads already training keep their progress, and waiting squads get the shorter times too. Hero summons and revivals keep their own timers.
- The gear opens Settings. Choose English or Italiano, change sound and music, read the field guide or open a QR invite. The blog link opens the post about this game in a new tab. Solo battles pause in menus. A multiplayer match continues while you use a menu. Music is opt-in and the browser saves your preferences when storage is available.
- The enemy castle and its defenders disappear beyond your sight. Swordsmen can scout the other bank. The attack command can still send squads toward the castle through the fog.
- Idle squads move to help nearby allies when an enemy squad hits them, including a teammate’s troops in 2v2. Only the neighboring ranks join. Archers can return fire from the riverbank. **Hold** keeps a squad in place until you give it another order. When hit directly, squads can also fight back against towers or evade fliers they can’t hit. Archers need to enter castle bolt range to attack the walls.
- Earn points from direct squad attacks. Wounding an enemy earns up to half its training cost, and finishing it earns the other half. The losing side gets a quarter of those points. Healing cannot refill the reward.
- At 200, 600, 1,400 and 3,000 combat points choose one of two new powers for the rest of the match. The points needed for each new choice double every time. Each tier also adds 40% of base damage to your squads’ attacks against the castle. Send in an army while its defenses are weak. The clock never damages a castle. If the last castles fall in one combat step, the match ends in a draw.
- Aim a power by tapping the battlefield or dragging to preview the cast. For spells that mark squads, tap a badge to center the spell on that squad. Marked troops carry a small symbol and a shrinking timer. An empty cast of one of these spells keeps your aim active and your cooldown ready.
- **Bloom Burst** restores up to 60 HP immediately to each wounded ally in the target area. **Sun Forge**, **Slipstream**, **Starlight Ward** and **Siege Chorus** travel with the allies in range at cast time. **Hallucinations** follows visible enemies hit by the spell. Moving a new squad into the area afterward has no effect.
- **Snail Stampede** sweeps down the indicated lane. Sidestep the herd or cross behind it. **Pearl Spring** rewards staying near the fountain, and **Meteor** still gives you 2.6 seconds to move.
- To hide the browser tabs and address bar, use the expand icon at the top left of battle setup or choose **Settings → Fullscreen**. Use the same control to exit. These controls appear when the browser allows page fullscreen.
- The two icons in the Settings header light up when active. Both are optional and local to your browser. Luce stays in sight and has no effect on combat or scouting. Changing hero appearances preserves their abilities, levels and orders.

| Shortcut | Action |
| --- | --- |
| Z X C V B N | Recruit in portrait order |
| M | Recruit, select or revive your hero |
| G / F / H | Select all, attack the enemy castle, hold position |
| U / R | Upgrades, place a rally point |
| P | Open the power book |
| Q / E / T / Y | Aim your first, second, third or fourth power |
| WASD / arrow keys / Alt-drag | Pan in screen directions |
| Right-drag | Pan on large maps |
| Home | Return to the castle at the starting zoom |
| Mouse wheel / pinch | Zoom |
| Backspace / Delete | Clear the selection without leaving fullscreen. Squads keep their orders and saved groups. |
| Escape / Space | Cancel, open Settings |
| Shift + 1–4 | Save the selected squads in that group |
| 1–4 | Select the surviving members without issuing an order |

## Archer upgrades

Every faction gets its first special arrows for 340 gold. A second purchase costs 680 gold and strengthens the same effect. The percentages below show total bonuses to direct hits at ranks I and II.

| Faction | Arrows I → II | Damage | What changes in a fight |
| --- | --- | --- | --- |
| Bloom | Thorn → Venom | +15% → +40% | Poison drains 3 → 6 HP per second for 3 seconds. Spread volleys across targets to poison more squads. |
| Gloam | Moon → Hex | +25% → +50% | The target deals 12% → 24% less attack damage for 2.5 seconds. Focus the most dangerous enemy. |
| Tide | Static → Lightning | +15% → +40% | A bolt jumps to the nearest other enemy within 4.25 tiles for 5 → 10 damage. Look for crowded crossings. |
| Canta | Ember → Fire | +15% → +40% | Troops burn for 5 → 12 damage over 0.5 → 1.2 seconds. Direct hits against castles and occupied sites gain +30% → +60% in total. |

Poison, hexes and burns can follow a retreating squad. Repeated hits refresh the same effect without stacking. Pearl Spring or a level 3 Briar can clear all three.

## Build and publish

Use Node.js with npm. The builds and browser tests here were run with Node 24.

```sh
npm ci
npm run build
```

Open `index.html` for offline solo play. Run `npm run watch` during development to rebuild both editions on changes to the game or art. Refresh the browser to see the result.

- `index.html` also supports LAN matches when served by `npm start`. The default port is 8080. Both devices use the same local network.
- `blog/assets/astra-rts.html` is the standalone blog build. Its HTML includes Three.js, graphics, fonts, sound code and notices. Use this file when updating the game on the blog. The game source, LAN server and node_modules stay in the project.
- The post in `blog/_posts/` links to the game from the yellow play button and the live battle screenshot. Reading the post loads only the pictures. Both `bloom-vs-gloam-battle.webp` and the original `battle-of-dawnford-original.jpg` live in `blog/assets/images/`.
- The old Bloom vs. Gloam and Battle of Dawnford URLs redirect to `astra-rts.html`. The shared Jekyll layout in `blog/_layouts/astra-redirect.html` preserves the private invitation fragment in existing QR codes.
- The Settings link uses a losslessly compressed copy of the blog's favicon in `assets/blog-favicon.png`. It ships inside each HTML file so it still works offline.

For the HTTPS blog edition, open Settings → Play a friend and share the QR with the other players. The host runs the game and must keep the tab open, even after losing a castle. PeerJS signaling and STUN help set up the direct connection after opt-in. There is no TURN relay, so some VPNs, browser privacy settings or networks may block the connection. Refresh every device after updates before creating a new room. The QR is a private invitation.

## Checks and art

Run `npm test` for the simulation and protocol tests. The browser scripts use Chrome via Playwright. Rebuild first so they see your changes.

| Command | Coverage |
| --- | --- |
| `npm run fulltest` | Solo controls, touch play, win and restart |
| `npm run test:picker` | Required start screen, draft choices, mirror matches and bilingual layouts |
| `npm run test:large-picker` | Classic and large choices on solo, host and guest screens |
| `npm run test:camera` | Pan, zoom, minimap, return home, remote rallies and captures |
| `npm run test:maps` | Crossings, discovery, hidden groves, rematches and island dial |
| `npm run test:tip` | One-time grove hint, tapping a marked site and earning income |
| `npm run balance:v3` | Compare faction pairs across all maps and layouts |
| `WAVES=1 npm run balance:units` | Formation counters, equipment, specialist and training comparisons |
| `WAVES=1 npm run balance:elite` | Specialist and champion counterplay, raids and sieges |
| `npm run test:watch` | Deploy a Watch Jelly, inspect it and destroy it on desktop and a phone layout |
| `npm run test:champions` | Pick champions and order river crossings with a mouse or touch |
| `npm run test:density` | High-density phones, adaptive resolution and offscreen drawing in a 40-squad battle |
| `npm run test:factions` | Faction movement, recovery, low-health armor, castle effects, fog, reduced motion and victory crests |
| `npm run test:art` | 24 squad models, equipment, formations and arrow proportions across upgrades |
| `npm run test:heroes` | Switch hero appearances, recruit and revive each hero, compare two clients and check badges, effects and touch controls |
| `npm run test:hero-public` | Play Easy to the end using regular desktop and touch controls on the static build |
| `npm run test:tower-effects` | Check healing, destruction, fog and reduced motion |
| `npm run test:notice` | Confirm desktop notices leave the northern crossing clear |
| `npm run balance:raids` | Replay 324 attacks with and without healing |
| `npm run balance:outposts` | Measure times to break and claim each type of site |
| `LEVELS=0,1,2 npm run balance:towers` | Replay each buyer's match while that player saves the tower cost |
| `npm run balance:skill` | Compare the same six scripted openings across Easy, Normal and Hard |
| `npm run balance:heroes` | Compare hero purchases and levels across maps and matchups |
| `npm run test:touch-orders` | Check targeting, rally navigation, casting and cancellation on emulated tablets and phones |
| `npm run test:touch` | Touch selection, target movement, death, drag, pinch and pan |
| `npm run test:selection` | Switch squads, inspect structures, regroup, capture and attack with all four factions on desktop and mobile |
| `npm run test:sites` | Switch between bridge flags and home without obscuring targets on phone and blog layouts |
| `npm run test:picking` | Compare castle hit areas to the rendered shapes at different upgrade levels and zoom settings |
| `npm run test:crowd` | Both armies at full strength, tap accuracy, markers and tower controls |
| `npm run test:groves` | Grove capture, income and visibility |
| `npm run test:powers` | Bilingual powers, effects, draw, results and rematch |
| `npm run test:power-layout` | Power book, cooldowns and controls across screen sizes |
| `npm run balance:territory` | Compare map control, raids, armor investment and combat progression against Hard |
| `npm run test:camp` | Build and pause a forward camp, route reinforcements and check taps during deployment |
| `npm run test:upgrade` | Capture, construction, research queue, refunds, all four factions and their champions |
| `npm run test:reinforcements` | Rally orders, targeted refunds, troop timers and reset |
| `npm run test:settings` | Language switching, audio controls, QR navigation, preferences, Luce and denied storage |
| `npm run test:groups` | Save, select, replace and remove groups on desktop and touch screens |
| `npm run test:tutorial` | Play the guided mission from setup to victory, replay and return to a normal battle |
| `npm run test:charge` | Check the rendered swings, charge, knockdown and recovery on desktop and phone |
| `npm run test:fullscreen:webkit` | Test tablet-sized touch controls across fullscreen changes in WebKit. Install the test browser once with `npx playwright-core install webkit` |
| `npm run test:fullscreen` | Enter and exit fullscreen in setup and play using an isolated Firefox profile. Set `FIREFOX_BIN` for a custom installation |
| `npm run test:visibility` | Shrouded castles and scouting, including zoom, minimap and mobile |
| `npm run test:layout` | Mobile, embedded and desktop controls |
| `npm run test:blog -- /path/to/blog/_site` | Both screenshots, deferred game loading and both play links on the built Jekyll post |
| `npm run test:published` | Both links on the live site, favicon, localization, Luce, queue and refund |
| `npm run test:rooms` | Full and mixed lobbies on WebRTC, local tabs and LAN |
| `npm run test:gates` | Castle, sword badge and grove taps at all seven free-for-all starts |
| `npm run test:teams` | Solo teams, four human players, bot partners, ally controls, team results and rematch |
| `npm run test:ffa` | Mobile room setup, targeting, spectator controls, final scores and rematch |
| `npm run test:colors` | Faction colors, shroud, Watch Jellies, site ownership and 40 squads across four seats |
| `npm run balance:bots` | Production bots in every two-player matchup and layout at Normal and Hard |
| `npm run balance:teams` | Compare both banks over 384 Echo Basin games across all three difficulties |
| `npm run balance:ffa` | Rotate all distinct lineups and both layouts on Normal and Hard |
| `npm run test:lan` and `npm run test:duel` | Local server and two-player browser flow |
| `npm run test:peer` | Real local WebRTC with isolated signaling. Set MATCHUP=rift to test Starfall Rift or FULL=1 for a siege and rematch on Prism Crossing. |
| `npm run test:firefox` | Firefox pairing guidance in a temporary profile with WebRTC disabled |
| `npm run test:music` and `npm run test:river` | Audio and river motion checks |
| `npm run preview` and `npm run look` | Screenshots and late-game layouts under test-output |
| `npm run test:castles` | Side-by-side 3D comparison of all castle ranks |
| `npm run record:castles` and `npm run record:river` | Construction time-lapse and water preview with ffmpeg. Set `PAIR=tidal` for Tide and Canta |

After changing the troop models or castle geometry, run `npm run art:equipment` and then `npm run build` to update the thumbnails in the forge. Use `npm run test:castles` for a standalone view of every castle rank without moving scouts in the live game.

See [balance tests and release results](BALANCE.md) for the scripted army, siege, solo and duel comparisons.
