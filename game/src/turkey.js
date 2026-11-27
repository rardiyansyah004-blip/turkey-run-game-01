// turkey.js — Wattle the turkey: his low-poly body and his movement.
// One file, one job: build the bird, walk/sprint/jump him, and animate
// his waddle, wing-flap and tail fan.

import { TUNING } from './config.js';

function mat(color, opts) {
  return new THREE.MeshLambertMaterial(Object.assign({ color }, opts || {}));
}

export function buildTurkeyMesh() {
  const g = new THREE.Group();
  const brown = mat(0x7a4a21);
  const darkBrown = mat(0x5a3418);
  const cream = mat(0xf2e3c2);
  const red = mat(0xd23b2e);
  const orange = mat(0xe8821e);

  // Body: a plump squashed sphere; head sits high at the front.
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.85, 18, 14), brown);
  body.scale.set(1, 0.95, 1.25);
  body.position.y = 1.05;
  body.castShadow = true;
  g.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 10), cream);
  belly.scale.set(0.9, 0.85, 1);
  belly.position.set(0, 0.85, 0.45);
  g.add(belly);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), mat(0xcf5a3a));
  head.position.set(0, 2.05, 0.75);
  head.castShadow = true;
  g.add(head);
  // Beak + wattle: the turkey's signature red dangle.
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 8), orange);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 2.0, 1.25);
  g.add(beak);
  const wattle = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), red);
  wattle.scale.set(0.7, 1.6, 0.7);
  wattle.position.set(0, 1.78, 1.05);
  g.add(wattle);
  // Eyes: white beads with dark pupils, both sides.
  [-1, 1].forEach((s) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), mat(0xffffff));
    eye.position.set(0.2 * s, 2.18, 1.05);
    g.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), mat(0x1a1a1a));
    pupil.position.set(0.2 * s, 2.18, 1.13);
    g.add(pupil);
  });

  // Tail fan: five bronze feathers fanned behind him.
  const tail = new THREE.Group();
  for (let i = -2; i <= 2; i++) {
    const feather = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), i === 0 ? mat(0x8a5a2b) : darkBrown);
    feather.scale.set(1, 2.2, 0.35);
    feather.position.set(i * 0.34, 0.75 + Math.abs(i) * -0.12, -0.55 - Math.abs(i) * 0.12);
    feather.rotation.x = -0.35;
    feather.rotation.z = -i * 0.28;
    tail.add(feather);
  }
  tail.position.set(0, 1.1, -0.35);
  g.add(tail);

  // Wings, folded at his sides; they flap when he sprints.
  const wings = [];
  [-1, 1].forEach((s) => {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), darkBrown);
    wing.scale.set(0.35, 1.1, 1.4);
    wing.position.set(0.85 * s, 1.15, 0);
    wing.castShadow = true;
    g.add(wing);
    wings.push(wing);
  });

  // Skinny orange legs with three-toed feet.
  const legs = [];
  [-1, 1].forEach((s) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.7, 6), orange);
    leg.position.set(0.32 * s, 0.35, 0);
    g.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.55), orange);
    foot.position.set(0.32 * s, 0.04, 0.12);
    g.add(foot);
    legs.push(leg);
  });

  return { group: g, wings, legs, tail, body };
}

export function createTurkey() {
  const mesh = buildTurkeyMesh();
  const state = {
    mesh,
    pos: new THREE.Vector3(0, 0, 26),
    velY: 0,
    grounded: true,
    facing: 0, // radians, 0 = facing -Z (toward the gate)
    stamina: TUNING.staminaMax,
    sprinting: false,
    hidden: false,
    invulnerable: 0,
    waddle: 0,
    speed: 0,
  };

  function reset(x, z) {
    state.pos.set(x || 0, 0, z === undefined ? 26 : z);
    state.velY = 0;
    state.grounded = true;
    state.stamina = TUNING.staminaMax;
    state.hidden = false;
    state.invulnerable = 0;
    state.facing = 0;
    state.speed = 0;
  }

  // Move Wattle one step: WASD/arrows steer, Shift sprints on stamina,
  // Space jumps. Returns the distance actually travelled this step.
  function update(dt, input, audio, blocked) {
    let mx = input.moveX;
    let mz = input.moveZ;
    const len = Math.hypot(mx, mz);
    if (len > 0) { mx /= len; mz /= len; }
    const wantSprint = input.sprint && len > 0 && state.stamina > 1 && !state.hidden;
    state.sprinting = wantSprint;
    const speed = wantSprint ? TUNING.sprintSpeed : TUNING.walkSpeed;
    if (wantSprint) state.stamina = Math.max(0, state.stamina - TUNING.staminaDrain * dt);
    else state.stamina = Math.min(TUNING.staminaMax, state.stamina + TUNING.staminaRegen * dt);

    // Camera looks down -Z, so "up" (W) runs toward the gate at -Z.
    const dx = mx * speed * dt;
    const dz = mz * speed * dt;
    let nx = state.pos.x + dx;
    let nz = state.pos.z + dz;
    // Arena walls.
    nx = Math.max(-TUNING.arenaHalfWidth, Math.min(TUNING.arenaHalfWidth, nx));
    nz = Math.max(-TUNING.arenaLength / 2 + 2, Math.min(TUNING.arenaLength / 2, nz));
    if (blocked && blocked(nx, nz)) { nx = state.pos.x; nz = state.pos.z; }
    const travelled = Math.hypot(nx - state.pos.x, nz - state.pos.z);
    state.pos.x = nx;
    state.pos.z = nz;
    state.speed = dt > 0 ? travelled / dt : 0;

    if (input.takePressed('space') && state.grounded && !state.hidden) {
      state.velY = TUNING.jumpSpeed;
      state.grounded = false;
      if (audio) audio.jump();
    }
    if (!state.grounded) {
      state.velY -= TUNING.gravity * dt;
      state.pos.y += state.velY * dt;
      if (state.pos.y <= 0) { state.pos.y = 0; state.velY = 0; state.grounded = true; }
    }
    if (state.invulnerable > 0) state.invulnerable -= dt;

    // Face the direction of travel; waddle and flap with speed.
    if (travelled > 0.001) {
      const target = Math.atan2(dx, dz);
      let diff = target - state.facing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      state.facing += diff * Math.min(1, dt * 12);
    }
    state.waddle += dt * (4 + state.speed * 1.1);
    const bob = Math.abs(Math.sin(state.waddle)) * 0.08 * Math.min(1, state.speed / 6);
    mesh.group.position.set(state.pos.x, state.pos.y + bob, state.pos.z);
    mesh.group.rotation.y = state.facing;
    const flap = state.sprinting ? Math.sin(state.waddle * 1.6) * 0.7 : 0;
    mesh.wings[0].rotation.z = 0.15 + flap;
    mesh.wings[1].rotation.z = -0.15 - flap;
    mesh.legs[0].rotation.x = Math.sin(state.waddle) * 0.5 * Math.min(1, state.speed / 6);
    mesh.legs[1].rotation.x = -Math.sin(state.waddle) * 0.5 * Math.min(1, state.speed / 6);
    mesh.group.visible = state.invulnerable > 0 ? (Math.floor(state.invulnerable * 12) % 2 === 0) : true;
    return travelled;
  }

  return { state, mesh, reset, update };
}
