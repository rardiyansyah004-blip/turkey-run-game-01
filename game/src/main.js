// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. The game moves between five screens: title, play, paused, caught
// and escaped. A gobble greets every run.
//
// ?seed=N fixes the farm's pattern. ?shot=start|play|caught|escaped|night (with
// &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
//
// window.__game is a small handle for play-testing: { state, screen(), start(),
// forceCaught(), forceEscaped(), score() }.
//
// Two subtleties worth keeping. First, a pointer click queues JUMP and CONFIRM at
// once, so the loop checks whether the click landed on the mute or pause button
// before anything else: a button click is spent there and never also jumps. Second,
// that hit test only runs when the presses actually came from a pointer — a Space
// press must never mute just because the mouse happens to rest on the mute button.
// Movement presses are re-queued for step(), which reads them in step with the
// world, so a jump pressed between two frames fires on the very next step.
//
// The music quickens as the level rises, and a warning cluck sounds the first time
// each run the farmer closes inside the danger gap.
import { BEST_KEY, FARMER, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_CORN, EVENT_ESCAPED, EVENT_FEATHER, EVENT_HIT, EVENT_JUMP, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_DOWN, ACTION_JUMP, ACTION_MUTE, ACTION_PAUSE, ACTION_UP, createInput } from './input.js';
import { createRenderer, SCREEN_CAUGHT, SCREEN_ESCAPED, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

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

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { muted: audio.muted }, world.jumpHeight());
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
    announce('Playing. Three lives. Reach the forest at 1500 metres.');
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
    announce(
      kind === 'escaped'
        ? `Escaped! Score ${Math.floor(world.state.score)}. Best ${best}.`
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
    if (screen === SCREEN_TITLE || screen === SCREEN_CAUGHT || screen === SCREEN_ESCAPED) {
      if (actions & (ACTION_CONFIRM | ACTION_JUMP)) startGame();
      return true;
    }
    // In play, movement presses belong to step(): give them back untouched.
    input.queue(actions & (ACTION_JUMP | ACTION_CONFIRM | ACTION_UP | ACTION_DOWN));
    return false;
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { up: false, down: false, jump: false, strafe: 0 }, true);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const actions = input.takeActions();
    const cmd = {
      // Lane changes are edge-triggered: one press, one lane. Holding the key
      // does not keep hopping, which would fling Tilly across all three lanes.
      up: Boolean(actions & ACTION_UP),
      down: Boolean(actions & ACTION_DOWN),
      jump: Boolean(actions & ACTION_JUMP),
      strafe: input.strafe(),
    };
    const events = world.step(STEP, cmd, false);
    if (events & EVENT_JUMP) audio.jump();
    if (events & EVENT_CORN) audio.corn();
    if (events & EVENT_FEATHER) audio.feather();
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
    renderer.draw(world.state, screen, best, { muted: audio.muted }, world.jumpHeight());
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
    start: () => startGame(),
    forceCaught: () => {
      world.state.lives = 0;
      world.state.over = 'caught';
      endGame('caught');
    },
    forceEscaped: () => {
      world.state.distance = 1500;
      world.state.over = 'escaped';
      endGame('escaped');
    },
  };

  announce('Gobble Run. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
