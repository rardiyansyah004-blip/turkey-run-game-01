// config.js — tuning constants, the autumn palette and the six-stage table
// for Wattle's Great Escape. One file, one job: every number the game
// balances on lives here so the other files can stay about behaviour.

export const PALETTE = {
  skyFarm: 0xf7c873,
  skyKitchen: 0x8a4b2d,
  groundFarm: 0xb98a4a,
  groundCorn: 0xc9a24b,
  groundBarn: 0xa8763e,
  groundOrchard: 0x9a8a3f,
  groundHouse: 0x7d5a3c,
  groundKitchen: 0x6b4a3a,
  fence: 0x8a5a2b,
  hay: 0xe0b93c,
  cornLeaf: 0x5a8a2f,
  cornCob: 0xf2c230,
  feather: 0xffd24a,
  ovenGlow: 0xff7a1a,
  danger: 0xd23b2e,
};

export const TUNING = {
  walkSpeed: 9,
  sprintSpeed: 14.5,
  staminaMax: 100,
  staminaDrain: 34,
  staminaRegen: 22,
  jumpSpeed: 8.5,
  gravity: 24,
  turkeyRadius: 0.9,
  hearts: 3,
  farmerWalk: 4.2,
  farmerChase: 8.6,
  farmerSight: 17,
  farmerConeHalfAngle: 0.55,
  dogWalk: 5.2,
  dogChase: 11.5,
  dogSight: 11,
  gobbleCooldown: 5,
  gobblePush: 9,
  cornScore: 50,
  featherScore: 200,
  stageBonus: 500,
  hurtInvulnerable: 1.6,
  arenaHalfWidth: 26,
  arenaLength: 64,
};

// STAGES — the escape route, farmyard to freedom. Each stage names its look,
// its scenery counts and its hazards; stages.js turns this table into meshes.
export const STAGES = [
  {
    key: 'farmyard', name: 'STAGE 1 — FARMYARD', sub: 'Dawn. Slip past Farmer Bramwell.',
    sky: 0xf7c873, ground: 0xb98a4a, fences: 14, haystacks: 4, corn: 10, feathers: 2,
    trees: 0, farmer: true, dog: false, oven: false, knife: false,
  },
  {
    key: 'cornfield', name: 'STAGE 2 — CORNFIELD', sub: 'Tall corn hides you. The dog is out.',
    sky: 0xf2b95c, ground: 0xc9a24b, fences: 8, haystacks: 3, corn: 46, feathers: 3,
    trees: 0, farmer: true, dog: true, oven: false, knife: false,
  },
  {
    key: 'barn', name: 'STAGE 3 — THE BARN', sub: 'Hay everywhere. Stay out of the lamplight.',
    sky: 0xe89a4a, ground: 0xa8763e, fences: 6, haystacks: 8, corn: 6, feathers: 3,
    trees: 0, farmer: true, dog: true, oven: false, knife: false,
  },
  {
    key: 'orchard', name: 'STAGE 4 — ORCHARD', sub: 'Apples to grab, branches to dodge.',
    sky: 0xeda94f, ground: 0x9a8a3f, fences: 10, haystacks: 3, corn: 8, feathers: 4,
    trees: 12, farmer: true, dog: true, oven: false, knife: false,
  },
  {
    key: 'farmhouse', name: 'STAGE 5 — FARMHOUSE', sub: 'Through the back door. Quiet feet!',
    sky: 0xd98a4a, ground: 0x7d5a3c, fences: 4, haystacks: 2, corn: 4, feathers: 3,
    trees: 0, farmer: true, dog: true, oven: false, knife: false,
  },
  {
    key: 'kitchen', name: 'STAGE 6 — THE KITCHEN', sub: 'The oven glows. The knife sweeps. RUN!',
    sky: 0x8a4b2d, ground: 0x6b4a3a, fences: 0, haystacks: 1, corn: 4, feathers: 4,
    trees: 0, farmer: true, dog: true, oven: true, knife: true,
  },
];

export const STAGE_COUNT = STAGES.length;
