// The farm itself: Tilly runs, the farmer gains, hazards and corn scroll past. The
// world advances in fixed steps and reports what happened as event flags, so the
// loop can play sounds and announce them. Nothing here draws or listens to keys.
//
// v2: a sprint, not a marathon. The escape is 1,200 m at 20–36 m/s, so a clean
// run lasts about 40 seconds and the ESCAPED ending is genuinely reachable. The
// turkey now has real jump physics (z/vz under gravity), a duck/slide, and a
// Turbo Feather that sprints and magnetises corn. Hazards come in four families
// — Low (jump), High (duck), Full-Lane (change lane or die), ground mud (jump or
// stumble) — with three severities: a stumble only pulls the farmer closer, a
// major hit costs a heart, and a fence, tractor or the oven ends the run at once.
// farmerProximity (0 = far, 1 = caught) drives the pursuer silhouette, and a
// score multiplier grows with corn and clean dodges. Hits burst feathers; dust
// kicks up faster the faster Tilly runs.
//
// v3: the 1,200 m escape is split into three visual zones (see ZONES in
// config.js). The world tracks the current zone, raises EVENT_ZONE with a toast
// banner when the turkey crosses into a new one, and keeps a zoneLog of the
// crossings (for the play-test to prove both banners fired at 400 m and 850 m).
// The distance, the physics, the hazard hitboxes and the farmer tuning are all
// untouched.
//
// v4: three gameplay modules on top of v3 — (A) the Harvest Stampede /
// Tractor Convoy (750–950 m): rhythmic waves of ordinary hazards, telegraphed
// first, always leaving one safe lane; (B) the Close Shave near-miss bonus:
// a jump or slide timed so a hazard passes within 18 px of the hitbox
// (without touching it) pays +250 (times the multiplier) and fills the TURBO
// bar — evaluated ONLY in the else branch after a false hitbox check, 1x per
// hazard, and never touching hitboxes; (C) the Sanctuary Scorecard counters
// (close shaves, max multiplier, turbos granted) that the end screens grade
// into an S/A/B/C rank medal. Distance, physics, hitboxes, farmer tuning,
// controls and SFX are all untouched.
//
// The near-miss reads both sides of the pass, because the scroll step
// (20–36 px) is wider than the 18 px window: a hazard's leading edge lands
// inside the window on the approach on roughly 18/step of its runs, and its
// trailing edge lands inside the window on the departure on about the same
// share — together about 0.84 of in-lane clearable hazards pay out. (The
// autopilot is a lane-changer, so it sees only ~2 in-lane hazards a run;
// the shave is a human-skill bonus, verified live by the ?shot=play
// staging.) Either side is the same "last instant" moment, and both are
// read only after the hitbox check has already said false.

