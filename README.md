# Gobble Run — The Great Turkey Escape

Tilly the turkey is on the Thanksgiving menu, and Farmer Bram is coming with his
dinner net. Run the farm lanes, dodge the roaring oven, the tractors and the
fences, grab corn to pull away from the farmer, and reach the pine forest 1,200
metres away — about a 40-second sprint — before he catches you. Dusk falls as
you run; by the last stretch it is night, with fireflies over the field and the
pines closing in along the horizon.

## How to play

- **← / → or A / D** — change lane
- **↑ / W / Space or tap** — jump (clears pumpkins, hay bales and mud)
- **↓ / S or swipe down** — duck / slide (slips under clotheslines and low branches)
- **Swipe** — left / right lane, up jump, down duck
- **Enter** — also starts / restarts
- **P or Esc** — pause, **M** — mute, on-screen buttons too

Three hearts. A major hit (hay bale, clothesline, branch) costs one heart and
lets the farmer close in 9 m; a stumble through mud or a pumpkin only pulls him
5 m closer. A fence, a tractor or the oven ends the run on the spot. Corn
(+1.5 m each) and clean dodges build a score multiplier up to x3; a Turbo
Feather sprints and magnetises nearby corn. Lose all your hearts — or let the
gap close to zero — and you are Thanksgiving dinner. Reach 1,200 m and you escape.

## Screenshots

Staged deterministically from the real game (`?shot=…&seed=7`):

1. `1-start.jpg` — title screen: the idle turkey, control badges, PLAY button
2. `2-action.jpg` — mid-run chase: Tilly, the farmer closing in, hazards ahead, full HUD
3. `3-caught.jpg` — the caught end screen: spotlight vignette, the net, dizzy stars
4. `4-escaped.jpg` — the escaped end screen: sanctuary sign, feather burst, final rank

## Tech

- Vanilla JS canvas, static files only, zero network requests; all art is drawn
  in code and all sound is synthesised with WebAudio (gobble, whoosh, corn
  chime, stumble squawk, Turbo arpeggio, victory fanfare, banjo amble).
- The play-test driver (`turkey-playtest.mjs` in the workspace) checks the real
  game in headless Chromium: title, lane/jump/duck/pause, an organic CAUGHT
  with no input, and an organic ESCAPED driven by the autopilot — no debug
  forcing — plus all four screenshots under the 256 KiB cap.

## v2 (round 2 resubmit)

Gemini's round-2 review: a pursuer that visibly closes in (farmer silhouette
along the bottom edge, driven by farmerProximity), an Escape Progress HUD
(gauge + corn counter + multiplier + best-distance tick), jump and duck as
separate moves, four hazard families with clear silhouettes, staged Start /
Action / Caught / Escaped screens, procedural WebAudio SFX, and an escape
distance tuned so a clean run wins in about 40 seconds.

The autopilot (game/src/shots.js) starts a jump or a slide 420 px out, so a
jump peaks right as a low hazard arrives; fatal hazards (fence, tractor, oven)
can only be beaten by changing lane. The organic escape is proven by the
play-test's `runPilot` run, not by any debug forcing.

## Files

- `game/index.html` — the page; `game/src/` — config, random, audio, input, world, render, shots, main
- `main.ts` — hands game/ + screenshots/ to /output with a dossier (vendored `vendor/makefun-game.ts`)
- `shots.json` — the four staged screenshot scenes
