# Bloom vs Gloam releases

## V3.1.0 · Battle setup and a static preview

Choose a map, faction, opponent and difficulty, then press **Start battle**. The clock waits for your first order. **Play a friend** brings your choices into the lobby. An invite still opens the join screen directly.

The [post](https://tylerganter.com/blog/2026/12/19/a-few-prompts-and-an-rts/) links to the [full game](https://tylerganter.com/blog/assets/bloom-vs-gloam.html) through the yellow button and a 1920 × 1033 screenshot. The screenshot at `assets/images/bloom-vs-gloam-battle.webp` shows Bloom and Gloam at 05:30 on Prism Crossing. Scripted orders drove both armies in a V3.0.2 match.

| Source tag | Local game commit | Blog commit on main |
| --- | --- | --- |
| v3.1.0 | `9b9e21b4e7e5bf18a91cd40ed9141e77e6ccdddb` | `9a240abe71acb7d877cbb00209405be367a24b80` |

The published HTML has SHA-256 `8b5a886b5ba1ca96dce88f21d343f4c34c10ee61db1425ba37cb12aee45062d9`.

To restore V3.0.2 and its embedded game, check for later edits and restore both `assets/bloom-vs-gloam.html` and `_posts/2026-12-19-a-few-prompts-and-an-rts.md` from blog commit `0bf0aa5123106087b379f825b2b5159c764f9247`. To keep the screenshot, restore only the HTML file. The local tags `v3` and `v3.0.2` still identify that release.

## V3 · Four armies and three maps

[Play V3](https://tylerganter.com/blog/assets/bloom-vs-gloam.html) · [Play V2](https://tylerganter.com/blog/assets/bloom-vs-gloam-v2.html) · [Play V1](https://tylerganter.com/blog/assets/bloom-vs-gloam-v1.html) · [Blog post](https://tylerganter.com/blog/2026/12/19/a-few-prompts-and-an-rts/)

In V3.0.x, choose **Map & faction** before the first order, or **Settings → New battle** later. Bloom, Gloam, Tide and Cinder each have six units and four signature powers. All six sites open neutral, including the nearest grove. Search the amber mushrooms for two hidden groves. Armor leaves archers at 158 HP. See the [field guide](README.md) and [scouting results](BALANCE.md).

| Release | Local game commit | Blog commit on main |
| --- | --- | --- |
| v3.0.0 | `44b1dbd87f8674ee9b90743f27342c661ae93e9c` | `f46e222ce18c3f96c59aa84d4d5f482f78138a4a` |
| v3.0.1 | `ec124441d5f9a4deab87f8d6c7092315ab00b888` | `b95fcd73fb6bd6d663871753dce9466ba028913a` |
| v3.0.2 / v3 | `3ef385b359dce7cb6d2daf2151884c0a4e71aa09` | `0bf0aa5123106087b379f825b2b5159c764f9247` |

V3.0.1 rotates clearings on Prism Crossing and Split Falls, adjusts the four armies, and fits the setup screen into small blog embeds. V3.0.2 adds a first-capture hint for solo players, changes Normal and Hard patrol routes and timing, and gives Cinder hammer strikes their own stun feedback. The published V3.0.2 HTML has SHA-256 `c23bea3943bb4d35d163cf56465e54ae6778847b023bbc3593eec06f5888cdfc`.

The blog serves a single HTML game file. The local `index.html` uses the LAN server. For V3 duels both players should load the same build and make a new invite. The host sets the map and both players can pick their own faction, including a mirror match. V3 uses protocol 8.

## V2 rollback point

The local tag `v2` points to `58d0a7b933908812c082baba2df814e40fb2ba0c` (V2.0.1). Blog commit `7dfd38e7ebd3ae8270cee4fc41da5951368a5e22` preserved a byte-for-byte copy of the prior public game at `assets/bloom-vs-gloam-v2.html`. Both archives stay outside the build targets.

To restore V2 on the blog, check for edits to the game and post first. If the post has changed since V3, restore just the game file and update the play links separately. For a smaller rollback to either V3 patch, use its blog commit from the table and restore only the game file.

```sh
cd ~/code/tylerganter/blog
git status --short
git restore --source=dcb5f5d5575a896aa12479bc9662f44dc91a88e9 -- assets/bloom-vs-gloam.html _posts/2026-12-19-a-few-prompts-and-an-rts.md
cmp assets/bloom-vs-gloam.html assets/bloom-vs-gloam-v2.html
bundle exec jekyll build
git commit -m "Restore Bloom vs Gloam V2" -- assets/bloom-vs-gloam.html _posts/2026-12-19-a-few-prompts-and-an-rts.md
git push origin main
```

## V1 rollback point

[Play V1](https://tylerganter.com/blog/assets/bloom-vs-gloam-v1.html) · [Play the current game](https://tylerganter.com/blog/assets/bloom-vs-gloam.html)

- The local game repository tag `v1` points to `5467e7026c1f6761162b277d8fc2c64961bc1021`. This is the original source, art, tests and both built editions.
- Blog commit `34edd6b947598085423da655c77945ab35317abb` is the last published version before this work. Commit `17cb13161594eba11265ebe54cf2e1ca8a49abc5` preserves an identical copy as `assets/bloom-vs-gloam-v1.html`. The build script never writes to the archive.
- V1 web SHA-256 is `a51af22a75fe5f038bbfd54fc8a569990f6850e2eae6bfbb1a55e17155d72b23`. The offline/LAN build has a different transport and hash.

To compare the original code without disturbing local edits, run this from the game repository.

```sh
git worktree add --detach ../bfme-game-v1 v1
```

To put V1 back on the blog, first check the blog tree for changes. These commands restore the game and the short post from the archived version. They leave the rest of the site and its history intact. If the post has been edited since the V2 release, restore only the asset and adjust its version link separately.

```sh
cd ~/code/tylerganter/blog
git status --short
git restore --source=17cb13161594eba11265ebe54cf2e1ca8a49abc5 -- assets/bloom-vs-gloam.html _posts/2026-12-19-a-few-prompts-and-an-rts.md
cmp assets/bloom-vs-gloam.html assets/bloom-vs-gloam-v1.html
bundle exec jekyll build
git commit -m "Restore Bloom vs Gloam V1" -- assets/bloom-vs-gloam.html _posts/2026-12-19-a-few-prompts-and-an-rts.md
git push origin main
```

## V2.0.0

Local tag `v2.0.0` points to `5f9dfa9ac9b80b1f18fa4cc80a577698cafd7dc1` and corresponds to blog commit `894686f9ac848834abd2307ed91a422aac3b56b1`. The web build SHA-256 is `dbce4bbda6e1e33f97a86185121b0578887587e98073b48b9620e603026d69de`.

Two bridge flags and two gold groves fund the battle. Fighting unlocks four permanent choices per match. Attacking squads gain a siege bonus each tier. The old automatic Eclipse damage rule is retired. Total Eclipse is now a Gloam power that temporarily suppresses defensive fire.

The normal play link, blog embed and QR invitations use the current game. V1 remains separately playable. Both players should load the same version before making a fresh room. V2 uses duel protocol 6. A V1 invite opens the V1 page.

## V2.0.1

Local tag `v2.0.1` matches blog commit `dcb5f5d5575a896aa12479bc9662f44dc91a88e9`. The web build SHA-256 is `bd2d67df8218d050db687ab4233bc01eb490dca5a109dd06e4fba915091f6fea`.

This release adds **Defend here**, an income breakdown, opening hints and a clearer attack command. It also adjusts Healing Grove and the Easy bot's fortifications and wave timing. The [balance report](BALANCE.md) includes reproducible comparisons. To undo only this patch in the blog repository, use the same restore procedure above with source `894686f9ac848834abd2307ed91a422aac3b56b1` and only `assets/bloom-vs-gloam.html`. Compare the restored asset with the V2.0.0 hash.
