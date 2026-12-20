# Bloom vs Gloam releases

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

Local tag `v2.0.0` corresponds to blog commit `894686f9ac848834abd2307ed91a422aac3b56b1`. The web build SHA-256 is `dbce4bbda6e1e33f97a86185121b0578887587e98073b48b9620e603026d69de`.

Two bridge flags and two gold groves fund the battle. Fighting unlocks four permanent choices per match. Attacking squads gain a siege bonus each tier. The old automatic Eclipse damage rule is retired. Total Eclipse is now a Gloam power that temporarily suppresses defensive fire.

The normal play link, blog embed and QR invitations use the current game. V1 remains separately playable. Both players should load the same version before making a fresh room. V2 uses duel protocol 6. A V1 invite opens the V1 page.
