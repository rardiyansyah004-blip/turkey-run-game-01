// main.js — Wattle's Great Escape: the game loop and the run itself.
// One file, one job: own the state machine (title / play / caught /
// escaped), wire the turkey, farmer, dog, stages, kitchen and HUD together,
// and score the run. Everything visual lives in the other files.

import { STAGES, TUNING } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createTurkey } from './turkey.js';
import { createFarmer } from './farmer.js';
import { createDog } from './dog.js';
import { buildStage } from './stages.js';
import { buildKitchenHazards } from './kitchen.js';
import { createHud } from './hud.js';
import { createRender } from './render.js';
import { setupShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

const canvas = document.getElementById('game');
const render = createRender(canvas);
const hud = createHud();
const input = createInput();
const audio = createAudio();
const turkey = createTurkey();
const farmer = createFarmer();
const dog = createDog();

const game = {
  screen: 'title', // title | play | caught | escaped
  stageIndex: 0,
  stage: null,
  kitchen: null,
  score: 0,
  distance: 0,
  hearts: TUNING.hearts,
  gobbleCooldown: 0,
  stageStartZ: 26,
  frozen: false,
  time: 0,
};

function stageWaypoints(kind) {
  // Patrol routes differ per stage so the farmer is never predictable.
  const routes = {
    farmer: [
      [[-12, -14], [12, -14], [12, 14], [-12, 14]],
      [[-16, -20], [14, 8], [-8, 18], [16, -6]],
      [[-10, -24], [10, -24], [0, 0], [-14, 10]],
      [[-18, -10], [18, -18], [8, 16], [-14, -4]],
      [[-12, -20], [12, -20], [12, 20], [-12, 20]],
      [[-14, -24], [14, -24], [0, -8], [-16, 6]],
    ],
    dog: [
      [[12, -12], [-12, 12]],
      [[16, -16], [-16, 16]],
      [[14, -8], [-14, -20]],
      [[-16, -14], [16, 14]],
      [[12, -22], [-12, 18]],
      [[16, -12], [-16, 8]],
    ],
  };
  return routes[kind][game.stageIndex % routes[kind].length];
}

function loadStage(index) {
  if (game.stage) render.scene.remove(game.stage.group);
  if (game.kitchen) render.scene.remove(game.kitchen.group);
  game.stageIndex = index;
  game.stage = buildStage(index);
  render.scene.add(game.stage.group);
  render.setSky(game.stage.def.sky);
  game.kitchen = null;
  if (game.stage.def.oven) {
    game.kitchen = buildKitchenHazards();
    render.scene.add(game.kitchen.group);
  }
  turkey.reset(0, 26);
  const fw = stageWaypoints('farmer');
  farmer.reset(fw, fw[0][0], fw[0][1]);
  const dw = stageWaypoints('dog');
  dog.reset(dw, dw[0][0], dw[0][1]);
  // Biscuit only joins from the cornfield onward.
  dog.mesh.group.visible = game.stage.def.dog;
  game.stageStartZ = 26;
  game.gobbleCooldown = 0;
  hud.showBanner(game.stage.def.name, game.stage.def.sub);
}

function startRun() {
  game.score = 0;
  game.distance = 0;
  game.hearts = TUNING.hearts;
  game.screen = 'play';
  loadStage(0);
  hud.showScreen('play');
  hud.setStats('escaped', []);
  audio.unlock();
}

function endRun(escaped) {
  game.screen = escaped ? 'escaped' : 'caught';
  const lines = [
    ['Final score', String(game.score)],
    ['Distance run', `${Math.round(game.distance)} m`],
    ['Stage reached', game.stage.def.name],
    ['Corn & feathers', `${game.cornEaten || 0} corn · ${game.feathersEaten || 0} feathers`],
  ];
  if (escaped) {
    hud.setStats('escaped', lines);
    hud.showScreen('escaped');
    audio.escaped();
  } else {
    hud.setStats('caught', lines);
    hud.showScreen('caught');
    audio.caught();
  }
  document.getElementById('status').textContent = escaped
    ? `Freedom! Wattle escaped with ${game.score} points.`
    : `Caught on ${game.stage.def.name} with ${game.score} points.`;
}

function hurt(source) {
  if (turkey.state.invulnerable > 0 || game.screen !== 'play') return;
  game.hearts -= 1;
  turkey.state.invulnerable = TUNING.hurtInvulnerable;
  audio.hurt();
  // Knockback: shove Wattle away from whatever hurt him.
  const from = source === 'farmer' ? farmer.state.pos : source === 'dog' ? dog.state.pos : null;
  if (from) {
    const dx = turkey.state.pos.x - from.x;
    const dz = turkey.state.pos.z - from.z;
    const d = Math.hypot(dx, dz) || 1;
    turkey.state.pos.x += (dx / d) * 3;
    turkey.state.pos.z += (dz / d) * 3;
  }
  hud.showAlert(game.hearts > 0 ? 'OUCH! Wattle got hurt!' : 'CAUGHT!');
  if (game.hearts <= 0) endRun(false);
}

function tryHide() {
  if (game.screen !== 'play') return;
  if (turkey.state.hidden) {
    turkey.state.hidden = false;
    hud.showAlert('Out of hiding — run!');
    return;
  }
  for (const spot of game.stage.hideSpots) {
    if (Math.hypot(turkey.state.pos.x - spot.x, turkey.state.pos.z - spot.z) < spot.r) {
      turkey.state.hidden = true;
      audio.hide();
      hud.showAlert('HIDDEN in the hay — they lost you!');
      return;
    }
  }
  hud.showAlert('No haystack here — find one to hide!');
}

function tryGobble() {
  if (game.screen !== 'play' || game.gobbleCooldown > 0) return;
  game.gobbleCooldown = TUNING.gobbleCooldown;
  audio.gobble();
  hud.showAlert('GOBBLE-GOBBLE! The farmer stumbles back!');
  // The shout shoves both pursuers away and breaks their chase.
  for (const pursuer of [farmer, dog]) {
    const dx = pursuer.state.pos.x - turkey.state.pos.x;
    const dz = pursuer.state.pos.z - turkey.state.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    pursuer.state.pos.x += (dx / d) * TUNING.gobblePush;
    pursuer.state.pos.z += (dz / d) * TUNING.gobblePush;
    pursuer.state.mode = pursuer === farmer ? 'search' : 'patrol';
    if (pursuer === farmer) pursuer.state.searchTimer = 2;
  }
}

function blockedByCollider(x, z) {
  for (const c of game.stage.colliders) {
    if (Math.hypot(x - c.x, z - c.z) < c.r + TUNING.turkeyRadius * 0.7) return true;
  }
  if (game.kitchen && Math.hypot(x - game.kitchen.tableCollider.x, z - game.kitchen.tableCollider.z) < game.kitchen.tableCollider.r) return true;
  return false;
}

function collectPickups() {
  for (const p of game.stage.pickups) {
    if (p.taken) continue;
    if (Math.hypot(turkey.state.pos.x - p.x, turkey.state.pos.z - p.z) < 1.6) {
      p.taken = true;
      if (p.mesh) p.mesh.visible = false;
      if (p.kind === 'corn') {
        game.score += TUNING.cornScore;
        game.cornEaten = (game.cornEaten || 0) + 1;
        audio.pickup();
      } else {
        game.score += TUNING.featherScore;
        game.feathersEaten = (game.feathersEaten || 0) + 1;
        audio.feather();
        hud.showAlert('GOLDEN FEATHER! +200');
      }
    }
  }
}

function updatePlay(dt) {
  game.time += dt;
  if (game.gobbleCooldown > 0) game.gobbleCooldown -= dt;

  if (input.takePressed('h')) tryHide();
  if (input.takePressed('g')) tryGobble();

  const travelled = turkey.state.hidden ? 0 : turkey.update(dt, input, audio, blockedByCollider);
  game.distance += travelled;

  // Pickups spin and bob while they wait to be eaten.
  for (const p of game.stage.pickups) {
    if (p.taken || !p.mesh) continue;
    if (p.kind === 'feather') {
      p.mesh.rotation.y += dt * 2;
      p.mesh.position.y = 1.4 + Math.sin(game.time * 3 + p.x) * 0.2;
    } else {
      p.mesh.rotation.y += dt * 0.8;
    }
  }

  farmer.update(dt, turkey, audio);
  if (game.stage.def.dog) dog.update(dt, turkey);

  // Caught by a pursuer?
  if (!turkey.state.hidden) {
    if (Math.hypot(turkey.state.pos.x - farmer.state.pos.x, turkey.state.pos.z - farmer.state.pos.z) < 1.5) hurt('farmer');
    else if (game.stage.def.dog && Math.hypot(turkey.state.pos.x - dog.state.pos.x, turkey.state.pos.z - dog.state.pos.z) < 1.4) hurt('dog');
  }

  // Kitchen hazards: oven heat and the sweeping knife.
  if (game.kitchen) {
    const knife = game.kitchen.update(dt);
    const hazard = game.kitchen.hazardAt(turkey.state.pos.x, turkey.state.pos.z, knife);
    if (hazard === 'oven') hud.showAlert('TOO HOT! Get away from the oven!');
    if (hazard) hurt(hazard);
  }

  collectPickups();

  // Reached the Freedom Gate?
  if (turkey.state.pos.z <= -TUNING.arenaLength / 2 + 2.5) {
    game.score += TUNING.stageBonus;
    audio.stageClear();
    if (game.stageIndex >= STAGES.length - 1) {
      endRun(true);
    } else {
      hud.showBanner('STAGE CLEAR!', `+${TUNING.stageBonus} points — keep running!`);
      loadStage(game.stageIndex + 1);
    }
  }

  const stageProgress = Math.min(1, Math.max(0, (game.stageStartZ - turkey.state.pos.z) / (TUNING.arenaLength - 4)));
  hud.updateScore(
    game.score, game.distance, game.hearts,
    game.stage.def.name, stageProgress,
    turkey.state.stamina, game.gobbleCooldown <= 0,
  );
  render.followCamera(dt, turkey.state.pos, turkey.state.facing, false);
}

function updateTitle(dt) {
  // The title screen idles over the farmyard: the farmer patrols, Wattle waits.
  farmer.update(dt, turkey, null);
  render.followCamera(dt, turkey.state.pos, 0, false);
}

// --- Start / restart wiring: keyboard and mouse both work. ---
document.getElementById('btn-start').addEventListener('click', startRun);
document.getElementById('btn-retry').addEventListener('click', startRun);
document.getElementById('btn-again').addEventListener('click', startRun);
document.getElementById('hud-mute').addEventListener('click', () => {
  hud.setMuteLabel(audio.toggleMute());
});
input.onAnyKey((k) => {
  audio.unlock();
  if (k === 'm') hud.setMuteLabel(audio.toggleMute());
  if (game.screen === 'title' && (k === 'enter' || k === 'space')) startRun();
  else if ((game.screen === 'caught' || game.screen === 'escaped') && k === 'r') startRun();
});

// --- Boot: build the farmyard behind the title screen. ---
game.cornEaten = 0;
game.feathersEaten = 0;
loadStage(0);
hud.showScreen('title');
render.scene.add(turkey.mesh.group);
render.scene.add(farmer.mesh.group);
render.scene.add(farmer.cone);
render.scene.add(dog.mesh.group);
turkey.reset(0, 26);
turkey.mesh.group.position.set(0, 0, 26);

// Screenshot mode: pose a frozen scene for the judge's contact sheet.
if (shotName) {
  setupShot({ game, turkey, farmer, dog, hud, render, loadStage, startRun, endRun }, shotName);
  game.frozen = true;
  hud.showScreen(game.screen === 'play' ? 'play' : game.screen);
}

// --- The loop. ---
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (!game.frozen) {
    if (game.screen === 'play') updatePlay(dt);
    else if (game.screen === 'title') updateTitle(dt);
  }
  render.renderer.render(render.scene, render.camera);
}
requestAnimationFrame(frame);