import {
  BANNER_SECONDS,
  CLOSE_SHAVE,
  ESCAPE_DISTANCE,
  FARMER,
  FIELD,
  HAZARD,
  LANES,
  LEVEL,
  LIVES,
  MULTIPLIER,
  NIGHT_AT,
  PICKUP,
  PLAYER,
  POOL_SIZE,
  SPEED,
  STAMPEDE,
  TURBO,
  ZONES,
  zoneOf,
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_FEATHER = 4;
export const EVENT_OVER = 8;
export const EVENT_ESCAPED = 16;
export const EVENT_JUMP = 32;
export const EVENT_SLIDE = 64;
export const EVENT_STUMBLE = 128;
/** Raised when the turkey crosses into a new visual zone (400 m, 850 m). */
export const EVENT_ZONE = 256;
/** Raised when the Harvest Stampede starts (750 m). */
export const EVENT_STAMPEDE = 512;
/** Raised when a Close Shave near-miss pays out. */
export const EVENT_SHAVE = 1024;

/** Pixels per metre of farm: the scroll speed in px/s is speed * PX_PER_METRE. */
const PX_PER_METRE = 60;

const HAZARD_KINDS = Object.keys(HAZARD).filter((k) => typeof HAZARD[k].weight === 'number');

function pickHazardKind(random) {
  let roll = random.next();
  for (const kind of HAZARD_KINDS) {
    roll -= HAZARD[kind].weight;
    if (roll <= 0) return kind;
  }
  return HAZARD_KINDS[HAZARD_KINDS.length - 1];
}

/** A Stampede wave's kind, weighted by STAMPEDE.kindWeights. */
function pickStampedeKind(random) {
  let roll = random.next();
  for (let i = 0; i < STAMPEDE.kinds.length; i += 1) {
    roll -= STAMPEDE.kindWeights[i];
    if (roll <= 0) return STAMPEDE.kinds[i];
  }
  return STAMPEDE.kinds[STAMPEDE.kinds.length - 1];
}

export function createWorld(random) {
  const state = {
    time: 0,
    distance: 0,
    score: 0,
    lives: LIVES,
    level: 1,
    speed: SPEED.start,
    farmerGap: FARMER.startGap,
    /** 0 = the farmer is far behind, 1 = caught. Drives the pursuer silhouette. */
    farmerProximity: 0,
    scroll: 0,
    over: null, // null | 'caught' | 'escaped'
    night: 0, // 0 = golden day, 1 = full night
    /** Score multiplier: grows with corn and dodges, resets on a major hit. */
    multiplier: 1,
    /** Seconds of Turbo Feather left (sprint + corn magnet). */
    turboTimer: 0,
    /** v3: the visual zone the turkey is in (0, 1 or 2), and the crossing toast. */
    zone: 0,
    /** Seconds of toast banner left; 0 when no banner is showing. */
    bannerT: 0,
    /** The toast banner text, e.g. 'ZONE 2 • PUMPKIN CREEK'. */
    bannerText: '',
    /** Crossings, in order: [{ zone, at, t }] — the play-test reads this to
     *  prove both banners fired at 400 m and 850 m. */
    zoneLog: [],
    /** v4: close shaves this run (Module B), and the best multiplier reached. */
    closeShaves: 0,
    /** DEBUG (temporary): shave-seeker jump/slide commands issued. */
    dbgShaveJumps: 0,
    dbgShaveSlides: 0,
    /** The highest score multiplier this run reached (for the scorecard). */
    maxMultiplier: 1,
    /** v4: TURBO bar charge, 0..1 — filled by close shaves, spent on a Turbo. */
    turboCharge: 0,
    /** v4: Turbos granted from a full charge this run (for the play-test). */
    turbosGranted: 0,
    /** v4: floating bonus texts: [{ x, y, text, t, maxT }] — the renderer draws them rising. */
    floatTexts: [],
    /** v4: the Harvest Stampede (Module A) — active only over 750–950 m. */
    stampede: {
      active: false,
      /** Seconds of "HARVEST STAMPEDE!" banner left. */
      bannerT: 0,
      /** Seconds until the next wave. */
      waveT: 0,
      /** Warnings counting down to a spawn: [{ lane, kind, t }]. Paint only — no hitbox. */
      telegraphs: [],
      /** Waves fired this run. */
      waves: 0,
      /** Wave log, in order: [{ at, lanes }] — the play-test reads this. */
      log: [],
    },
    player: {
      lane: 1, laneTarget: 1, x: 300, y: LANES[1],
      /** Height off the ground in px, and its vertical velocity. */
      z: 0, vz: 0,
      /** Slide timer: -1 when not sliding, else seconds spent sliding. */
      slideT: -1,
      /** Landing squash timer, for the renderer's squash-and-stretch. */
      landT: 0,
      invuln: 0, runPhase: 0,
    },
    hazards: [],
    pickups: [],
    leaves: [],
    fireflies: [],
    /** Dust puffs and loose feathers kicked up behind the turkey. */
    particles: [],
    hazardTimer: 1.2,
    pickupTimer: 0.9,
    dustTimer: 0,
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
    state.farmerProximity = 0;
    state.scroll = 0;
    state.over = null;
    state.night = 0;
    state.multiplier = 1;
    state.turboTimer = 0;
    state.zone = 0;
    state.bannerT = 0;
    state.bannerText = '';
    state.zoneLog.length = 0;
    state.closeShaves = 0;
    state.maxMultiplier = 1;
    state.turboCharge = 0;
    state.turbosGranted = 0;
    state.floatTexts.length = 0;
    state.stampede.active = false;
    state.stampede.bannerT = 0;
    state.stampede.waveT = 0;
    state.stampede.telegraphs.length = 0;
    state.stampede.waves = 0;
    state.stampede.log.length = 0;
    state.player.lane = 1;
    state.player.laneTarget = 1;
    state.player.x = 300;
    state.player.y = LANES[1];
    state.player.z = 0;
    state.player.vz = 0;
    state.player.slideT = -1;
    state.player.landT = 0;
    state.player.invuln = 0;
    state.player.runPhase = 0;
    state.hazards.length = 0;
    state.pickups.length = 0;
    state.leaves.length = 0;
    state.fireflies.length = 0;
    state.particles.length = 0;
    state.hazardTimer = 1.2;
    state.pickupTimer = 0.9;
    state.dustTimer = 0;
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
    const turbo = state.turboTimer > 0 ? TURBO.speedMult : 1;
    return Math.min(SPEED.max, SPEED.start + state.distance * SPEED.perMetre) * slow * turbo;
  }

  function spawnHazard() {
    if (state.hazards.length >= POOL_SIZE) return;
    const kind = pickHazardKind(random);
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
      cat: def.cat,
      severity: def.severity,
      points: def.points,
      scored: false,
      /** v4: a close shave pays out at most once per hazard (locked rule). */
      nearMissed: false,
      bob: random.next() * 6.28,
    });
  }

  /**
   * v4: a Stampede wave hazard, spawned when its telegraph expires. It is an
   * ordinary hazard object — same fields, same hitboxes, same spawn x — so the
   * autopilot reads it exactly like a normal spawn. `fromStampede` marks it
   * for the play-test; it changes nothing about the rules.
   */
  function spawnStampedeHazard(lane, kind) {
    if (state.hazards.length >= POOL_SIZE) return;
    const def = HAZARD[kind];
    state.hazards.push({
      kind,
      lane,
      x: FIELD.width + 120,
      y: LANES[lane],
      w: def.w,
      h: def.h,
      cat: def.cat,
      severity: def.severity,
      points: def.points,
      scored: false,
      nearMissed: false,
      fromStampede: true,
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

  function spawnParticle(kind, x, y) {
    if (state.particles.length >= 60) return;
    if (kind === 'dust') {
      state.particles.push({
        kind, x, y, vx: -40 - random.next() * 50, vy: -8 - random.next() * 22,
        life: 0.5, maxLife: 0.5, s: 5 + random.next() * 4, rot: 0, vrot: 0,
      });
    } else if (kind === 'spark') {
      // v4: gold sparkles for a close shave — fast, bright, gone in a blink.
      state.particles.push({
        kind, x, y, vx: -20 - random.next() * 60, vy: -40 - random.next() * 60,
        life: 0.6, maxLife: 0.6, s: 4 + random.next() * 4, rot: random.next() * 6.28, vrot: (random.next() - 0.5) * 10,
      });
    } else {
      state.particles.push({
        kind, x, y, vx: -30 - random.next() * 40, vy: 14 + random.next() * 26,
        life: 0.9, maxLife: 0.9, s: 7 + random.next() * 4,
        rot: random.next() * 6.28, vrot: (random.next() - 0.5) * 8,
      });
    }
  }

  /** v4: a floating bonus text over the turkey ("CLOSE SHAVE! +625"). */
  function spawnFloatText(text, x, y) {
    if (state.floatTexts.length >= 8) state.floatTexts.shift();
    state.floatTexts.push({ text, x, y, t: CLOSE_SHAVE.textSeconds, maxT: CLOSE_SHAVE.textSeconds });
  }

  /** How high the turkey is off the ground right now, in pixels. */
  function jumpHeight() {
    return state.player.z;
  }

  /**
   * Advance the world one fixed step. `cmd` carries the player's edge inputs for
   * this step ({left, right, jump, slide}); `demo` runs the farm as a backdrop
   * with no collisions and no score, for the title screen.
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
      state.score += state.speed * dt * 10 * state.multiplier;
      state.level = Math.min(LEVEL.max, 1 + Math.floor(state.time / LEVEL.seconds));
      // The farmer gains slowly the whole run; corn is the way to pull away again.
      state.farmerGap = Math.max(0, state.farmerGap - FARMER.creep * dt);
    }
    state.night = Math.max(0, Math.min(1, (state.distance - NIGHT_AT + 260) / 520));
    state.farmerProximity = Math.max(0, Math.min(1, 1 - state.farmerGap / FARMER.startGap));

    // v3: crossing into a new visual zone raises a toast banner (and an event,
    // so the loop can announce it). The demo never advances the distance, so
    // it can never cross — but the guard keeps staged scenes honest too.
    if (!demo) {
      const z = zoneOf(state.distance);
      if (z !== state.zone) {
        state.zone = z;
        state.bannerText = ZONES[z].label;
        state.bannerT = BANNER_SECONDS;
        state.zoneLog.push({ zone: z, at: Math.floor(state.distance), t: +state.time.toFixed(1) });
        events |= EVENT_ZONE;
      }
    }
    // The banner counts down to exactly zero and never below it, so a stale
    // negative timer can never resurrect a toast on a later frame.
    if (state.bannerT > 0) state.bannerT = Math.max(0, state.bannerT - dt);

    // v4: the Harvest Stampede (Module A). It runs only over 750–950 m, only
    // in a live run (never the title demo), and only while STAMPEDE.enabled —
    // the locked cancel rule is a one-line config change. Each wave telegraphs
    // first (a warning marker, no hitbox), then spawns ordinary hazards in
    // two different lanes, so one lane is always safe.
    const st = state.stampede;
    if (!demo && STAMPEDE.enabled) {
      if (!st.active && state.distance >= STAMPEDE.start && state.distance < STAMPEDE.end) {
        st.active = true;
        st.bannerT = STAMPEDE.bannerSeconds;
        st.waveT = 0.6; // the first wave comes fast, so the event reads at once
        events |= EVENT_STAMPEDE;
      }
      if (st.active) {
        if (state.distance >= STAMPEDE.end) {
          st.active = false;
        } else {
          st.waveT -= dt;
          if (st.waveT <= 0) {
            // Two different lanes, leaving the third safe (locked rule).
            const safeLane = random.int(0, 2);
            const lanes = [0, 1, 2].filter((l) => l !== safeLane);
            for (const lane of lanes) {
              st.telegraphs.push({ lane, kind: pickStampedeKind(random), t: STAMPEDE.telegraph });
            }
            st.waves += 1;
            st.log.push({ at: Math.floor(state.distance), lanes: lanes.slice() });
            st.waveT = STAMPEDE.waveInterval * (0.9 + random.next() * 0.2);
          }
        }
      }
      if (st.bannerT > 0) st.bannerT = Math.max(0, st.bannerT - dt);
      // Telegraphs count down, then their hazard spawns at the right edge.
      for (const tg of st.telegraphs) tg.t -= dt;
      const due = st.telegraphs.filter((tg) => tg.t <= 0);
      st.telegraphs = st.telegraphs.filter((tg) => tg.t > 0);
      for (const tg of due) spawnStampedeHazard(tg.lane, tg.kind);
    }

    // v4: a full TURBO bar grants a Turbo the moment the current one ends
    // (a charge earned mid-Turbo waits, it never stacks or overwrites).
    if (!demo && state.turboCharge >= 1 && state.turboTimer <= 0) {
      state.turboTimer = TURBO.duration;
      state.turbosGranted += 1;
      state.turboCharge = 0;
      events |= EVENT_FEATHER;
    }

    // v4: floating bonus texts rise and fade.
    for (const ft of state.floatTexts) {
      ft.t -= dt;
      ft.y -= 34 * dt;
    }
    state.floatTexts = state.floatTexts.filter((ft) => ft.t > 0);

    // Lane changes are edge-triggered: one press, one lane. Holding the key does
    // not keep hopping, which would fling Tilly across all three lanes.
    if (cmd.left && p.laneTarget > 0) p.laneTarget -= 1;
    if (cmd.right && p.laneTarget < 2) p.laneTarget += 1;
    // Jump: a real kick under gravity. Jumping cancels a slide.
    if (cmd.jump && p.z <= 0) {
      p.slideT = -1;
      p.vz = PLAYER.jumpVz;
      events |= EVENT_JUMP;
      spawnParticle('feather', p.x - 20, p.y - 20);
      spawnParticle('feather', p.x + 10, p.y - 30);
    }
    // Slide/duck: a short low dash under high hazards.
    if (cmd.slide && p.z <= 0 && p.slideT < 0) {
      p.slideT = 0;
      events |= EVENT_SLIDE;
    }
    if (p.slideT >= 0) {
      p.slideT += dt;
      if (p.slideT >= PLAYER.slideTime) p.slideT = -1;
    }
    // Vertical physics.
    if (p.z > 0 || p.vz !== 0) {
      const wasAirborne = p.z > 0;
      p.vz -= PLAYER.gravity * dt;
      p.z += p.vz * dt;
      if (p.z <= 0) {
        p.z = 0;
        p.vz = 0;
        if (wasAirborne) p.landT = 0.14; // squash on landing
      }
    }
    if (p.landT > 0) p.landT -= dt;
    const targetY = LANES[p.laneTarget];
    p.y += (targetY - p.y) * Math.min(1, dt * 14);
    if (Math.abs(p.y - targetY) < 1) {
      p.y = targetY;
      p.lane = p.laneTarget;
    }
    p.runPhase += dt * state.speed * 1.6;
    if (p.invuln > 0) p.invuln -= dt;
    if (state.slowTimer > 0) state.slowTimer -= dt;
    if (state.turboTimer > 0) state.turboTimer -= dt;

    // Dust kicked up behind the turkey while she runs on the ground — faster
    // the faster she runs.
    state.dustTimer -= dt;
    if (state.dustTimer <= 0 && p.z <= 0) {
      spawnParticle('dust', p.x - 24, p.y + 24);
      state.dustTimer = 0.13 - Math.min(0.06, state.speed * 0.0015);
    }
    for (const pt of state.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rot += pt.vrot * dt;
      pt.life -= dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);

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

    const jump = p.z;
    const sliding = p.slideT >= 0;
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
          state.score += hz.points * state.multiplier;
          state.dodged += 1;
          state.multiplier = Math.min(MULTIPLIER.max, state.multiplier + MULTIPLIER.perDodge);
          state.maxMultiplier = Math.max(state.maxMultiplier, state.multiplier);
        }
      }
      if (demo || p.invuln > 0 || hz.dead) continue;
      const sameLane = Math.abs(hz.y - p.y) < 46;
      const overlapX = hz.x - hz.w / 2 < px1 - 8 && hz.x + hz.w / 2 > px0 + 8;
      if (!sameLane || !overlapX) {
        // LOCKED RULE (Gemini 12:33 WIB): the near-miss is evaluated ONLY
        // here, in the else branch after a false hitbox check — never in the
        // clears path, never before the check — and 1x per hazard. A hazard
        // in the turkey's lane that passes within 18 px of the hitbox while
        // the turkey is mid-jump or mid-slide is a close shave: the dodge
        // was timed to the last instant. It pays out and fills the TURBO
        // bar, and it can never cause or prevent a hit — the hitbox logic
        // below is untouched. Both sides of the pass count: the leading
        // edge arriving within 18 px ahead, and the trailing edge clearing
        // within 18 px behind.
        if (!hz.nearMissed && sameLane) {
          const gapAhead = (hz.x - hz.w / 2) - (px1 - 8);
          const gapBehind = (px0 + 8) - (hz.x + hz.w / 2);
          const near = (gapAhead >= 0 && gapAhead < CLOSE_SHAVE.px) || (gapBehind >= 0 && gapBehind < CLOSE_SHAVE.px);
          if (near && (jump > 0 || sliding)) {
            hz.nearMissed = true;
            const award = Math.floor(CLOSE_SHAVE.points * state.multiplier);
            state.score += award;
            state.closeShaves += 1;
            state.turboCharge = Math.min(1, state.turboCharge + CLOSE_SHAVE.turboCharge);
            spawnFloatText(`CLOSE SHAVE! +${award}`, p.x, p.y - 110);
            for (let i = 0; i < 5; i += 1) spawnParticle('spark', p.x - 20 + i * 10, p.y - 40 - i * 6);
            events |= EVENT_SHAVE;
          }
        }
        continue;
      }
      // Each family has its own way past: Low and ground clear in the air,
      // High clears while sliding, Full-Lane only clears in another lane.
      const clears =
        hz.cat === 'low' ? jump > PLAYER.jumpClearLow :
        hz.cat === 'ground' ? jump > PLAYER.jumpClearMud :
        hz.cat === 'high' ? sliding : false;
      if (clears) continue;
      if (hz.severity === 'minor') {
        // A stumble: the farmer closes in and Tilly slows, but no heart is lost.
        state.farmerGap = Math.max(0, state.farmerGap - FARMER.stumbleClose);
        state.slowTimer = 0.5;
        p.invuln = PLAYER.stumbleInvuln;
        events |= EVENT_STUMBLE;
        hz.dead = true;
        if (state.farmerGap <= 0) {
          state.over = 'caught';
          events |= EVENT_OVER;
          return events;
        }
      } else if (hz.severity === 'major') {
        state.lives -= 1;
        state.farmerGap = Math.max(0, state.farmerGap - FARMER.hitClose);
        state.slowTimer = 0.7;
        p.invuln = PLAYER.invulnerable;
        state.multiplier = 1;
        events |= EVENT_HIT;
        hz.dead = true;
        spawnParticle('feather', p.x, p.y - 20);
        spawnParticle('feather', p.x - 16, p.y - 34);
        if (state.lives <= 0 || state.farmerGap <= 0) {
          state.over = 'caught';
          events |= EVENT_OVER;
          return events;
        }
      } else {
        // Fatal: a fence, a tractor or the oven ends the run on the spot,
        // and Tilly's feathers fly.
        state.lives = 0;
        state.over = 'caught';
        events |= EVENT_HIT | EVENT_OVER;
        for (let i = 0; i < 4; i += 1) spawnParticle('feather', p.x - 20 + i * 12, p.y - 16 - i * 8);
        return events;
      }
    }
    state.hazards = state.hazards.filter((h) => !h.dead);

    // Pickups: same lane, close by, and low enough to grab. A Turbo Feather
    // magnetises nearby corn towards the turkey while it lasts.
    for (const pk of state.pickups) {
      pk.x -= scrollPx;
      pk.bob += dt * 5;
      if (state.turboTimer > 0 && pk.kind === 'corn' && !pk.dead) {
        const dx = p.x - pk.x;
        const dy = p.y - 8 - pk.y;
        const d = Math.hypot(dx, dy);
        if (d < TURBO.magnetRadius && d > 1) {
          pk.x += (dx / d) * 420 * dt;
          pk.y += (dy / d) * 420 * dt;
        }
      }
      if (pk.x < -80) {
        pk.dead = true;
        continue;
      }
      if (demo || pk.dead) continue;
      const sameLane = Math.abs(pk.y - p.y) < 52;
      const nearX = Math.abs(pk.x - p.x) < 58;
      if (sameLane && nearX && jump < 90) {
        pk.dead = true;
        state.score += pk.points * state.multiplier;
        if (pk.kind === 'corn') {
          state.farmerGap = Math.min(FARMER.maxGap, state.farmerGap + FARMER.cornOpen);
          state.cornEaten += 1;
          state.multiplier = Math.min(MULTIPLIER.max, state.multiplier + MULTIPLIER.perCorn);
          state.maxMultiplier = Math.max(state.maxMultiplier, state.multiplier);
          events |= EVENT_CORN;
        } else {
          state.turboTimer = TURBO.duration;
          spawnParticle('feather', p.x, p.y - 24);
          spawnParticle('feather', p.x + 14, p.y - 10);
          spawnParticle('feather', p.x - 14, p.y - 10);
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
