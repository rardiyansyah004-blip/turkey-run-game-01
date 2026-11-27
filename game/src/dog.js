// dog.js — Biscuit the farm dog: her low-poly body and her hunt.
// One file, one job: build the dog, patrol, and chase fast with a short
// sight line. She is quicker than the farmer but loses the scent sooner.

import { TUNING } from './config.js';

function mat(color, opts) {
  return new THREE.MeshLambertMaterial(Object.assign({ color }, opts || {}));
}

export function buildDogMesh() {
  const g = new THREE.Group();
  const tan = mat(0xb07a3a);
  const dark = mat(0x7a4a21);
  const cream = mat(0xf2e3c2);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 1.3), tan);
  body.position.y = 0.62;
  body.castShadow = true;
  g.add(body);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.4), cream);
  chest.position.set(0, 0.58, 0.6);
  g.add(chest);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 0.55), tan);
  head.position.set(0, 0.95, 0.85);
  head.castShadow = true;
  g.add(head);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.35), dark);
  snout.position.set(0, 0.88, 1.2);
  g.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), mat(0x1a1a1a));
  nose.position.set(0, 0.92, 1.38);
  g.add(nose);
  // Floppy ears and a wagging tail.
  const ears = [];
  [-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.3), dark);
    ear.position.set(0.3 * s, 1.05, 0.8);
    ear.rotation.z = 0.25 * s;
    g.add(ear);
    ears.push(ear);
  });
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.6, 6), dark);
  tail.position.set(0, 0.95, -0.75);
  tail.rotation.x = -0.7;
  g.add(tail);
  // Four quick legs.
  const legs = [];
  [[-0.24, 0.45], [0.24, 0.45], [-0.24, -0.45], [0.24, -0.45]].forEach(([x, z]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.55, 6), dark);
    leg.position.set(x, 0.28, z);
    g.add(leg);
    legs.push(leg);
  });
  return { group: g, legs, tail };
}

export function createDog() {
  const mesh = buildDogMesh();
  const state = {
    mesh,
    pos: new THREE.Vector3(10, 0, 8),
    facing: 0,
    mode: 'patrol', // patrol | chase
    waypointIndex: 0,
    waypoints: [],
    loseTimer: 0,
    runPhase: 0,
  };

  function reset(waypoints, x, z) {
    state.waypoints = waypoints || [[12, -12], [-12, 12]];
    state.waypointIndex = 0;
    state.pos.set(x === undefined ? 10 : x, 0, z === undefined ? 8 : z);
    state.mode = 'patrol';
    state.loseTimer = 0;
  }

  function canSee(turkeyPos, hidden) {
    if (hidden) return false;
    const dist = Math.hypot(turkeyPos.x - state.pos.x, turkeyPos.z - state.pos.z);
    return dist < TUNING.dogSight;
  }

  // One AI step. Biscuit has no vision cone — she hunts by smell, so any
  // turkey inside her short range sets her off, and she gives up quickly.
  function update(dt, turkey) {
    const tPos = turkey.state.pos;
    const sees = canSee(tPos, turkey.state.hidden);
    if (sees) {
      state.mode = 'chase';
      state.loseTimer = 1.2;
    } else if (state.mode === 'chase') {
      state.loseTimer -= dt;
      if (state.loseTimer <= 0) state.mode = 'patrol';
    }

    let target;
    let speed = TUNING.dogWalk;
    if (state.mode === 'chase') {
      target = { x: tPos.x, z: tPos.z };
      speed = TUNING.dogChase;
    } else {
      const wp = state.waypoints[state.waypointIndex];
      target = { x: wp[0], z: wp[1] };
      if (Math.hypot(wp[0] - state.pos.x, wp[1] - state.pos.z) < 1.5) {
        state.waypointIndex = (state.waypointIndex + 1) % state.waypoints.length;
      }
    }
    const dx = target.x - state.pos.x;
    const dz = target.z - state.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.05) {
      const step = Math.min(d, speed * dt);
      state.pos.x += (dx / d) * step;
      state.pos.z += (dz / d) * step;
      const want = Math.atan2(dx, dz);
      let diff = want - state.facing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      state.facing += diff * Math.min(1, dt * 10);
    }
    state.runPhase += dt * (6 + speed * 1.4);
    mesh.group.position.set(state.pos.x, 0, state.pos.z);
    mesh.group.rotation.y = state.facing;
    const swing = Math.sin(state.runPhase) * (state.mode === 'chase' ? 0.9 : 0.35);
    mesh.legs[0].rotation.x = swing;
    mesh.legs[3].rotation.x = swing;
    mesh.legs[1].rotation.x = -swing;
    mesh.legs[2].rotation.x = -swing;
    mesh.tail.rotation.z = Math.sin(state.runPhase * 0.7) * 0.4;
  }

  return { state, mesh, reset, update, canSee };
}
