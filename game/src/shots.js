// The screenshot scenes behind ?shot=start|play|stampede|caught|escaped. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot (change lane away from a hazard ahead, jump a low one, duck a
// high one, grab corn when it is in reach), so the frame is what a short game
// really looks like and the same seed always gives the same frame. The caught
// scene plays with NO input at all: the turkey never moves, so the farm catches
// it for real, exactly as the play-test's organic caught run proves — the
// autopilot used to stage it survived and escaped instead, which staged a live
// run behind the caught panel. The play scene stops the moment the turkey
// crosses into Pumpkin Creek, so the zone banner is fresh in the frame and the
// bridge planks and lanterns read; it retries once with a longer look-ahead if
// the pilot dies, and a cover shot must show the run in play, never a
// game-over screen by accident — and the farmer is pulled close for the frame,
// so the chase reads. The escaped scene is staged at night: the forest is
// reached after dusk, and the win screen reads best against the dark pines
// and fireflies.
//
// runPilot is the same autopilot driven synchronously by the play-test: it
// proves, with the real rules and real collisions, that a clean run reaches the
// forest ESCAPED without any debug forcing.
//
// v3: the staged scenes show the seeded best (37,012, the v2 autopilot's
// organic escape) wherever the game shows BEST, so the title and escaped shots
// carry the gold BEST badge a returning player sees.
//
// v4: the play shot is now staged at a live close shave — the pilot keeps
// driving past the creek crossing until a "CLOSE SHAVE! +N" text is on screen
// with Turbo charging or running, so the frame shows Pumpkin Creek with the
// close-shave moment in progress (capped at 800 m so it never drifts into
// zone 3). The third shot is the new stampede shot: the pilot drives to
// 870 m with the Harvest Stampede active and a fresh warning telegraph on
// screen, so the frame shows Deep Woods under the farmer's headlights. The
// escaped shot stages the Sanctuary Scorecard at S-Rank (43,200, 15 close
// shaves, 5 Turbos granted). runPilot returns the v4 counters too — close
// shaves, max multiplier, Turbo charge/grants, the Stampede log, and the rank
// medal — so the play-test can assert the new modules fired on a clean run.

import { BANNER_SECONDS, BEST_SEED, ESCAPE_DISTANCE, FARMER, STEP, ZONES, rankMedal } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_CAUGHT, SCREEN_ESCAPED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 20;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;
/** How far ahead, in seconds, the autopilot checks each way it could move. */
const HORIZON_PLAY = 0.9;
const HORIZON_SAFE = 1.5;
/** How far ahead, in pixels, the pilot starts a jump or a slide. A jump begun
 *  here peaks right as the hazard arrives; a slide begun here still covers it. */
const MOVE_TRIGGER_PX = 420;

/** Would the turkey be hit `t` seconds from now in `lane`? A hazard the turkey
 *  can clear (jumped, ducked) is only dangerous when no move is under way. */
function dangerAt(state, lane, t, airborne, sliding) {
  const p = state.player;
  const speedPx = state.speed * 60;
  for (const hz of state.hazards) {
    const hx = hz.x - speedPx * t;
    if (hx < p.x - 90 || hx > p.x + 90) continue;
    if (Math.abs(hz.y - (470 + lane * 90)) > 46) continue;
    if (hz.cat === 'low' || hz.cat === 'ground') {
      if (!airborne) return true;
    } else if (hz.cat === 'high') {
      if (!sliding) return true;
    } else {
      // Full-Lane: only another lane saves the turkey.
      return true;
    }
  }
  return false;
}

/** Pick the safest lane, preferring the one with corn in reach; jump a low
 *  hazard or duck a high one right in front of us in our lane. */
