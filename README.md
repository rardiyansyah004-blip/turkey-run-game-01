# Gobble Run — The Great Turkey Escape

Tilly the turkey is on the Thanksgiving menu, and Farmer Bram is coming with his
dinner net. Run the farm lanes, dodge the roaring oven, the spinning carving
knife, the hay bales and the fences, grab corn to pull away from the farmer, and
reach the pine forest 1,500 metres away before he catches you. Dusk falls as you
run; by the last stretch it is night, with fireflies over the field.

## How to play

- **↑ / ↓ or W / S** — change lane
- **Space or click / tap** — jump (clears knives and fences, never the oven or a hay bale)
- **← / → or A / D** — shuffle forwards and back
- **P or Esc** — pause, **M** — mute, on-screen buttons too

Three hearts. A hit costs one and lets the farmer close in 9 m; he also creeps
0.06 m closer every second, so corn (+1.5 m each) is the only way to stay ahead.
Lose all your hearts — or let the gap close to zero — and you are Thanksgiving
dinner. Reach 1,500 m and you escape.

## Screenshots

Staged deterministically from the real game (`?shot=…&seed=7`):

1. `1-play.jpg` — mid-run: Tilly, the farmer behind, knives ahead, corn, full HUD
2. `2-start.jpg` — title screen
3. `3-escaped.jpg` — the escaped end screen, at night in the forest
4. `4-night.jpg` — the night stretch, fireflies out, hay bale and knife ahead

## Tech

Vanilla HTML5 canvas + ES modules, zero network requests, all art drawn in code,
all sound synthesised with WebAudio (gobbles, corn chirps, a plucked tune that
quickens as the run gets faster). No libraries. Serve with `node serve.ts`
and open http://localhost:8080.

## Play-tested (headless Chromium, 27 Nov 2026)

- Title → Space starts; distance and score grow; lane up/down and jump verified
- Pause/resume with P; mute with M; restart from the caught screen with Space
- Doing nothing ends the run CAUGHT organically (3 hits, gap 26 → 0, 149 m)
- Forced ESCAPED end screen verified; 0 external requests; 0 console/page errors
- `main.ts` builds `/output` with a byte-identical dossier on rebuild (443,429 B);
  game/ is 9 files, 65,725 B; index.html 1,122 B; screenshots 1280×720, ≤ 85 KiB

## Files

- `game/index.html` — the page; `game/src/` — config, random, audio, input, world, render, shots, main
- `main.ts` — hands game/ + screenshots/ to /output with a dossier (vendored `vendor/makefun-game.ts`)
- `shots.json` — the four staged screenshot scenes
