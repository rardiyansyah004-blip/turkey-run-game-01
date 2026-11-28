// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. The game moves between five screens: title, play, paused, caught
// and escaped. A gobble greets every run.
//
// ?seed=N fixes the farm's pattern. ?shot=start|play|stampede|caught|escaped (with
// &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
//
// window.__game is a small handle for play-testing: { state, screen(), start(),
// forceCaught(), forceEscaped(), runPilot(seconds), score(), best(), escapes(),
// medal() }. runPilot drives the live world with the autopilot, synchronously and
// with the real rules, and proves an organic ESCAPED ending — it is how the
// play-test checks the win. In shot mode the handle exposes the staged scene
// instead ({ state, screen(), score(), best(), escapes(), medal() }), so the
// play-test can assert what the staged frames show (zone banner, BEST badge,
// Stampede telegraphs, S-Rank scorecard).
//
// Two subtleties worth keeping. First, a pointer click queues JUMP and CONFIRM at
// once, so the loop checks whether the click landed on a button before anything
// else: a button click is spent there and never also jumps. Second, that hit test
// only runs when the presses actually came from a pointer — a Space press must
// never mute just because the mouse happens to rest on the mute button.
// Movement presses are re-queued for step(), which reads them in step with the
// world, so a jump pressed between two frames fires on the very next step.
//
// The music quickens as the level rises, and a warning cluck sounds the first time
// each run the farmer closes inside the danger gap.
//
// v3: the best score and the escape count persist in localStorage
// (gobble_best_score / gobble_escapes, both try/catch-guarded so a headless or
// private browser never throws). A fresh browser shows the v2 autopilot's
// organic escape, 37,012, as the best to beat; a run that beats the shown best
// replaces it, and every escape bumps the count.
//
// v4: the Harvest Stampede (750–950 m) raises EVENT_STAMPEDE when it starts —
// the loop answers with the warning cluck (audio.warn, the same alarm the
// farmer-close warning uses) and an announcement. A Close Shave raises
// EVENT_SHAVE — the loop answers with the feather sound (audio.feather), unless
// that same shave filled the TURBO bar, in which case EVENT_FEATHER already
// plays feather + turbo and the shave sound is skipped so the feather never
// chirps twice in one step. No new SFX, no new input code: the scorecard and
// its rank medal are paint, read from the live state by the renderer, and the
// handle's medal() grades the current score for the play-test.

