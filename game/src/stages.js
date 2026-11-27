// stages.js — the six stages of the escape, farmyard to kitchen.
// One file, one job: turn a STAGES table row into meshes, fences,
// haystacks, corn, trees, pickups and the glowing exit gate, and hand the
// main loop the colliders, hide spots and pickups it needs.

import { STAGES, TUNING } from './config.js';

function mat(color, opts) {
  return new THREE.MeshLambertMaterial(Object.assign({ color }, opts || {}));
}

// Deterministic pseudo-random from a seed, so every run of a stage looks
// the same until the player changes it.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildHaystack(x, z, scale) {
  const g = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.7 * scale, 2.4 * scale, 10), mat(0xe0b93c));
  cone.position.y = 1.2 * scale;
  cone.castShadow = true;
  g.add(cone);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.1 * scale, 1.2 * scale, 10), mat(0xc9a24b));
  cap.position.y = 2.1 * scale;
  g.add(cap);
  g.position.set(x, 0, z);
  return g;
}

function buildCornPlant(x, z, rand) {
  const g = new THREE.Group();
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.6, 6), mat(0x5a8a2f));
  stalk.position.y = 1.3;
  g.add(stalk);
  [-1, 1].forEach((s) => {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.3), mat(0x6a9a35));
    leaf.position.set(0.4 * s, 1.7 + rand() * 0.5, 0);
    leaf.rotation.z = 0.5 * s;
    g.add(leaf);
  });
  const cob = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.7, 8), mat(0xf2c230));
  cob.position.set(0.15, 1.9, 0.1);
  cob.rotation.z = 0.3;
  g.add(cob);
  g.position.set(x, 0, z);
  return g;
}

function buildTree(x, z, rand) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 2.2, 7), mat(0x6a4a2a));
  trunk.position.y = 1.1;
  trunk.castShadow = true;
  g.add(trunk);
  const crown = new THREE.Mesh(new THREE.SphereGeometry(1.7, 12, 10), mat(0xc96a1e));
  crown.position.y = 3.1;
  crown.scale.y = 0.85;
  crown.castShadow = true;
  g.add(crown);
  // A few apples in the crown.
  for (let i = 0; i < 5; i++) {
    const apple = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), mat(0xd23b2e));
    const a = rand() * Math.PI * 2;
    apple.position.set(Math.cos(a) * 1.2, 2.6 + rand() * 1.1, Math.sin(a) * 1.2);
    g.add(apple);
  }
  g.position.set(x, 0, z);
  return g;
}

function buildFenceRun(x1, z1, x2, z2) {
  const g = new THREE.Group();
  const len = Math.hypot(x2 - x1, z2 - z1);
  const n = Math.max(2, Math.round(len / 2.2));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.3, 0.22), mat(0x8a5a2b));
    post.position.set(x1 + (x2 - x1) * t, 0.65, z1 + (z2 - z1) * t);
    post.castShadow = true;
    g.add(post);
  }
  const railLen = len;
  const angle = Math.atan2(x2 - x1, z2 - z1);
  [0.55, 1.05].forEach((y) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, railLen), mat(0x9a6a35));
    rail.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
    rail.rotation.y = angle;
    g.add(rail);
  });
  return g;
}

function buildGate() {
  // The Freedom Gate: two green posts, a glowing arch, a shimmering portal.
  const g = new THREE.Group();
  const postMat = mat(0x2e7a3a);
  [-2.2, 2.2].forEach((x) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 4.2, 8), postMat);
    post.position.set(x, 2.1, 0);
    post.castShadow = true;
    g.add(post);
  });
  const arch = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.28, 10, 20, Math.PI), postMat);
  arch.position.y = 4.2;
  g.add(arch);
  const portal = new THREE.Mesh(
    new THREE.PlaneGeometry(4.0, 4.0),
    new THREE.MeshBasicMaterial({ color: 0x9fe8a8, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
  );
  portal.position.y = 2.1;
  g.add(portal);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.8, 0.15), mat(0xf2e3c2));
  sign.position.y = 5.0;
  g.add(sign);
  g.position.set(0, 0, -TUNING.arenaLength / 2 + 1);
  return { group: g, portal };
}

