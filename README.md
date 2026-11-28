# Super Merlin RPG — Valley of Whiskers

**Play it:** https://jeffehobbs.github.io/super-merlin-rpg/

A delightful, colorful SNES-style turn-based RPG about a small band of companions
defending their valley against the cats and other animals who have taken it over.

**Good guys:** Merlin (a small black-lab/hound mix with big eyes and big floppy ears),
Millie (a black Belgian Shepherd with a pointy face), and Ruthie (a friendly black cat
with white spots).
**Bad guys:** cats and other animals — Tabby Cat, Rogue Black Cat, Whisker Rat,
Bog Frog, Hooded Owl, Rabid Boar — and the boss, **The Blackfang Catlord**.

## Run it

**Play it online:** https://jeffehobbs.github.io/super-merlin-rpg/

The game is a self-contained static site — no build step, no dependencies.

```sh
cd ~/Scripts/super-mario-rpg
python3 -m http.server 8734
# then open http://127.0.0.1:8734/index.html
```

It also works by just opening `index.html` directly (`file://`).

## How to play

**Overworld** — walk around the Valley of Whiskers. Grass tiles can trigger a
battle. Head to the castle gate (north, up the path at the top of the map) —
stepping on it starts the boss battle.

**Battle** — turn-based. Your turn: pick an action per party member
(ATTACK / MAGIC / ITEM / GUARD / RUN). Party members gain XP and level up after victories.
Defeating the boss ends the game with a "VALLEY SAVED!" ending; losing the
party shows a game-over screen.

### Controls

| Input | Action |
| ----- | -------- |
| Arrow keys / WASD | Move (overworld) / navigate menu (battle) |
| Enter / Space | Confirm |
| Escape / Backspace / X | Cancel |
| M | Mute |
| R | Restart |
| P | Pause |

On touch devices an on-screen d-pad and A/B buttons appear automatically
(or force it on with `?touch` in the URL).

## Screenshots

- Title screen with the starry night sky
- Overworld with HUD (coins + battles won)
- Turn-based battle arena (stars, crescent moon, party panel, menu)
- Victory / ending / game-over screens

## Project layout

```
index.html        — page shell, loads scripts (with ?v= cache-busters), inline SVG favicon
style.css         — SNES cabinet look: CRT-ish frame, scanlines, pixel font
src/
  audio.js        — Web Audio API chiptune SFX + music (stepwise sequencer)
  sprites.js      — procedural pixel-art sprites (dogs, cats, frog, rat, owl, boar, boss)
  data.js         — party, enemies, boss, items, tile map, intro dialogue
  overworld.js    — tile map rendering, camera, movement, encounter triggers
  battle.js       — turn-based battle engine + arena renderer
  game.js         — state machine, input, screens (title/dialog/overworld/battle/ending/gameover)
  touch.js        — on-screen d-pad / A-B / mute controls (mobile)
  main.js         — entry point
dev/
  bump-version.sh — stamps ?v=<timestamp> onto every local asset for cache-busting
```

## Design notes

- Rendered at 256×224 (SNES native resolution) and CSS-scaled up with
  `image-rendering: pixelated`.
- All art is procedural pixel art drawn with integer-rect helpers and cached in a
  `Map`, so there are zero image files to load.
- Sound effects and background music are generated with Web Audio oscillators and
  a noise buffer — no audio files.
- Best run (coins / battles) is saved to `localStorage`.
- No external runtime dependencies; the page loads the Google Fonts stylesheet
  (Press Start 2P), which degrades gracefully to monospace offline.

## Development

After editing any `src/*.js` or `style.css`, bump the asset versions in
`index.html` (the browser caches aggressively); run:

```sh
dev/bump-version.sh
```

Then hard-reload the page.
