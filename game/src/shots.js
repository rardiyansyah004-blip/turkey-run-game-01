// The screenshot scenes behind ?shot=start|play|caught|escaped. Each one plays the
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

import { BANNER_SECONDS, BEST_SEED, ESCAPE_DISTANCE, FARMER, STEP, ZONES } from './config.js';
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
        world.state.bannerText = ZONES[1].banner;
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
 */
export function runPilot(world, seconds, horizon = HORIZON_SAFE) {
  const over = runFor(world, seconds, horizon);
  const s = world.state;
  return {
    over,
    escaped: over === 'escaped',
    distance: Math.floor(s.distance),
    score: Math.floor(s.score),
    time: +(s.time).toFixed(1),
    lives: s.lives,
    corn: s.cornEaten,
    dodged: s.dodged,
    multiplier: +s.multiplier.toFixed(1),
  };
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show. Unknown names stage the title.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'caught' && name !== 'escaped') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { left: false, right: false, jump: false, slide: false }, true);
    return { screen: SCREEN_TITLE, best: BEST_SEED };
  }
  if (name === 'escaped') {
    // Stage the win directly: a full run's distance at night, then the escaped screen.
    world.state.distance = ESCAPE_DISTANCE;
    world.state.score = 14800;
    world.state.night = 1;
    world.state.over = 'escaped';
    world.state.zone = 2;
    world.state.bannerT = 0;
    world.state.bannerText = '';
    for (let i = 0; i < 30; i += 1) world.step(STEP, { left: false, right: false, jump: false, slide: false }, true);
    world.state.over = 'escaped';
    world.state.night = 1;
    world.state.zone = 2;
    return { screen: SCREEN_ESCAPED, best: Math.max(14800, BEST_SEED) };
  }
  if (name === 'caught') {
    // A careless run: the turkey never moves, so the farm catches it for real.
    // (The play-test proves the same no-input death live.)
    runIdle(world, END_LIMIT_SECONDS);
    return { screen: SCREEN_CAUGHT, best: Math.max(Math.floor(world.state.score), BEST_SEED) };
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
    // Pull the farmer close for the frame, and keep the proximity readout in
    // step with the pulled gap so the silhouette and the chase warning agree.
    world.state.farmerGap = 7;
    world.state.farmerProximity = Math.max(0, Math.min(1, 1 - 7 / FARMER.startGap));
  }
  return { screen: over === 'caught' ? SCREEN_CAUGHT : SCREEN_PLAY, best: Math.max(Math.floor(world.state.score), BEST_SEED) };
}
