// The farm itself: Tilly runs, the farmer gains, hazards and corn scroll past. The
// world advances in fixed steps and reports what happened as event flags, so the
// loop can play sounds and announce them. Nothing here draws or listens to keys.
//
// The chase in numbers: Tilly starts 26 m ahead of Farmer Bram. Every hit costs a
// heart and 9 m of gap; the farmer also creeps 0.06 m closer each second, so a run
// that grabs no corn is doomed even without a hit. Each corn cob buys 1.5 m back.
// Three hits, or an empty gap, and the run ends caught; 1,500 m ends it escaped.

import {
  ESCAPE_DISTANCE,
  FARMER,
  FIELD,
  HAZARD,
  LANES,
  LEVEL,
  LIVES,
  NIGHT_AT,
  PICKUP,
  PLAYER,
  POOL_SIZE,
  SPEED,
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_FEATHER = 4;
export const EVENT_OVER = 8;
export const EVENT_ESCAPED = 16;
export const EVENT_JUMP = 32;

/** Pixels per metre of farm: the scroll speed in px/s is speed * PX_PER_METRE. */
const PX_PER_METRE = 60;

const HAZARD_KINDS = ['oven', 'hay', 'knife', 'fence'];

export function createWorld(random) {
  const state = {
    time: 0,
    distance: 0,
    score: 0,
    lives: LIVES,
    level: 1,
    speed: SPEED.start,
    farmerGap: FARMER.startGap,
    scroll: 0,
    over: null, // null | 'caught' | 'escaped'
    night: 0, // 0 = golden day, 1 = full night
    player: { lane: 1, laneTarget: 1, x: 300, y: LANES[1], jumpT: -1, invuln: 0, runPhase: 0 },
    hazards: [],
    pickups: [],
    leaves: [],
    fireflies: [],
    hazardTimer: 1.2,
    pickupTimer: 0.9,
    slowTimer: 0,
    dodged: 0,
    cornEaten: 0,
  };

  function reset() {
    state.time = 0;
    state.distance = 0;
    state.score = 0;
    state.lives = LIVES;
    state.level = 1;
    state.speed = SPEED.start;
    state.farmerGap = FARMER.startGap;
    state.scroll = 0;
    state.over = null;
    state.night = 0;
    state.player.lane = 1;
    state.player.laneTarget = 1;
    state.player.x = 300;
    state.player.y = LANES[1];
    state.player.jumpT = -1;
    state.player.invuln = 0;
    state.player.runPhase = 0;
    state.hazards.length = 0;
    state.pickups.length = 0;
    state.leaves.length = 0;
    state.fireflies.length = 0;
    state.hazardTimer = 1.2;
    state.pickupTimer = 0.9;
    state.slowTimer = 0;
    state.dodged = 0;
    state.cornEaten = 0;
    for (let i = 0; i < 14; i += 1) {
      state.leaves.push({ x: random.next() * FIELD.width, y: random.next() * 420, s: 4 + random.next() * 6, v: 24 + random.next() * 30, sway: random.next() * 6.28 });
    }
    for (let i = 0; i < 18; i += 1) {
      state.fireflies.push({ x: random.next() * FIELD.width, y: 80 + random.next() * 380, p: random.next() * 6.28 });
    }
  }

  function speedNow() {
    const slow = state.slowTimer > 0 ? 0.55 : 1;
    return Math.min(SPEED.max, SPEED.start + state.distance * SPEED.perMetre) * slow;
  }

  function spawnHazard() {
    if (state.hazards.length >= POOL_SIZE) return;
    const kind = random.pick(HAZARD_KINDS);
    const def = HAZARD[kind];
    // Never stack two hazards in the same lane back to back: always leave a way through.
    let lane = random.int(0, 2);
    const last = state.hazards[state.hazards.length - 1];
    if (last && last.x > FIELD.width - 260 && last.lane === lane) lane = (lane + 1 + random.int(0, 1)) % 3;
    state.hazards.push({
      kind,
      lane,
      x: FIELD.width + 120,
      y: LANES[lane],
      w: def.w,
      h: def.h,
      tall: def.tall,
      points: def.points,
      scored: false,
      bob: random.next() * 6.28,
    });
  }

  function spawnPickup() {
    if (state.pickups.length >= POOL_SIZE) return;
    const feather = random.next() < 0.22;
    // One roll for the lane: the pickup's lane and its height must agree, or it
    // floats in a lane the turkey can never reach it from.
    const lane = random.int(0, 2);
    state.pickups.push({
      kind: feather ? 'feather' : 'corn',
      lane,
      x: FIELD.width + 120,
      y: LANES[lane],
      size: feather ? PICKUP.feather.size : PICKUP.corn.size,
      points: feather ? PICKUP.feather.points : PICKUP.corn.points,
      bob: random.next() * 6.28,
    });
  }

  /** How high the turkey is off the ground right now, in pixels. */
  function jumpHeight() {
    const t = state.player.jumpT;
    if (t < 0) return 0;
    const k = t / PLAYER.jumpTime;
    return PLAYER.jumpHeight * 4 * k * (1 - k);
  }

  /**
   * Advance the world one fixed step. `cmd` carries the player's edge inputs for
   * this step ({up, down, jump, strafe}); `demo` runs the farm as a backdrop with
   * no collisions and no score, for the title screen.
   */
  function step(dt, cmd, demo) {
    if (state.over) return 0;
    let events = 0;
    const p = state.player;
    state.time += dt;
    state.speed = speedNow();
    const scrollPx = state.speed * PX_PER_METRE * dt;
    state.scroll += scrollPx;
    if (!demo) {
      state.distance += state.speed * dt;
      state.score += state.speed * dt * 10;
      state.level = Math.min(LEVEL.max, 1 + Math.floor(state.time / LEVEL.seconds));
      // The farmer gains slowly the whole run; corn is the way to pull away again.
      state.farmerGap = Math.max(0, state.farmerGap - FARMER.creep * dt);
    }
    state.night = Math.max(0, Math.min(1, (state.distance - NIGHT_AT + 260) / 520));

    // Lane changes and jumping.
    if (cmd.up && p.laneTarget > 0) p.laneTarget -= 1;
    if (cmd.down && p.laneTarget < 2) p.laneTarget += 1;
    if (cmd.jump && p.jumpT < 0) {
      p.jumpT = 0;
      events |= EVENT_JUMP;
    }
    if (p.jumpT >= 0) {
      p.jumpT += dt;
      if (p.jumpT >= PLAYER.jumpTime) p.jumpT = -1;
    }
    const targetY = LANES[p.laneTarget];
    p.y += (targetY - p.y) * Math.min(1, dt * 14);
    if (Math.abs(p.y - targetY) < 1) {
      p.y = targetY;
      p.lane = p.laneTarget;
    }
    p.x += (cmd.strafe || 0) * 240 * dt;
    p.x = Math.max(170, Math.min(560, p.x));
    p.runPhase += dt * state.speed * 1.6;
    if (p.invuln > 0) p.invuln -= dt;
    if (state.slowTimer > 0) state.slowTimer -= dt;

    // Spawn: hazards and pickups arrive on timers that tighten as the run goes on.
    const levelK = 1 - (state.level - 1) * 0.06;
    state.hazardTimer -= dt;
    if (state.hazardTimer <= 0) {
      spawnHazard();
      const base = Math.max(HAZARD.intervalMin, HAZARD.interval * levelK);
      state.hazardTimer = base * (0.75 + random.next() * 0.6);
    }
    state.pickupTimer -= dt;
    if (state.pickupTimer <= 0) {
      spawnPickup();
      const base = Math.max(PICKUP.intervalMin, PICKUP.interval * levelK);
      state.pickupTimer = base * (0.8 + random.next() * 0.5);
    }

    // Drift the leaves and fireflies with the wind.
    for (const leaf of state.leaves) {
      leaf.x -= (leaf.v + state.speed * 8) * dt;
      leaf.sway += dt * 2;
      leaf.y += Math.sin(leaf.sway) * 14 * dt;
      if (leaf.x < -20) {
        leaf.x = FIELD.width + 10;
        leaf.y = random.next() * 420;
      }
    }
    for (const fly of state.fireflies) {
      fly.p += dt * 1.4;
      fly.x -= 12 * dt;
      if (fly.x < -10) fly.x = FIELD.width + 10;
    }

    const jump = jumpHeight();
    const px0 = p.x - PLAYER.width / 2;
    const px1 = p.x + PLAYER.width / 2;

    // Hazards scroll in and collide.
    for (const hz of state.hazards) {
      hz.x -= scrollPx;
      hz.bob += dt * 6;
      if (hz.x < -160) {
        hz.dead = true;
        continue;
      }
      if (!hz.scored && hz.x + hz.w / 2 < p.x) {
        hz.scored = true;
        if (!demo) {
          state.score += hz.points;
          state.dodged += 1;
        }
      }
      if (demo || p.invuln > 0 || hz.dead) continue;
      const sameLane = Math.abs(hz.y - p.y) < 46;
      const overlapX = hz.x - hz.w / 2 < px1 - 8 && hz.x + hz.w / 2 > px0 + 8;
      if (!sameLane || !overlapX) continue;
      // Low hazards clear when the turkey is up in the air; tall ones (oven, hay
      // bale) need a lane change — a jump alone never clears them.
      const clears = hz.tall ? jump > 118 : jump > 34;
      if (clears) continue;
      state.lives -= 1;
      state.farmerGap = Math.max(0, state.farmerGap - FARMER.hitClose);
      state.slowTimer = 0.7;
      p.invuln = PLAYER.invulnerable;
      events |= EVENT_HIT;
      hz.dead = true;
      if (state.lives <= 0 || state.farmerGap <= 0) {
        state.over = 'caught';
        events |= EVENT_OVER;
        return events;
      }
    }
    state.hazards = state.hazards.filter((h) => !h.dead);

    // Pickups: same lane, close by, and low enough to grab.
    for (const pk of state.pickups) {
      pk.x -= scrollPx;
      pk.bob += dt * 5;
      if (pk.x < -80) {
        pk.dead = true;
        continue;
      }
      if (demo || pk.dead) continue;
      const sameLane = Math.abs(pk.y - p.y) < 52;
      const nearX = Math.abs(pk.x - p.x) < 58;
      if (sameLane && nearX && jump < 90) {
        pk.dead = true;
        state.score += pk.points;
        if (pk.kind === 'corn') {
          state.farmerGap = Math.min(40, state.farmerGap + FARMER.cornOpen);
          state.cornEaten += 1;
          events |= EVENT_CORN;
        } else {
          events |= EVENT_FEATHER;
        }
      }
    }
    state.pickups = state.pickups.filter((h) => !h.dead);

    if (!demo && state.distance >= ESCAPE_DISTANCE) {
      state.over = 'escaped';
      events |= EVENT_ESCAPED | EVENT_OVER;
    }
    return events;
  }

  reset();

  return {
    state,
    reset,
    step,
    jumpHeight,
    speedNow,
    /** Distance in metres; the renderer reads it for the progress bar. */
    get distance() {
      return state.distance;
    },
  };
}