import { BEST_DIST_KEY, BEST_KEY, BEST_SEED, ESCAPES_KEY, ESCAPE_DISTANCE, FARMER, STEP, rankMedal } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_CORN, EVENT_ESCAPED, EVENT_FEATHER, EVENT_HIT, EVENT_JUMP, EVENT_OVER, EVENT_SHAVE, EVENT_SLIDE, EVENT_STAMPEDE, EVENT_STUMBLE, EVENT_ZONE } from './world.js';
import { ACTION_CONFIRM, ACTION_JUMP, ACTION_LEFT, ACTION_MUTE, ACTION_PAUSE, ACTION_RIGHT, ACTION_SLIDE, createInput } from './input.js';
import { createRenderer, SCREEN_CAUGHT, SCREEN_ESCAPED, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { runPilot, stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

/** The best score, seeded with the v2 autopilot's 37,012 until a player beats it. */
function readBest() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    if (raw === null) return BEST_SEED;
    return Number.parseInt(raw, 10) || 0;
  } catch {
    return BEST_SEED;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function readEscapes() {
  try {
    return Number.parseInt(window.localStorage.getItem(ESCAPES_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveEscapes(value) {
  try {
    window.localStorage.setItem(ESCAPES_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the escape count then lasts this visit only.
  }
}

function readBestDist() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_DIST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBestDist(value) {
  try {
    window.localStorage.setItem(BEST_DIST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best distance then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  // The staged handle, so the play-test can assert what the frame shows.
  // Shot mode never counts an escape: it is a posed frame, not a run.
  window.__game = {
    state: world.state,
    screen: () => scene.screen,
    score: () => Math.floor(world.state.score),
    best: () => scene.best,
    escapes: () => 0,
    // v4: the rank medal for the staged score, so the play-test can assert
    // the escaped shot stages S-Rank without reading pixels.
    medal: () => rankMedal(world.state.score),
  };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { muted: audio.muted, bestDist: 0, escapes: 0 }, world.jumpHeight());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let escapes = readEscapes();
  let bestDist = readBestDist();
  let accumulator = 0;
  let last = performance.now();
  let lastLevel = 1;
  let warnedClose = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    lastLevel = 1;
    warnedClose = false;
    audio.setPace(340);
    audio.gobble();
    audio.startMusic();
    announce('Playing. Three lives. Left and right change lane, up jumps, down ducks. Reach the forest at 1200 metres.');
  }

  function endGame(kind) {
    screen = kind === 'escaped' ? SCREEN_ESCAPED : SCREEN_CAUGHT;
    audio.stopMusic();
    if (kind === 'escaped') audio.escaped();
    else audio.caught();
    if (world.state.score > best) {
      best = Math.floor(world.state.score);
      saveBest(best);
    }
    if (kind === 'escaped') {
      escapes += 1;
      saveEscapes(escapes);
    }
    if (world.state.distance > bestDist) {
      bestDist = Math.floor(world.state.distance);
      saveBestDist(bestDist);
    }
    announce(
      kind === 'escaped'
        ? `Escaped! Score ${Math.floor(world.state.score)}. Best ${best}. Escape number ${escapes}.`
        : `Caught. Score ${Math.floor(world.state.score)}. Best ${best}.`,
    );
  }

  function inRect(point, rect) {
    return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
  }

  /** Handle one frame's presses. Returns true when the presses were spent here. */
  function handleActions() {
    const actions = input.takeActions();
    const fromPointer = input.takePointer();
    if (!actions) return false;
    const point = input.lastPointer();
    const rects = renderer.buttonRects();
    const onMute = fromPointer && inRect(point, rects.mute);
    const onPause = fromPointer && inRect(point, rects.pause);
    if (actions & ACTION_MUTE || onMute) {
      const muted = audio.toggleMute();
      if (!muted) audio.unlock();
      announce(muted ? 'Muted.' : 'Sound on.');
      return true;
    }
    if (actions & ACTION_PAUSE || onPause) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        audio.stopMusic();
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        audio.startMusic();
        announce('Playing.');
      }
      return true;
    }
    // The PLAY button on the title screen, and RUN AGAIN on the end screens.
    if (fromPointer) {
      if (screen === SCREEN_TITLE && inRect(point, rects.play)) {
        startGame();
        return true;
      }
      if ((screen === SCREEN_CAUGHT || screen === SCREEN_ESCAPED) && inRect(point, rects.again)) {
        startGame();
        return true;
      }
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_CAUGHT || screen === SCREEN_ESCAPED) {
      if (actions & (ACTION_CONFIRM | ACTION_JUMP)) startGame();
      return true;
    }
    // In play, movement presses belong to step(): give them back untouched.
    input.queue(actions & (ACTION_JUMP | ACTION_SLIDE | ACTION_LEFT | ACTION_RIGHT));
    return false;
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { left: false, right: false, jump: false, slide: false }, true);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const actions = input.takeActions();
    const cmd = {
      // Lane changes are edge-triggered: one press, one lane. Holding the key
      // does not keep hopping, which would fling Tilly across all three lanes.
      left: Boolean(actions & ACTION_LEFT),
      right: Boolean(actions & ACTION_RIGHT),
      jump: Boolean(actions & ACTION_JUMP),
      slide: Boolean(actions & ACTION_SLIDE),
    };
    const laneBefore = world.state.player.laneTarget;
    const zBefore = world.jumpHeight();
    const events = world.step(STEP, cmd, false);
    if (world.state.player.laneTarget !== laneBefore) audio.whoosh();
    if (zBefore > 0 && world.jumpHeight() === 0) audio.land();
    if (events & EVENT_JUMP) audio.jump();
    if (events & EVENT_SLIDE) audio.slide();
    if (events & EVENT_CORN) audio.corn();
    if (events & EVENT_FEATHER) {
      audio.feather();
      audio.turbo();
    }
    if (events & EVENT_ZONE) announce(`${world.state.bannerText}.`);
    // v4: the Stampede alarm — the same warning cluck as the farmer-close
    // warning, plus an announcement, when the event starts at 750 m.
    if (events & EVENT_STAMPEDE) {
      audio.warn();
      announce('The Harvest Stampede is coming — watch the warnings!');
    }
    // v4: a Close Shave plays the feather sound — unless that same shave
    // filled the TURBO bar, in which case EVENT_FEATHER (above) already
    // played feather + turbo, and the shave sound is skipped so the feather
    // never chirps twice in one step.
    if ((events & EVENT_SHAVE) && !(events & EVENT_FEATHER)) audio.feather();
    if (events & EVENT_STUMBLE) {
      audio.stumble();
      announce('Stumbled! The farmer is closer.');
    }
    if (events & EVENT_HIT) {
      audio.hit();
      announce(world.state.lives === 1 ? 'Hit. One life left. The farmer is close!' : `Hit. ${world.state.lives} lives left.`);
    }
    if (world.state.level !== lastLevel) {
      lastLevel = world.state.level;
      audio.setPace(340 - (lastLevel - 1) * 14);
    }
    if (!warnedClose && world.state.farmerGap > 0 && world.state.farmerGap < FARMER.closeGap) {
      warnedClose = true;
      audio.warn();
      announce('The farmer is right behind you!');
    }
    if (world.state.farmerGap >= FARMER.closeGap) warnedClose = false;
    if (events & EVENT_OVER) endGame(events & EVENT_ESCAPED ? 'escaped' : 'caught');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
      if (screen !== SCREEN_PLAY) accumulator = 0;
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, { muted: audio.muted, bestDist, escapes }, world.jumpHeight());
  }

  // Leaving the tab pauses a running game rather than letting the farmer catch up unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.stopMusic();
      announce('Paused.');
    }
  });

  window.__game = {
    state: world.state,
    screen: () => screen,
    score: () => Math.floor(world.state.score),
    best: () => best,
    escapes: () => escapes,
    start: () => startGame(),
    forceCaught: () => {
      world.state.lives = 0;
      world.state.over = 'caught';
      endGame('caught');
    },
    forceEscaped: () => {
      world.state.distance = ESCAPE_DISTANCE;
      world.state.over = 'escaped';
      endGame('escaped');
    },
    /** Drive the live run with the autopilot; shows the end screen if it ends. */
    runPilot: (seconds = 90) => {
      const result = runPilot(world, seconds);
      if (result.over) endGame(result.over);
      return result;
    },
    // v4: the rank medal for the current score (S/A/B/C), for the play-test
    // and for any screen that wants to grade the run without reading pixels.
    medal: () => rankMedal(world.state.score),
  };

  announce('Gobble Run. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
