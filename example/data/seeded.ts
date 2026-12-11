/**
 * Seeded pseudo-random numbers for the example app.
 *
 * Source: synthetic. `createRandom(seed)` returns a mulberry32 stream: the
 * same seed gives the same numbers on every platform and every launch, so
 * screenshots and Argent flows repeat. Use it instead of `Math.random`.
 */
export type Random = {
  /** A number in [0, 1), like `Math.random()`. */
  (): number;
  /** A number in [min, max). */
  range: (min: number, max: number) => number;
  /** An integer in [min, max], both ends included. */
  int: (min: number, max: number) => number;
  /** A normally distributed number (Box–Muller). */
  normal: (mean?: number, sd?: number) => number;
  /** One item of a non-empty list. */
  pick: <T>(items: readonly T[]) => T;
};

export function createRandom(seed: number): Random {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const random: Random = Object.assign(() => next(), {
    range: (min: number, max: number) => min + (max - min) * next(),
    int: (min: number, max: number) =>
      Math.floor(min + (max - min + 1) * next()),
    normal: (mean = 0, sd = 1) => {
      const u = 1 - next();
      const v = next();
      return (
        mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
      );
    },
    pick: <T>(items: readonly T[]): T => {
      const item = items[Math.floor(items.length * next())];
      if (item === undefined) throw new Error("pick() needs a non-empty list");
      return item;
    },
  });
  return random;
}
