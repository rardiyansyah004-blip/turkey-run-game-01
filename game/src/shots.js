// The screenshot scenes behind ?shot=start|play|caught|escaped|night. Each one plays
// the real rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot (change lane away from a hazard ahead, jump a low one, grab corn
// when it is in reach), so the frame is what a short game really looks like and the
// same seed always gives the same frame. The caught scene's pilot looks only a
// moment ahead, so it is caught out once the farm speeds up, as a hurried player is.
// The play and night scenes retry once with a longer look-ahead if the pilot dies:
// a cover shot must show the run in play, never a game-over screen by accident.
// The escaped scene is staged at night: the forest is reached after dusk, and the
// win screen reads best against the dark pines and fireflies.

import { ESCAPE_DISTANCE, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_CAUGHT, SCREEN_ESCAPED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 24;
const NIGHT_SECONDS = 95;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;
/** How far ahead, in seconds, the autopilot checks each way it could move. */
const HORIZON_PLAY = 0.9;
const HORIZON_SAFE = 1.5;
const HORIZON_END = 0.3;

/** Would the turkey be hit `t` seconds from now in `lane`? A low hazard the
 *  turkey can jump is only dangerous when no jump is planned. */
function dangerAt(state, lane, t, jump) {
  const p = state.player;
  const speedPx = state.speed * 60;
  for (const hz of state.hazards) {
    const hx = hz.x - speedPx * t;
    if (hx < p.x - 90 || hx > p.x + 90) continue;
    if (Math.abs(hz.y - (470 + lane * 90)) > 46) continue;
    if (hz.tall) return true;
    if (!jump) return true;
  }
  return false;
}

/** Pick the safest lane, preferring the one with corn in reach. */
function autopilot(state, horizon) {
  const p = state.player;
  let bestLane = p.laneTarget;
  let bestScore = -Infinity;
  for (let lane = 0; lane < 3; lane += 1) {
    let score = -Math.abs(lane - p.laneTarget) * 2;
    for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
      if (dangerAt(state, lane, t, p.jumpT >= 0)) {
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
  // Jump a low hazard right in front of us in our lane.
  let jump = false;
  for (const hz of state.hazards) {
    if (!hz.tall && hz.lane === p.laneTarget && hz.x > p.x && hz.x < p.x + 150) jump = true;
  }
  return { up: bestLane < p.laneTarget, down: bestLane > p.laneTarget, jump, strafe: 0 };
}

function runFor(world, seconds, horizon) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    const cmd = autopilot(world.state, horizon);
    if (world.step(STEP, cmd, false) & EVENT_OVER) break;
  }
  return world.state.over;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show. Unknown names stage the title.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'caught' && name !== 'escaped' && name !== 'night') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { up: false, down: false, jump: false, strafe: 0 }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'escaped') {
    // Stage the win directly: a full run's distance at night, then the escaped screen.
    world.state.distance = ESCAPE_DISTANCE;
    world.state.score = 12480;
    world.state.night = 1;
    world.state.over = 'escaped';
    for (let i = 0; i < 30; i += 1) world.step(STEP, { up: false, down: false, jump: false, strafe: 0 }, true);
    world.state.over = 'escaped';
    world.state.night = 1;
    return { screen: SCREEN_ESCAPED, best: 12480 };
  }
  if (name === 'caught') {
    runFor(world, END_LIMIT_SECONDS, HORIZON_END);
    const over = world.state.over === 'caught';
    return { screen: over ? SCREEN_CAUGHT : SCREEN_PLAY, best: Math.floor(world.state.score) };
  }
  // Play and night: survive the stretch, retrying once with a longer look-ahead.
  const seconds = name === 'night' ? NIGHT_SECONDS : PLAY_SECONDS;
  let over = runFor(world, seconds, HORIZON_PLAY);
  if (over) {
    world.reset();
    over = runFor(world, seconds, HORIZON_SAFE);
  }
  return { screen: over ? SCREEN_CAUGHT : SCREEN_PLAY, best: Math.floor(world.state.score) };
}