function autopilot(state, horizon) {
  const p = state.player;
  const airborne = p.z > 0;
  const sliding = p.slideT >= 0;
  let bestLane = p.laneTarget;
  let bestScore = -Infinity;
  for (let lane = 0; lane < 3; lane += 1) {
    let score = -Math.abs(lane - p.laneTarget) * 2;
    for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
      if (dangerAt(state, lane, t, airborne, sliding)) {
        score -= 100 * (1 - t / horizon);
        break;
      }
    }
    for (const pk of state.pickups) {
      if (pk.lane === lane && pk.x > p.x && pk.x < p.x + 420) score += 6;
    }
    if (score > bestScore) {
      bestScore = score;
      bestLane = lane;
    }
  }
  // Jump a low or ground hazard, duck a high one, right in front of us.
  let jump = false;
  let slide = false;
  for (const hz of state.hazards) {
    if (hz.lane !== p.laneTarget || hz.x <= p.x || hz.x >= p.x + MOVE_TRIGGER_PX) continue;
    if ((hz.cat === 'low' || hz.cat === 'ground') && !airborne && !sliding) jump = true;
    if (hz.cat === 'high' && !airborne && !sliding) slide = true;
  }
  return { left: bestLane < p.laneTarget, right: bestLane > p.laneTarget, jump, slide };
}

function runFor(world, seconds, horizon) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    const cmd = autopilot(world.state, horizon);
    if (world.step(STEP, cmd, false) & EVENT_OVER) break;
  }
  return world.state.over;
}

/**
 * Drive the pilot forward until the turkey crosses into Pumpkin Creek (zone 2)
 * and the crossing banner is fresh — then stop, so the staged frame shows the
 * banner over the bridge. Returns the run's end, if it ended first. Caps at
 * 40 s of game time: the creek is crossed at about 18 s.
 * Defensive re-arm: if the banner has already faded by the time the loop
 * notices the crossing (a slow frame can eat the whole 4 s), light it again
 * so the staged frame always shows it.
 * Fade-in settle: the banner fades in over 0.3 s, so stopping on the very
 * first frame of the crossing would stage it nearly transparent (the v3
 * play-test caught exactly that: 0 gold pixels at bannerT 3.98). After the
 * crossing, the pilot keeps driving for 25 steps (~0.42 s) so the banner is
 * at full strength when the frame is taken — still well inside its 4 s life.
 */
function runUntilZone2(world, horizon) {
  for (let i = 0; i < 40 / STEP; i += 1) {
    const cmd = autopilot(world.state, horizon);
    world.step(STEP, cmd, false);
    if (world.state.over) return world.state.over;
    if (world.state.zone === 1) {
      if (world.state.bannerT <= 0) {
        world.state.bannerText = ZONES[1].label;
        world.state.bannerT = BANNER_SECONDS;
      }
      for (let j = 0; j < 25; j += 1) {
        const settle = autopilot(world.state, horizon);
        world.step(STEP, settle, false);
        if (world.state.over) return world.state.over;
      }
      return null;
    }
  }
  return world.state.over;
}

/**
 * v4: after the creek crossing, keep driving until a close shave fires with a
 * live "CLOSE SHAVE! +N" text and the TURBO meter showing (charge, a Turbo
 * running, or one already granted) — so the play shot shows the close-shave
 * moment, not just zone 2. Capped at 800 m so the frame never drifts into
 * zone 3, and at 1,200 steps so a shave that never comes cannot hang the shot
 * runner. A shave fires on roughly 0.84 of clearable in-lane hazards, so the
 * wait is normally a few seconds; if it never fires, the shot still stages
 * zone 2 with the banner re-lit, and the play-test fails loudly on the
 * counters instead of silently staging the wrong moment.
 */
function runUntilCloseShave(world, horizon) {
  let waited = 0;
  while (
    waited < 1200 &&
    world.state.distance < 800 &&
    !world.state.over &&
    !(
      world.state.closeShaves > 0 &&
      world.state.floatTexts.length > 0 &&
      (world.state.turboCharge > 0.02 || world.state.turbosGranted > 0 || world.state.turboTimer > 0)
    )
  ) {
    const cmd = autopilot(world.state, horizon);
    world.step(STEP, cmd, false);
    waited += 1;
  }
  return world.state.over;
}

