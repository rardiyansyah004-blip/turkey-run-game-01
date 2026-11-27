// farmer.js — Farmer Bramwell: his low-poly body and his hunt.
// One file, one job: patrol waypoints, spot the turkey inside his vision
// cone, chase, search the last seen spot, and corner the bird.

import { TUNING } from './config.js';

function mat(color, opts) {
  return new THREE.MeshLambertMaterial(Object.assign({ color }, opts || {}));
}

export function buildFarmerMesh() {
  const g = new THREE.Group();
  const shirt = mat(0xb03a2e);
  const overalls = mat(0x2e5a8a);
  const skin = mat(0xe8b98a);
  const straw = mat(0xe8c84a);

  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.45), overalls);
  legs.position.y = 0.45;
  legs.castShadow = true;
  g.add(legs);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.9, 0.6), shirt);
  torso.position.y = 1.35;
  torso.castShadow = true;
  g.add(torso);
  const bib = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.55, 0.1), overalls);
  bib.position.set(0, 1.35, 0.32);
  g.add(bib);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 10), skin);
  head.position.y = 2.15;
  head.castShadow = true;
  g.add(head);
  // Straw hat: wide brim + dome, slightly tilted.
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.06, 16), straw);
  brim.position.y = 2.42;
  brim.rotation.z = 0.08;
  g.add(brim);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), straw);
  dome.position.y = 2.42;
  dome.rotation.z = 0.08;
  g.add(dome);
  // Moustache and angry brows.
  const mo = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.08), mat(0x6a4a2a));
  mo.position.set(0, 2.05, 0.36);
  g.add(mo);
  // Arms; right arm carries a pitchfork.
  const arms = [];
  [-1, 1].forEach((s) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.85, 0.22), shirt);
    arm.position.set(0.62 * s, 1.35, 0);
    g.add(arm);
    arms.push(arm);
  });
  const fork = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.9, 6), mat(0x8a5a2b));
  fork.add(handle);
  for (let i = -1; i <= 1; i++) {
    const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.01, 0.4, 5), mat(0x999999));
    prong.position.set(i * 0.09, 1.1, 0);
    fork.add(prong);
  }
  fork.position.set(0.72, 1.5, 0.25);
  fork.rotation.x = 0.25;
  g.add(fork);
  return { group: g, arms };
}

// Vision cone: a translucent wedge on the ground showing where he looks.
// Amber while patrolling, red while chasing. The wedge geometry is baked
// flat and pointing +Z, so a pivot group's Y rotation aims it.
function buildVisionCone() {
  const shape = new THREE.Shape();
  const R = TUNING.farmerSight;
  const a = TUNING.farmerConeHalfAngle;
  shape.moveTo(0, 0);
  shape.absarc(0, 0, R, Math.PI / 2 - a, Math.PI / 2 + a, false);
  shape.lineTo(0, 0);
  const geo = new THREE.ShapeGeometry(shape, 20);
  geo.rotateX(Math.PI / 2);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xffc21a, transparent: true, opacity: 0.22,
    side: THREE.DoubleSide, depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, coneMat);
  mesh.position.y = 0.06;
  const pivot = new THREE.Group();
  pivot.add(mesh);
  pivot.userData.mesh = mesh;
  pivot.userData.material = coneMat;
  return pivot;
}

export function createFarmer() {
  const mesh = buildFarmerMesh();
  const cone = buildVisionCone();
  const state = {
    mesh, cone,
    pos: new THREE.Vector3(-8, 0, 0),
    facing: 0,
    mode: 'patrol', // patrol | chase | search
    waypoints: [],
    waypointIndex: 0,
    lastSeen: new THREE.Vector3(),
    searchTimer: 0,
    walkPhase: 0,
  };

  function reset(waypoints, x, z) {
    state.waypoints = waypoints || [[-10, -10], [10, -10], [10, 10], [-10, 10]];
    state.waypointIndex = 0;
    state.pos.set(x === undefined ? -8 : x, 0, z === undefined ? 0 : z);
    state.mode = 'patrol';
    state.facing = 0;
    state.searchTimer = 0;
  }

  function canSee(turkeyPos, hidden) {
    if (hidden) return false;
    const dx = turkeyPos.x - state.pos.x;
    const dz = turkeyPos.z - state.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > TUNING.farmerSight) return false;
    const toTarget = Math.atan2(dx, dz);
    let diff = toTarget - state.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return Math.abs(diff) < TUNING.farmerConeHalfAngle;
  }

  // One AI step. Returns 'spotted' the frame the farmer first sees Wattle.
  function update(dt, turkey, audio) {
    let spottedNow = false;
    const tPos = turkey.state.pos;
    const dist = Math.hypot(tPos.x - state.pos.x, tPos.z - state.pos.z);
    const sees = canSee(tPos, turkey.state.hidden);

    if (sees) {
      if (state.mode !== 'chase') spottedNow = true;
      state.mode = 'chase';
      state.lastSeen.copy(tPos);
      state.searchTimer = 0;
    } else if (state.mode === 'chase') {
      state.mode = 'search';
      state.searchTimer = 3;
    }

    let target = null;
    let speed = TUNING.farmerWalk;
    if (state.mode === 'patrol') {
      const wp = state.waypoints[state.waypointIndex];
      target = { x: wp[0], z: wp[1] };
      if (Math.hypot(wp[0] - state.pos.x, wp[1] - state.pos.z) < 1.2) {
        state.waypointIndex = (state.waypointIndex + 1) % state.waypoints.length;
      }
    } else if (state.mode === 'chase') {
      target = { x: tPos.x, z: tPos.z };
      speed = TUNING.farmerChase;
      // Cornering: when close, he cuts toward where the turkey is heading.
      if (dist < 6 && turkey.state.speed > 4) {
        target.x += Math.sin(turkey.state.facing) * 2.5;
        target.z += Math.cos(turkey.state.facing) * 2.5;
      }
    } else {
      target = { x: state.lastSeen.x, z: state.lastSeen.z };
      speed = TUNING.farmerWalk * 1.3;
      state.searchTimer -= dt;
      if (state.searchTimer <= 0) state.mode = 'patrol';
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
      state.facing += diff * Math.min(1, dt * 8);
    }
    state.walkPhase += dt * (4 + speed);
    mesh.group.position.set(state.pos.x, Math.abs(Math.sin(state.walkPhase)) * 0.05, state.pos.z);
    mesh.group.rotation.y = state.facing;
    mesh.arms[0].rotation.x = Math.sin(state.walkPhase) * 0.5;
    mesh.arms[1].rotation.x = -Math.sin(state.walkPhase) * 0.5;
    cone.position.set(state.pos.x, 0, state.pos.z);
    cone.rotation.y = state.facing;
    cone.userData.material.color.setHex(state.mode === 'chase' ? 0xff3b1a : 0xffc21a);
    cone.userData.material.opacity = state.mode === 'chase' ? 0.34 : 0.2;
    if (spottedNow && audio) audio.spotted();
    return spottedNow;
  }

  return { state, mesh, cone, reset, update, canSee };
}
