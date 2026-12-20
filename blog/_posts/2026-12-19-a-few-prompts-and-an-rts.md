---
title: "A Few Prompts and an RTS"
date: 2026-12-19
tags: [games, ai]
description: "I tried GPT-6.3 Astra in Persistent mode. Here’s the strategy game the agents built."
---

I gave a few agents a handful of short prompts, mostly to test GPT-6.3 Astra in Persistent mode. This is the game they built.

<div class="bloom-links">
<a class="bloom-play" href="{{ '/assets/bloom-vs-gloam.html' | relative_url }}"><svg aria-hidden="true" width="19" height="20" viewBox="0 0 19 20"><path fill="currentColor" d="M2 2a1.5 1.5 0 0 1 2.3-1.3l13 8a1.5 1.5 0 0 1 0 2.6l-13 8A1.5 1.5 0 0 1 2 18Z"/></svg>Play the full game</a>
<a class="bloom-v2" href="{{ '/assets/bloom-vs-gloam-v2.html' | relative_url }}">Play V2</a>
<a class="bloom-classic" href="{{ '/assets/bloom-vs-gloam-v1.html' | relative_url }}">Play V1</a>
</div>

<style>
  .bloom-links { display: flex; align-items: center; flex-wrap: wrap; gap: .25rem 1rem; margin: 1rem 0 1.3rem; }
  a.bloom-v2, a.bloom-classic { display: inline-flex; align-items: center; min-height: 44px; font-size: .94rem; }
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
  <img src="{{ '/assets/images/bloom-vs-gloam-battle.webp' | relative_url }}" width="1920" height="1033" alt="A Sun dragon breathes fire over the rainbow bridge as Bloom and Gloam clash beneath a falling meteor.">
</a>

<figure class="dawnford-original">
  <img src="{{ '/assets/images/battle-of-dawnford-original.jpg' | relative_url }}" width="1440" height="900" loading="lazy" alt="Battle of Dawnford's original green battlefield, with blue and red armies facing each other across three bridges.">
  <figcaption>The first version, <em>Battle of Dawnford, nearly one-shot</em></figcaption>
</figure>