/**
 * v4: drive to 870 m with the Harvest Stampede active and a FRESH warning
 * telegraph on screen (more than 0.45 s left, so it survives the 0.42 s
 * banner settle below), then re-light the zone-3 banner so the shot reads as
 * Deep Woods under the headlights. Caps at 4,000 steps (~66 s of game time;
 * 870 m is reached at about 30 s), and stops early if the run overshoots the
 * event window (950 m) without the condition being met — past the window the
 * Stampede is over, so waiting longer cannot stage it, and the shot still
 * stages zone 3 while the play-test fails loudly on the Stampede counters.
 * If the Stampede was cancelled (STAMPEDE.enabled = false) the condition can
 * never be met and the loop runs to the overshoot stop for the same reason.
 */
function runUntilStampede(world, horizon) {
  let steps = 0;
  while (
    steps < 4000 &&
    !world.state.over &&
    world.state.distance < 950 &&
    !(
      world.state.distance >= 870 &&
      world.state.stampede.active &&
      world.state.stampede.telegraphs.some((tg) => tg.t > 0.45)
    )
  ) {
    const cmd = autopilot(world.state, horizon);
    world.step(STEP, cmd, false);
    steps += 1;
  }
  return world.state.over;
}

/** Step the world with no input at all: the turkey never moves, so the farm
 *  catches it. The play-test's organic caught run is the same thing live. */
function runIdle(world, seconds) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    const cmd = { left: false, right: false, jump: false, slide: false };
    if (world.step(STEP, cmd, false) & EVENT_OVER) break;
  }
  return world.state.over;
}

/**
 * Drive the live world with the autopilot for up to `seconds` of game time and
 * return what happened. The world is left exactly where the run ended, so the
 * loop can show the escaped (or caught) screen over it.
 * v4: the return carries the scorecard counters and the Stampede log too —
 * close shaves, max multiplier, Turbo charge/grants, the Stampede waves and
 * log, and the rank medal — so the play-test can assert the new modules
 * fired on a clean run.
 */
