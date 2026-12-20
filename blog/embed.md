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
  .bloom-game { display: block; width: 100%; height: clamp(420px, 80svh, 820px); border: 0; border-radius: 12px; scroll-margin-top: 74px; }
  @media (min-width: 640px) { .bloom-game { height: auto; aspect-ratio: 3 / 2; } }
  @media (orientation: landscape) and (max-height: 500px) {
    body:has(.bloom-game) .site-header { position: relative; }
    .bloom-game { height: calc(100svh - 24px); aspect-ratio: auto; scroll-margin-top: 0; }
  }
</style>
<iframe
  class="bloom-game"
  src="{{ '/assets/bloom-vs-gloam.html' | relative_url }}"
  title="AI is getting ridiculous! A fantasy strategy game"
  width="720"
  height="480"
  loading="lazy"
></iframe>