export function buildStage(index) {
  const def = STAGES[index];
  const rand = mulberry32(1000 + index * 77);
  const group = new THREE.Group();
  const colliders = []; // {x, z, r} circles the turkey cannot walk through
  const hideSpots = []; // {x, z, r} haystacks / bushes to hide in
  const pickups = [];   // {kind, mesh, x, z, taken}

  // Ground: one big autumn field, plus a dirt track down the middle.
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(TUNING.arenaHalfWidth * 2 + 8, TUNING.arenaLength + 8),
    mat(def.ground),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);
  const track = new THREE.Mesh(
    new THREE.PlaneGeometry(7, TUNING.arenaLength + 8),
    mat(0x8a6a3a),
  );
  track.rotation.x = -Math.PI / 2;
  track.position.y = 0.01;
  track.receiveShadow = true;
  group.add(track);

  // Side fences frame the run.
  const W = TUNING.arenaHalfWidth;
  const L = TUNING.arenaLength / 2;
  group.add(buildFenceRun(-W, -L, -W, L));
  group.add(buildFenceRun(W, -L, W, L));
  group.add(buildFenceRun(-W, L, W, L));

  // Scattered scenery, seeded so the stage is the same every run.
  const placed = [];
  function freeSpot(x, z, r) {
    if (Math.abs(x) < 4 && Math.abs(z - 26) < 4) return false; // keep the start clear
    for (const p of placed) if (Math.hypot(p.x - x, p.z - z) < p.r + r + 1.5) return false;
    placed.push({ x, z, r });
    return true;
  }
  for (let i = 0; i < def.haystacks; i++) {
    const x = (rand() * 2 - 1) * (W - 6);
    const z = (rand() * 2 - 1) * (L - 8);
    if (!freeSpot(x, z, 1.8)) continue;
    group.add(buildHaystack(x, z, 1));
    colliders.push({ x, z, r: 1.5 });
    hideSpots.push({ x, z, r: 2.2 });
  }
  for (let i = 0; i < def.corn; i++) {
    const x = (rand() * 2 - 1) * (W - 3);
    const z = (rand() * 2 - 1) * (L - 4);
    if (!freeSpot(x, z, 0.8)) continue;
    group.add(buildCornPlant(x, z, rand));
    pickups.push({ kind: 'corn', x, z, taken: false, mesh: null });
  }
  for (let i = 0; i < def.trees; i++) {
    const x = (rand() * 2 - 1) * (W - 5);
    const z = (rand() * 2 - 1) * (L - 6);
    if (!freeSpot(x, z, 1.6)) continue;
    group.add(buildTree(x, z, rand));
    colliders.push({ x, z, r: 0.7 });
  }
  // Golden feathers: the big pickups, floating and spinning.
  for (let i = 0; i < def.feathers; i++) {
    const x = (rand() * 2 - 1) * (W - 8);
    const z = (rand() * 2 - 1) * (L - 10);
    const feather = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.12, 8, 16),
      new THREE.MeshLambertMaterial({ color: 0xffd24a, emissive: 0x8a6a00 }),
    );
    feather.position.set(x, 1.4, z);
    feather.rotation.x = Math.PI / 3;
    group.add(feather);
    pickups.push({ kind: 'feather', x, z, taken: false, mesh: feather });
  }
  // Corn pickups get a visible cob mesh at their spot.
  for (const p of pickups) {
    if (p.kind !== 'corn') continue;
    const cob = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.9, 8), mat(0xf2c230));
    cob.position.set(p.x, 0.9, p.z);
    cob.rotation.z = 0.4;
    group.add(cob);
    p.mesh = cob;
  }

  const gate = buildGate();
  group.add(gate.group);

  return { def, group, colliders, hideSpots, pickups, gate, rand };
}
