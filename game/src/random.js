// A tiny seeded random source, so a seed always replays the same farm: the same
// hazards, the same corn, the same dusk. Mulberry32, written from the algorithm's
// public description, not copied from anywhere.

export function createRandom(seed) {
  let a = seed >>> 0;
  return {
    /** A float in [0, 1). */
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** A float in [min, max). */
    range(min, max) {
      return min + this.next() * (max - min);
    },
    /** An integer in [min, max]. */
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    /** One of the given values, picked at random. */
    pick(values) {
      return values[Math.floor(this.next() * values.length)];
    },
    /** True with probability p (0..1). */
    chance(p) {
      return this.next() < p;
    },
  };
}