export function runPilot(world, seconds, horizon = HORIZON_SAFE) {
  const over = runFor(world, seconds, horizon);
  const s = world.state;
  return {
    over,
    escaped: over === 'escaped',
    distance: Math.floor(s.distance),
    score: Math.floor(s.score),
    time: +s.time.toFixed(1),
    lives: s.lives,
    corn: s.cornEaten,
    dodged: s.dodged,
    multiplier: +s.multiplier.toFixed(1),
    closeShaves: s.closeShaves,
    maxMultiplier: +s.maxMultiplier.toFixed(1),
    turboCharge: +s.turboCharge.toFixed(2),
    turbosGranted: s.turbosGranted,
    floatTexts: s.floatTexts.length,
    stampede: {
      active: s.stampede.active,
      waves: s.stampede.waves,
      telegraphs: s.stampede.telegraphs.length,
      log: s.stampede.log,
    },
    medal: rankMedal(s.score),
  };
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show. Unknown names stage the title.
 * v4: 'stampede' is new (Zone 3 under the headlights); 'play' now waits for a
 * live close shave; 'escaped' stages the Sanctuary Scorecard at S-Rank.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'stampede' && name !== 'caught' && name !== 'escaped') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { left: false, right: false, jump: false, slide: false }, true);
    return { screen: SCREEN_TITLE, best: BEST_SEED };
  }
  if (name === 'escaped') {
    // Stage the win directly: a full run's distance at night, then the escaped screen.
    // v4: the Sanctuary Scorecard is staged at S-Rank — a strong escape
    // (43,200) with 15 close shaves and 5 Turbos granted, so the medal reads
    // "S-RANK — THANKSGIVING LEGEND" and the BEST badge shows the staged run.
    world.state.distance = ESCAPE_DISTANCE;
    world.state.score = 43200;
    world.state.cornEaten = 14;
    world.state.dodged = 36;
    world.state.closeShaves = 15;
    world.state.maxMultiplier = 3.0;
    world.state.turbosGranted = 5;
    world.state.turboCharge = 0.5;
    world.state.night = 1;
    world.state.over = 'escaped';
    world.state.zone = 2;
    world.state.bannerT = 0;
    world.state.bannerText = '';
    for (let i = 0; i < 30; i += 1) world.step(STEP, { left: false, right: false, jump: false, slide: false }, true);
    world.state.over = 'escaped';
    world.state.night = 1;
    world.state.zone = 2;
    world.state.score = 43200;
    world.state.cornEaten = 14;
    world.state.dodged = 36;
    world.state.closeShaves = 15;
    world.state.maxMultiplier = 3.0;
    world.state.turbosGranted = 5;
    world.state.turboCharge = 0.5;
    return { screen: SCREEN_ESCAPED, best: Math.max(43200, BEST_SEED) };
  }
  if (name === 'caught') {
    // A careless run: the turkey never moves, so the farm catches it for real.
    // (The play-test proves the same no-input death live.)
    runIdle(world, END_LIMIT_SECONDS);
    return { screen: SCREEN_CAUGHT, best: Math.max(Math.floor(world.state.score), BEST_SEED) };
  }
  if (name === 'stampede') {
    // v4: the Stampede shot — 870 m, the event active, a fresh telegraph on
    // screen, the zone-3 banner re-lit so it is at full strength.
    const over = runUntilStampede(world, HORIZON_SAFE);
    if (!over) {
      world.state.bannerText = ZONES[2].label;
      world.state.bannerT = BANNER_SECONDS;
      for (let j = 0; j < 25; j += 1) {
        const settle = autopilot(world.state, HORIZON_SAFE);
        world.step(STEP, settle, false);
        if (world.state.over) break;
      }
    }
    return { screen: world.state.over === 'caught' ? SCREEN_CAUGHT : SCREEN_PLAY, best: Math.max(Math.floor(world.state.score), BEST_SEED) };
  }
  // Play: stop the moment the creek banner appears, retrying once with a
  // longer look-ahead if the pilot dies first; then pull the farmer close so
  // the chase reads in the frame.
  let over = runUntilZone2(world, HORIZON_PLAY);
  if (over || world.state.zone < 1) {
    world.reset();
    over = runUntilZone2(world, HORIZON_SAFE);
  }
  if (!over && world.state.zone < 1) {
    // Last resort: the old 20 s staging (the banner may or may not show).
    world.reset();
    over = runFor(world, PLAY_SECONDS, HORIZON_SAFE);
  }
  if (!over) {
    // v4: wait for a live close shave, then re-light the zone-2 banner so
    // the shot shows Pumpkin Creek with the close-shave moment in progress.
    // The floatText lives 1.1 s and the settle below is 0.42 s, so the text
    // is still on screen when the frame is taken.
    runUntilCloseShave(world, HORIZON_SAFE);
    if (!world.state.over) {
      world.state.bannerText = ZONES[1].label;
      world.state.bannerT = BANNER_SECONDS;
      for (let j = 0; j < 25; j += 1) {
        const settle = autopilot(world.state, HORIZON_SAFE);
        world.step(STEP, settle, false);
        if (world.state.over) break;
      }
      over = world.state.over;
    }
    if (!over) {
      // Pull the farmer close for the frame, and keep the proximity readout in
      // step with the pulled gap so the silhouette and the chase warning agree.
      world.state.farmerGap = 7;
      world.state.farmerProximity = Math.max(0, Math.min(1, 1 - 7 / FARMER.startGap));
    }
  }
  return { screen: over === 'caught' ? SCREEN_CAUGHT : SCREEN_PLAY, best: Math.max(Math.floor(world.state.score), BEST_SEED) };
}
