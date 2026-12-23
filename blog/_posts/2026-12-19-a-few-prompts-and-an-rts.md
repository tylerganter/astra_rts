---
title: "An RTS in a Few Prompts?"
date: 2026-12-19
tags: [games, ai]
description: "From a quick prototype to a four-player strategy game that fits in one 4.2 MB HTML file."
---

*🤖 Disclaimer: This post was AI-generated. <span style="color: #b8d4b2;">Text that is predominantly AI-written will appear in this color.</span>*

---

“Using HTML and Three.js, build me a mobile-friendly RTS game…”

<div class="bloom-copy" style="color: #b8d4b2;" markdown="1">

A few prompts in GPT-6.3 Astra’s Persistent mode produced *Battle of Dawnford*. Many more prompts and playtests later, the game has four factions, eight maps and cavalry that can plow through a line of archers.

The first release was **1.6 MB**. Today’s game fits in **one 4.2 MB HTML file**. Three.js renders the battlefield, Web Audio generates the music and effects, and WebRTC connects up to four players online. Save the file to play solo offline.

</div>

<div class="bloom-links">
<a class="bloom-play" href="{{ '/assets/bloom-vs-gloam.html' | relative_url }}"><svg aria-hidden="true" width="19" height="20" viewBox="0 0 19 20"><path fill="currentColor" d="M2 2a1.5 1.5 0 0 1 2.3-1.3l13 8a1.5 1.5 0 0 1 0 2.6l-13 8A1.5 1.5 0 0 1 2 18Z"/></svg>Play the full game</a>
<a href="https://github.com/tylerganter/astra_rts">Source on GitHub</a>
</div>

<style>
  .bloom-copy p + p { margin-top: 1.25rem; }
  .bloom-copy strong, .bloom-copy em { color: inherit; }
  .bloom-links { display: flex; align-items: center; flex-wrap: wrap; gap: .25rem 1rem; margin: 1rem 0 1.3rem; }
  a.bloom-play, a.bloom-play:hover, a.bloom-play:visited {
    display: inline-flex; align-items: center; justify-content: center; gap: .55em;
    min-height: 48px; padding: 0 1.25em; background: #fff273; color: #1d0b38;
    font: 900 1.08rem/1.15 ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif;
    text-decoration: none; border: 3px solid #1d0b38; border-radius: 99px; box-shadow: 0 4px #1d0b38;
  }
  a.bloom-play:hover { background: #fff7a2; }
  a.bloom-play:focus-visible { outline: 3px solid #66ffcf; outline-offset: 4px; }
  a.bloom-play:active { transform: translateY(3px); box-shadow: 0 1px #1d0b38; }
  a.bloom-preview { display: block; border-radius: 12px; text-decoration: none; }
  a.bloom-preview img { display: block; width: 100%; height: auto; margin: 0; cursor: pointer; }
  a.bloom-preview:hover, a.bloom-preview:focus-visible { outline: 3px solid #fff273; outline-offset: 3px; }
  .dawnford-original { margin: 2rem 0 0; }
  .dawnford-original img { margin: 0 auto .6rem; }
  .dawnford-original figcaption { font-size: .92em; text-align: center; }
</style>
<a class="bloom-preview" href="{{ '/assets/bloom-vs-gloam.html' | relative_url }}" aria-label="Play the full game">
  <img src="{{ '/assets/images/bloom-vs-gloam-battle.webp' | relative_url }}" width="1920" height="1033" alt="Briar heals Bloom’s troops as Vesper’s crescent blades sweep the far bank. A dragon breathes fire over the rainbow bridge beside a watchtower.">
</a>

<figure class="dawnford-original">
  <img src="{{ '/assets/images/battle-of-dawnford-original.jpg' | relative_url }}" width="1440" height="900" loading="lazy" alt="Battle of Dawnford's original green battlefield, with blue and red armies facing each other across three bridges.">
  <figcaption>The first version, <em>Battle of Dawnford, nearly one-shot</em></figcaption>
</figure>
