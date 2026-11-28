// Gobble Run v3 — every tuning number and colour in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size. Tilly the turkey runs left to right through
// three lanes while Farmer Bram chases from behind; reach ESCAPE_DISTANCE metres
// and the forest is safe.
//
// v2 changes the chase to a sprint: the escape is 1,200 m at a much faster scroll,
// so a clean run lasts about 40 seconds and the ESCAPED ending is reachable
// without debug forcing. Controls are now Left/Right = lane, Up/Space = jump,
// Down/S = duck/slide. Hazards fall into four families — Low (jump it), High
// (duck it), Full-Lane (change lane or die) and ground mud (jump it, or stumble)
// — and three severities: a stumble only pulls the farmer closer, a major hit
// costs a heart, and a fence, tractor or the oven ends the run on the spot.
// Speed tops out at 36 m/s: fast enough for a ~40 s escape, slow enough that a
// hazard stays visible for about two thirds of a second before it arrives.
//
// v3 (Gemini's round-3 plan): the 1,200 m escape is split into three visual
// zones — Barnyard Gauntlet (0–400 m, golden straw + wooden fences), Pumpkin
// Creek (400–850 m, a wooden bridge over a blue-dusk creek with pumpkin
// lanterns), Deep Autumn Woods (850–1,200 m, dark mossy forest, fireflies
// denser and denser to the SANCTUARY gate) — with a toast banner at each
// crossing, and the best score + escape count persisted in localStorage. The
// distance, the physics, the hazard hitboxes and the farmer tuning are all
// untouched: only the scenery and the persistence change.

