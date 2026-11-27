// kitchen.js — the final stage's hazards: the glowing oven and the
// sweeping carving knife. One file, one job: build them, animate the
// knife's sweep, and report the damage they deal each frame.

import { TUNING } from './config.js';

function mat(color, opts) {
  return new THREE.MeshLambertMaterial(Object.assign({ color }, opts || {}));
}

export function buildKitchenHazards() {
  const group = new THREE.Group();
  const ovens = [];
  const heatZones = []; // {x, z, r} glowing floor patches that scorch

  // Two ovens against the back wall, doors glowing orange.
  [-9, 9].forEach((x) => {
    const oven = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(6, 4.5, 2.5), mat(0x3a3a3a));
    body.position.y = 2.25;
    body.castShadow = true;
    oven.add(body);
    const door = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 2.6),
      new THREE.MeshBasicMaterial({ color: 0xff7a1a }),
    );
    door.position.set(0, 2.0, 1.26);
    oven.add(door);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.25, 0.2), mat(0x999999));
    handle.position.set(0, 3.6, 1.3);
    oven.add(handle);
    oven.position.set(x, 0, -TUNING.arenaLength / 2 + 2.5);
    group.add(oven);
    ovens.push({ group: oven, door });
    heatZones.push({ x, z: -TUNING.arenaLength / 2 + 6, r: 4.2 });
  });
  // Heat shimmer discs on the floor in front of each oven.
  const heatMeshes = heatZones.map((hz) => {
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(hz.r, 24),
      new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(hz.x, 0.05, hz.z);
    group.add(disc);
    return disc;
  });

  // The carving knife: a long steel blade on a rail, sweeping side to side
  // across the middle of the kitchen floor.
  const knife = new THREE.Group();
  const rail = new THREE.Mesh(new THREE.BoxGeometry(40, 0.3, 0.6), mat(0x555555));
  rail.position.set(0, 0.15, -4);
  group.add(rail);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(7, 0.12, 1.1), mat(0xd8d8d8));
  blade.castShadow = true;
  knife.add(blade);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.4, 4), mat(0xd8d8d8));
  tip.rotation.z = -Math.PI / 2;
  tip.position.x = 4.2;
  knife.add(tip);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.3, 0.5), mat(0x2a1a0a));
  handle.position.x = -4.2;
  knife.add(handle);
  knife.position.set(0, 0.5, -4);
  group.add(knife);

  // A kitchen table the turkey can slip under, at the side.
  const table = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(8, 0.3, 3.5), mat(0x8a5a2b));
  top.position.y = 1.6;
  top.castShadow = true;
  table.add(top);
  [[-3.6, -1.4], [3.6, -1.4], [-3.6, 1.4], [3.6, 1.4]].forEach(([x, z]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.6, 0.3), mat(0x6a4a2a));
    leg.position.set(x, 0.8, z);
    table.add(leg);
  });
  table.position.set(16, 0, 12);
  group.add(table);

  const state = { time: 0, knifeX: 0 };
  return {
    group, heatZones, heatMeshes,
    tableCollider: { x: 16, z: 12, r: 4.2 },
    // Animate the knife sweep and the oven glow. Returns the knife's
    // current footprint {x, z, halfLen} for collision checks.
    update(dt) {
      state.time += dt;
      const sweep = Math.sin(state.time * 0.9) * 15;
      state.knifeX = sweep;
      knife.position.x = sweep;
      knife.rotation.y = Math.sin(state.time * 0.9) * 0.12;
      heatMeshes.forEach((m, i) => {
        m.material.opacity = 0.16 + 0.1 * Math.sin(state.time * 3 + i * 2);
      });
      ovens.forEach((o, i) => {
        o.door.material.color.setHex(i % 2 ? 0xff7a1a : 0xff9a2a);
      });
      return { x: sweep, z: -4, halfLen: 4.6 };
    },
    // Is the turkey standing in a scorch zone or under the knife?
    hazardAt(x, z, knifeFootprint) {
      for (const hz of heatZones) {
        if (Math.hypot(x - hz.x, z - hz.z) < hz.r) return 'oven';
      }
      if (knifeFootprint && Math.abs(z - knifeFootprint.z) < 1.2 && Math.abs(x - knifeFootprint.x) < knifeFootprint.halfLen) return 'knife';
      return null;
    },
  };
}
