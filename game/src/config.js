// Gobble Run — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size. Tilly the turkey runs left to right through three lanes while
// Farmer Bram chases from behind; reach ESCAPE_DISTANCE metres and the forest is safe.
//
// The chase, in numbers: Tilly starts FARMER.startGap metres ahead. Every hit costs
// a heart and FARMER.hitClose metres of gap; the farmer also creeps FARMER.creep
// metres closer each second, so a run that grabs no corn is doomed even without a
// hit. Each corn cob buys FARMER.cornOpen metres back. Three hits, or an empty gap,
// and the run ends caught.

export const FIELD = { width: 1280, height: 720, groundY: 600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Three running lanes (centre y of the turkey's feet on each lane). */
export const LANES = [470, 560, 650];

export const PLAYER = {
  width: 86,
  height: 92,
  /** Seconds a jump lasts, and how high the turkey rises at its peak. */
  jumpTime: 0.62,
  jumpHeight: 150,
  /** Seconds of mercy after a hit before the next hit can land. */
  invulnerable: 1.6,
};

/** The farmer never catches Tilly while she keeps moving: his gap only closes on hits. */
export const FARMER = {
  /** Gap in metres when a run starts; 0 means caught. */
  startGap: 26,
  /** Metres the gap closes when a hazard hits. */
  hitClose: 9,
  /** Metres the gap opens per corn cob grabbed. */
  cornOpen: 1.5,
  /** Metres per second the farmer gains just by keeping at it. */
  creep: 0.06,
  /** Below this gap the HUD turns red and the farmer is drawn in a hurry. */
  closeGap: 12,
};

export const LIVES = 3;

/** Metres to the forest: reaching them ends the run ESCAPED. */
export const ESCAPE_DISTANCE = 1500;

/** World scroll speed in metres per second, ramping with distance. */
export const SPEED = { start: 9, perMetre: 0.004, max: 19 };

/** Hazards: tall ones (oven, hay bale) must be dodged by changing lane; low ones
 *  (carving knife, fence) can be jumped over as well as dodged. */
export const HAZARD = {
  oven: { w: 96, h: 128, tall: true, points: 15 },
  hay: { w: 92, h: 104, tall: true, points: 15 },
  knife: { w: 110, h: 46, tall: false, points: 20 },
  fence: { w: 84, h: 58, tall: false, points: 20 },
  /** Seconds between spawns at the start, shrinking as the run gets faster. */
  interval: 1.15,
  intervalMin: 0.5,
  intervalPerMetre: 0.00045,
  /** A spawned hazard is never closer than this to the previous one, in metres. */
  minGapMetres: 7,
};

export const PICKUP = {
  corn: { size: 34, points: 100 },
  feather: { size: 30, points: 250 },
  /** Seconds between pickups at the start, shrinking slowly. */
  interval: 1.5,
  intervalMin: 0.9,
};

/** Seconds of play per difficulty step; spawn rates and speed stop growing there. */
export const LEVEL = { seconds: 14, max: 10 };

/** How many hazards and pickups can exist at once; the pools are allocated once, at boot. */
export const POOL_SIZE = 48;

/** Dusk falls as the run goes on: past this distance the sky is night, with fireflies. */
export const NIGHT_AT = 900;

export const PALETTE = {
  skyDayTop: '#ff9e4f',
  skyDayMid: '#ffc46b',
  skyDayLow: '#ffe3a1',
  skyNightTop: '#0d1530',
  skyNightMid: '#1d2b52',
  skyNightLow: '#3a2b58',
  sun: '#fff3c4',
  moon: '#f4ead0',
  hillFar: '#b4763f',
  hillNear: '#8a5a2e',
  barn: '#7c2f22',
  barnRoof: '#5d2118',
  groundTop: '#7fae4e',
  ground: '#5d8a38',
  groundDark: '#466b2a',
  dirt: '#a9804e',
  turkeyBody: '#8a5230',
  turkeyDark: '#6b3d22',
  turkeyLight: '#c98d54',
  tail: ['#b4552d', '#d2691e', '#e8a33c', '#a03d5c', '#7c4a21'],
  head: '#e8e0d0',
  wattle: '#e5534b',
  beak: '#f2a541',
  farmerShirt: '#c0392b',
  farmerOveralls: '#2e5fa3',
  farmerSkin: '#e8b98a',
  farmerHat: '#f2d06b',
  oven: '#3c3f4a',
  ovenHot: '#ff5a2a',
  ovenFlame: ['#ffd23e', '#ff8a2a', '#ff4d2a'],
  knifeBlade: '#dfe6ee',
  knifeHandle: '#5b3a1e',
  hay: '#e8c25a',
  hayDark: '#c9a13a',
  fence: '#8a6b42',
  corn: '#f2c94c',
  cornHusk: '#5d8a38',
  feather: '#ffd76b',
  panel: 'rgba(24, 14, 6, 0.78)',
  panelEdge: '#f2c94c',
  text: '#fff7e8',
  muted: '#e8cfa8',
  danger: '#ff5a3c',
  good: '#8dff7a',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-run.best';