export const FIELD = { width: 1280, height: 720, groundY: 600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Three running lanes (centre y of the turkey's feet on each lane). */
export const LANES = [470, 560, 650];

export const PLAYER = {
  width: 86,
  height: 92,
  /** Jump physics: an upward kick and gravity. Apex ~150 px, air time ~0.62 s. */
  jumpVz: 970,
  gravity: 3100,
  /** How high a jump must be to clear a Low hazard, and a mud puddle. */
  jumpClearLow: 34,
  jumpClearMud: 20,
  /** Seconds a duck/slide lasts, and how tall the turkey is while sliding. */
  slideTime: 0.55,
  slideHeight: 46,
  /** Seconds of mercy after a hit before the next hit can land. */
  invulnerable: 1.6,
  /** Shorter mercy after a mere stumble. */
  stumbleInvuln: 1.0,
};

/** The farmer never catches Tilly while she keeps moving: his gap only closes on
 *  hits and stumbles. Corn buys it back; a Turbo Feather buys speed and a magnet. */
export const FARMER = {
  /** Gap in metres when a run starts; 0 means caught. */
  startGap: 26,
  /** Metres the gap closes on a major hit. */
  hitClose: 9,
  /** Metres the gap closes on a stumble (mud or pumpkin). */
  stumbleClose: 5,
  /** Metres the gap opens per corn cob grabbed. */
  cornOpen: 1.5,
  /** Metres per second the farmer gains just by keeping at it. */
  creep: 0.06,
  /** The widest the gap ever gets (corn can push past the start gap). */
  maxGap: 40,
  /** Below this gap the HUD turns red and the farmer is drawn in a hurry. */
  closeGap: 12,
};

export const LIVES = 3;

/** Metres to the forest: reaching them ends the run ESCAPED (about 40 s at v2 speeds). */
export const ESCAPE_DISTANCE = 1200;

/** World scroll speed in metres per second, ramping with distance. */
export const SPEED = { start: 20, perMetre: 0.012, max: 36 };

/**
 * Hazards. cat: 'low' = jump over it; 'high' = duck under it; 'full' = it spans
 * the whole lane, change lane or die; 'ground' = flat on the track, jump it or
 * stumble. severity: 'minor' = stumble only; 'major' = a heart + gap; 'fatal' =
 * caught on the spot. weight: how often this kind is picked (sums to 1).
 */
export const HAZARD = {
  pumpkin: { w: 72, h: 54, cat: 'low', severity: 'minor', points: 20, weight: 0.16 },
  hay: { w: 92, h: 104, cat: 'low', severity: 'major', points: 20, weight: 0.14 },
  clothesline: { w: 120, h: 118, cat: 'high', severity: 'major', points: 25, weight: 0.12 },
  branch: { w: 110, h: 108, cat: 'high', severity: 'major', points: 25, weight: 0.12 },
  fence: { w: 88, h: 96, cat: 'full', severity: 'fatal', points: 30, weight: 0.13 },
  tractor: { w: 132, h: 122, cat: 'full', severity: 'fatal', points: 30, weight: 0.09 },
  oven: { w: 96, h: 128, cat: 'full', severity: 'fatal', points: 30, weight: 0.08 },
  mud: { w: 96, h: 22, cat: 'ground', severity: 'minor', points: 10, weight: 0.16 },
  /** Seconds between spawns at the start, shrinking as the run gets faster. */
  interval: 1.15,
  intervalMin: 0.55,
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

/** The Turbo Feather: a sprint and a corn magnet, for a few seconds. */
export const TURBO = { duration: 3, speedMult: 1.35, magnetRadius: 240 };

/** Score multiplier: corn and clean dodges build it, a major hit resets it. */
export const MULTIPLIER = { perCorn: 0.1, perDodge: 0.05, max: 3.0 };

/** Seconds of play per difficulty step; spawn rates and speed stop growing there. */
export const LEVEL = { seconds: 14, max: 10 };

/** How many hazards and pickups can exist at once; the pools are allocated once, at boot. */
export const POOL_SIZE = 48;

/** Dusk falls as the run goes on: past this distance the sky is night, with fireflies. */
export const NIGHT_AT = 900;

/**
 * The three visual zones of the escape (v3). The farm changes under Tilly's
 * feet as she runs: golden straw in the barnyard, a wooden bridge over a
 * blue-dusk creek, then dark mossy forest to the SANCTUARY gate. `at` is the
 * distance in metres where the zone starts; `label` is the toast banner shown
 * when the turkey crosses into it — worded exactly as the brief asks:
 * "ZONE 2: PUMPKIN CREEK" at 400 m, "ZONE 3: DEEP AUTUMN WOODS" at 850 m.
 */
export const ZONES = [
  { at: 0, name: 'BARNYARD GAUNTLET', label: 'ZONE 1: BARNYARD GAUNTLET' },
  { at: 400, name: 'PUMPKIN CREEK', label: 'ZONE 2: PUMPKIN CREEK' },
  { at: 850, name: 'DEEP AUTUMN WOODS', label: 'ZONE 3: DEEP AUTUMN WOODS' },
];

/** Which zone a distance in metres belongs to: 0, 1 or 2. */
export function zoneOf(distance) {
  return distance < ZONES[1].at ? 0 : distance < ZONES[2].at ? 1 : 2;
}

/** Seconds a zone-crossing toast banner stays on screen. */
export const BANNER_SECONDS = 4;

/** Seconds the toast banner takes to fade in at the crossing / out at the end. */
export const BANNER_FADE = { in: 0.3, out: 1 };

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
  hay: '#e8c25a',
  hayDark: '#c9a13a',
  fence: '#8a6b42',
  fenceDark: '#6b4a2e',
  pumpkin: '#e07820',
  pumpkinDark: '#b85c14',
  pumpkinStem: '#4a6b2a',
  tractor: '#3f7a3a',
  tractorDark: '#2c5a28',
  tractorWheel: '#22201e',
  branch: '#6b4a2e',
  leafGreen: '#4a7a2e',
  clothesline: '#e8e0d0',
  mud: '#6b4a2e',
  mudDark: '#54371f',
  mudShine: 'rgba(255,240,200,0.35)',
  silo: '#c8ccd4',
  siloTop: '#9aa0aa',
  maple: ['#d2691e', '#c96a2e', '#e8a33c'],
  pine: '#2e6b2e',
  pineDark: '#1e4a1e',
  signWood: '#8a6b42',
  signDark: '#6b4a2e',
  corn: '#f2c94c',
  cornHusk: '#5d8a38',
  feather: '#ffd76b',
  panel: 'rgba(24, 14, 6, 0.78)',
  panelEdge: '#f2c94c',
  text: '#fff7e8',
  muted: '#e8cfa8',
  danger: '#ff5a3c',
  good: '#8dff7a',
  /** Zone 2 (Pumpkin Creek): the creek water and its wooden bridge. */
  creekTop: '#2e4a68',
  creekBot: '#24405c',
  creekShine: 'rgba(180,210,240,0.25)',
  plank: '#9a744a',
  plankDark: '#7a5a34',
  plankNail: '#4a3a28',
  /** Zone 3 (Deep Autumn Woods): dark mossy forest ground. */
  forestTop: '#33482a',
  forestBot: '#26331f',
  forestDirt: '#6b4f30',
  moss: '#3a5a2e',
  /** The gold of the best-score badge and the zone banners. */
  badgeGold: '#f2c94c',
  badgeText: '#3a2408',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble_best_score';
/** Where the number of escapes is kept between visits. */
export const ESCAPES_KEY = 'gobble_escapes';
/**
 * The best score shown before a player has ever escaped: the v2 autopilot's
 * organic escape (play-test, 2026-11-28) scored 37,012, and that is the number
 * to beat. A stored best always wins over this seed; a run that beats the
 * shown best replaces it.
 */
export const BEST_SEED = 37012;
/** Where the best distance reached is kept. */
export const BEST_DIST_KEY = 'gobble-run.bestDist';
