# AI is getting ridiculous!

[Play the published game](https://tylerganter.com/blog/assets/bloom-vs-gloam.html) · [Read the post and see the original](https://tylerganter.com/blog/2026/12/19/a-few-prompts-and-an-rts/)

A Three.js skirmish between Bloom and Gloam. Destroy the other castle to win. Solo play starts with your first order, recruitment or spell. Change sides or choose Easy, Normal or Hard under Settings → New battle.

## Play

- Tap a squad and then tap the ground or a visible enemy. Double-tap for squads of the same type. Hold a squad to add or remove it on touch screens. On desktop, drag a selection box or Shift-click.
- Switch directly to another squad. Tap your castle, flag or watchtower to open its controls without changing the selected squads or their orders. To regroup, right-click your castle or drag a selected squad onto it. Do the same on a friendly post to send reinforcements there.
- On a phone, drag a selected soldier or badge to preview a move, attack or capture. Release to give the order, or slide back to cancel. Drag open ground to pan when zoomed in.
- Use the portraits to train squads. Hover or press and hold to inspect a unit. Tap the squad count to set a rally point or refund a recruit before it deploys.
- Swords counter pikes, pikes stop cavalry and cavalry trample swords. Protect archers behind the line. Bloom adds a healing toad and a Sun dragon. Gloam adds a Sporeling and a Moon moth.
- Hold a bridge flag unopposed for three seconds to gain a little sight and one extra gold per second. Tap your flag to buy an optional watchtower. An enemy can dismantle it by holding the bridge alone for five seconds.
- Upgrades take time and share one research slot. The training queue keeps running separately. The first castle expansion unlocks your flying beast, and both levels improve sight, health and defensive fire. Troops change equipment as soon as research finishes.
- The gear opens Settings. Choose English or Italiano, change sound and music, read the field guide or open a QR invite. Tyler’s blog opens in a new tab. Solo battles pause in menus. A friend duel continues while you use a menu. Music is opt-in and the browser saves your preferences when storage is available.
- The enemy castle and its defenders disappear beyond your sight. Swordsmen can scout the other bank. The attack command can still send squads toward the castle through the fog.
- Idle squads under fire pursue nearby shooters, try to dismantle hostile towers and evade fliers they can't hit. Hold keeps a squad on its spot. Archers need to enter castle bolt range to attack the walls.
- The Eclipse starts at 3:00. Each squad lost after that costs its side 80 castle HP if its castle is damaged. An untouched castle is safe until it gets hit. Tap the clock to check the rule. Both castles falling in the same combat step is a draw.
- The paw print in Settings reveals a local option to let Luce roam. She appears only within sight. She has no effect on combat, scouting, flags or other players.

| Shortcut | Action |
| --- | --- |
| 1–6 | Recruit in portrait order |
| A / F / H | Select all, attack the enemy castle, hold position |
| U / R | Upgrades, place a rally point |
| Q / E | Meteor, heal |
| Arrow keys / Alt-drag | Pan while zoomed |
| Mouse wheel / pinch | Zoom |
| Escape / Space | Cancel, open Settings |

## Build and publish

Use Node.js with npm. The builds and browser tests here were run with Node 24.

```sh
npm ci
npm run build
```

Open `index.html` for offline solo play. Run `npm run watch` during development to rebuild both editions on changes to the game or art. Refresh the browser to see the result.

- `index.html` also supports LAN duels when served by `npm start`. The default port is 8080. Both devices use the same local network.
- `blog/assets/bloom-vs-gloam.html` is the standalone blog build. Its HTML includes Three.js, graphics, fonts, sound code and notices. Use this file when updating the game on the blog. The game source, LAN server and node_modules stay in the project.
- The post in `blog/_posts/` embeds that file and links to it from the yellow play button. All button styling lives in the post. The original screenshot is in `blog/assets/images/`. The old asset redirects existing links. Keep those paths intact when replacing only the game.
- The Settings link uses a losslessly compressed copy of the blog's favicon in `assets/blog-favicon.png`. It ships inside each HTML file so it still works offline.

For the HTTPS blog edition, open Settings → Play a friend and share the QR with the other player. The host runs the game. PeerJS signaling and STUN help set up the direct connection after opt-in. There is no TURN relay, so some VPNs, browser privacy settings or networks may block the connection. Refresh both devices after updates before creating a new room. The QR is a private invitation.

## Checks and art

Run `npm test` for the simulation and protocol tests. The browser scripts use Chrome via Playwright. Rebuild first so they see your changes.

| Command | Coverage |
| --- | --- |
| `npm run fulltest` | Solo controls, touch play, win and restart |
| `npm run test:touch` | Touch selection, target movement, death, drag, pinch and pan |
| `npm run test:selection` | Switch squads, inspect structures, regroup, capture and attack with both factions on desktop and mobile |
| `npm run test:sites` | Switch between bridge flags and home without obscuring targets on phone and blog layouts |
| `npm run test:picking` | Compare castle hit areas to the rendered shapes at different upgrade levels and zoom settings |
| `npm run test:crowd` | Both armies at full strength, tap accuracy, markers and tower controls |
| `npm run test:eclipse` | Bilingual warning, damage rule, draw, results and rematch |
| `npm run test:upgrade` | Capture, construction, paid research, both factions and flying beasts |
| `npm run test:reinforcements` | Rally orders, targeted refunds, troop timers and reset |
| `npm run test:settings` | Language switching, audio controls, QR navigation, preferences, Luce and denied storage |
| `npm run test:visibility` | Shrouded castles and scouting, including zoom, minimap and mobile |
| `npm run test:layout` | Mobile, embedded and desktop controls |
| `npm run test:blog -- /path/to/blog/_site` | The built Jekyll post, iframe, original screenshot and game |
| `npm run test:published` | Both links on the live site, favicon, localization, Luce, queue and refund |
| `npm run test:lan` and `npm run test:duel` | Local server and two-player browser flow |
| `npm run test:peer` | Real local WebRTC with isolated signaling. Set FULL=1 to play a siege and rematch. |
| `npm run test:firefox` | Firefox pairing guidance in a temporary profile with WebRTC disabled |
| `npm run test:music` and `npm run test:river` | Audio and river motion checks |
| `npm run preview` and `npm run look` | Screenshots and late-game layouts under test-output |
| `npm run test:castles` | Side-by-side 3D comparison of all castle ranks |
| `npm run record:castles` and `npm run record:river` | Time-lapse of both builds and water preview using ffmpeg |

After changing the troop models or castle geometry, run `npm run art:equipment` and then `npm run build` to update the thumbnails in the forge. Use `npm run test:castles` for a standalone view of every castle rank without moving scouts in the live game.

See [balance tests and release results](BALANCE.md) for the scripted army, siege, solo and duel comparisons.
