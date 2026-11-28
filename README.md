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

## v3 (round 3 resubmit) — three visual zones + best-score persistence

Gemini's round-3 plan, one feature only: the 1,200 m escape is now three
visual zones, with a toast banner at each crossing and the best score and
escape count persisted in localStorage. Nothing else changed — same distance,
same physics, same 8 hazard hitboxes, same farmer tuning, same controls,
same SFX, same staged ending screens.

- **Zone 1 — Barnyard Gauntlet (0–400 m):** golden straw ground, wooden
  fences along the back of the field.
- **Zone 2 — Pumpkin Creek (400–850 m):** the track becomes wooden bridge
  planks over a blue-dusk creek, pumpkin lanterns glowing along the track
  edges; fireflies double. The crossing banner reads
  "ZONE 2: PUMPKIN CREEK" and stays up 4 s, fading in over 0.3 s.
- **Zone 3 — Deep Autumn Woods (850–1,200 m):** dark mossy forest ground
  with moss clumps, fireflies tripled and denser to the SANCTUARY gate. The
  crossing banner reads "ZONE 3: DEEP AUTUMN WOODS".
- A small zone chip ("ZONE 2 • PUMPKIN CREEK") rides in the HUD under the
  mute/pause buttons, so the zone is always readable mid-run.
- **Best score + escapes:** `gobble_best_score` and `gobble_escapes` in
  localStorage (try/catch, never throws headless). A fresh browser shows the
  v2 autopilot's organic escape, **37,012**, as the BEST badge on the title
  screen and the escaped screen — a run that beats the shown best replaces
  it, and every escape bumps the count (the badge also shows best distance
  and escape count once they exist).

### v3 verification (headless Chromium, 2026-11-28; log `turkey-v3-playtest.log`)

PLAYTEST PASS, all in one run: title shows seeded BEST 37,012 (2,763 gold
pixels probed in the badge rect); jump maxZ 121, slide, lane 0→1, pause/resume,
score growing; zone-3 banner probed live mid-run (7,227 gold pixels);
CAUGHT organically with no input (169 m, score 2,279); ESCAPED organically
via the autopilot — 1,200 m in 40.9 s, lives 3, score 36,024, corn 14, dodged
36, multiplier x3.0 — with zone crossings logged at exactly 400 m and 850 m;
localStorage `gobble_escapes` = "1" after the escape (the stored best stays
unset until a run beats the 37,012 seed, by design); BEST badge on the
escaped screen probed (7,988 gold pixels); the `?shot=play` staging shows
the zone-2 banner at full strength (bannerT 3.57, 6,705 gold pixels) — the
staging waits 25 steps past the crossing so the 0.3 s fade-in completes,
after the play-test caught it staging nearly transparent. 0 console/page
errors, 0 external requests (54 requests, all localhost).

Screenshots re-taken (1280×720 JPEG q85, all under 256 KiB):
`1-start.jpg` 86,115 B · `2-action.jpg` 99,559 B (zone-2 banner mid-crossing)
· `3-caught.jpg` 72,230 B · `4-escaped.jpg` 84,248 B.

## Files

- `game/index.html` — the page; `game/src/` — config, random, audio, input, world, render, shots, main
- `main.ts` — hands game/ + screenshots/ to /output with a dossier (vendored `vendor/makefun-game.ts`)
- `shots.json` — the four staged screenshot scenes
