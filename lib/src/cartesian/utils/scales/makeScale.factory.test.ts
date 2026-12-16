import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { scaleLinear, scaleLog, scalePow, scaleSqrt } from "d3-scale";
import type { ChartScaleFactory } from "../../../types";
import {
  scaleFamily,
  symlogScale,
  tanhScale,
  type ScaleFamily,
} from "../../../../test/scales/scaleFamilies";
import { createScale, isUsableDomain, makeScale } from "./makeScale";
import {
  resolveScaleFactory,
  type ResolvedFactoryScale,
} from "./resolveAxisScale";
import { scaleTicks } from "../axis/tickGenerator";

// Scale pipeline invariants K1–K6 (listed in makeScale.test.ts) for custom
// scale factories, over a generator of factory families.
const SEED = 20261023;

const resolve = (factory: ChartScaleFactory): ResolvedFactoryScale => {
  const result = resolveScaleFactory(factory);
  if (!result.valid) throw new Error(result.reason);
  return result.resolved;
};

type FactoryCase = {
  family: ScaleFamily;
  axisScale: ResolvedFactoryScale;
  inputBounds: [number, number];
  outputBounds: [number, number];
  padStart: number;
  padEnd: number;
};

const factoryCase = (maxPadding: number): fc.Arbitrary<FactoryCase> =>
  fc
    .record({
      family: scaleFamily,
      start: fc.integer({ min: -200, max: 500 }),
      length: fc.integer({ min: 100, max: 1000 }),
      reversed: fc.boolean(),
      padStart: fc.double({ min: 0, max: maxPadding, noNaN: true }),
      padEnd: fc.double({ min: 0, max: maxPadding, noNaN: true }),
    })
    .map(({ family, start, length, reversed, padStart, padEnd }) => ({
      family,
      axisScale: resolve(family.factory),
      inputBounds: family.domain,
      // A reversed range is a y axis (top is the larger value).
      outputBounds: reversed
        ? [start + length, start]
        : [start, start + length],
      padStart,
      padEnd,
    }));

// A point a fraction t of the way along the domain, in the scale's own space.
const along = ({ axisScale, inputBounds }: FactoryCase, t: number) =>
  createScale(axisScale).domain(inputBounds).range([0, 1]).invert(t);

// The padded range, in output order.
const inner = ({ outputBounds: [r0, r1], padStart, padEnd }: FactoryCase) => {
  const direction = r1 < r0 ? -1 : 1;
  return [r0 + direction * padStart, r1 - direction * padEnd] as const;
};

const between = (value: number, [a, b]: readonly number[], tolerance = 1e-9) =>
  value >= Math.min(a!, b!) - tolerance &&
  value <= Math.max(a!, b!) + tolerance;

describe("makeScale invariants for scale factories", () => {
  it("K1: puts the domain ends exactly at the padded range ends", () => {
    fc.assert(
      fc.property(factoryCase(40), (c) => {
        let fellBack = false;
        const scale = makeScale({
          ...c,
          onPaddingFallback: () => {
            fellBack = true;
          },
        });
        const [i0, i1] = inner(c);
        expect(Math.abs(scale(c.inputBounds[0]) - i0)).toBeLessThan(1e-9);
        expect(Math.abs(scale(c.inputBounds[1]) - i1)).toBeLessThan(1e-9);
        // Bounded scales may keep the inner range (K1 on the inner range).
        expect(scale.range()).toEqual(fellBack ? [i0, i1] : c.outputBounds);
        if (fellBack) expect(c.family.bounded).toBe(true);
      }),
      { seed: SEED, numRuns: 400 },
    );
  });

  it("K1: keeps niced data extremes inside the padded range", () => {
    fc.assert(
      fc.property(factoryCase(40), (c) => {
        const scale = makeScale({ ...c, isNice: true });
        for (const value of c.inputBounds) {
          expect(between(scale(value), inner(c))).toBe(true);
        }
      }),
      { seed: SEED, numRuns: 400 },
    );
  });

  it("K2: keeps a bound it was not asked to nice exactly", () => {
    fc.assert(
      fc.property(factoryCase(40), fc.boolean(), fc.boolean(), (c, n0, n1) => {
        const scale = makeScale({ ...c, isNice: [n0, n1] });
        const padded = inner(c);
        c.inputBounds.forEach((bound, end) => {
          const output = scale(bound);
          if (!(end === 0 ? n0 : n1)) {
            expect(Math.abs(output - padded[end]!)).toBeLessThan(1e-9);
          } else {
            expect(between(output, padded)).toBe(true);
          }
        });
      }),
      { seed: SEED, numRuns: 400 },
    );
  });

  // K3 holds in pixels for every factory. The domain-relative form
  // holds only where the inverse is Lipschitz (linear, log, sqrt, radial,
  // symlog, pow with exponent ≤ 1): d3's pow with exponent > 1 is flat near
  // 0, so a pixel rounding error inverts to about its k-th root there.
  it("K3: inverts what it scales, to 1e-9 px", () => {
    fc.assert(
      fc.property(
        factoryCase(40),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.boolean(),
        (c, t, isNice) => {
          const scale = makeScale({ ...c, isNice });
          const [r0 = NaN, r1 = NaN] = scale.range();
          const pixel = r0 + t * (r1 - r0);
          expect(Math.abs(scale(scale.invert(pixel)) - pixel)).toBeLessThan(
            1e-9,
          );
        },
      ),
      { seed: SEED, numRuns: 400 },
    );
  });

  it("K3: inverts what it scales, to a relative 1e-9, for a Lipschitz inverse", () => {
    fc.assert(
      fc.property(
        factoryCase(40).filter((c) => c.family.lipschitzInverse),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.boolean(),
        (c, t, isNice) => {
          const scale = makeScale({ ...c, isNice });
          const value = along(c, t);
          const roundTrip = scale.invert(scale(value));
          const span = Math.max(...c.inputBounds.map(Math.abs));
          const relative = c.family.name === "log" ? Math.abs(value) : span;
          expect(Math.abs(roundTrip - value)).toBeLessThanOrEqual(
            1e-9 * Math.max(Math.abs(value), relative),
          );
        },
      ),
      { seed: SEED, numRuns: 400 },
    );
  });

  it("K4: makes ticks inside the visible domain", () => {
    fc.assert(
      fc.property(factoryCase(40), fc.boolean(), (c, isNice) => {
        const scale = makeScale({ ...c, isNice });
        // The visible domain is what the range shows (the domain itself when
        // a bounded scale kept the inner range).
        const visible = scale.range().map((r) => scale.invert(r));
        const tolerance = 1e-9 * Math.max(...visible.map(Math.abs));
        for (const tick of scaleTicks(scale, scale.domain(), 5)) {
          expect(between(tick, visible, tolerance)).toBe(true);
        }
      }),
      { seed: SEED, numRuns: 400 },
    );
  });

  it("K5: fills the padded range with the viewport", () => {
    fc.assert(
      fc.property(
        factoryCase(40),
        fc.double({ min: 0, max: 0.45, noNaN: true }),
        fc.double({ min: 0.55, max: 1, noNaN: true }),
        fc.boolean(),
        (c, t0, t1, isNice) => {
          const viewport: [number, number] = [along(c, t0), along(c, t1)];
          const scale = makeScale({ ...c, viewport, isNice });
          const [i0, i1] = inner(c);
          expect(scale(viewport[0])).toBeCloseTo(i0, 6);
          expect(scale(viewport[1])).toBeCloseTo(i1, 6);
        },
      ),
      { seed: SEED, numRuns: 400 },
    );
  });

  it("K6: keeps padding wider than the range finite and not inverted", () => {
    fc.assert(
      fc.property(
        factoryCase(2000),
        fc.integer({ min: 0, max: 100 }),
        fc.boolean(),
        fc.boolean(),
        (c, length, isNice, withViewport) => {
          const outputBounds: [number, number] = [
            c.outputBounds[0],
            c.outputBounds[0] + length,
          ];
          const scale = makeScale({
            ...c,
            outputBounds,
            isNice,
            viewport: withViewport
              ? [along(c, 0.25), along(c, 0.75)]
              : undefined,
          });
          const [r0 = NaN, r1 = NaN] = scale.range();
          expect(r0).toBeLessThanOrEqual(r1);
          for (const t of [0, 0.5, 1]) {
            const output = scale(along(c, t));
            expect(Number.isFinite(output)).toBe(true);
            expect(Number.isFinite(scale.invert(output))).toBe(true);
          }
        },
      ),
      { seed: SEED, numRuns: 400 },
    );
  });

  it("reads only ChartScale members, and clamp, unknown, nice and tickFormat when present", () => {
    const allowed = new Set([
      "(call)",
      "domain",
      "range",
      "invert",
      "ticks",
      "copy",
      "clamp",
      "unknown",
      // niceDomain looks for `nice` and uses it only when present.
      "nice",
      // Tick thinning reads `tickFormat` when present.
      "tickFormat",
    ]);
    fc.assert(
      fc.property(
        factoryCase(40).filter((c) => c.family.accessed !== undefined),
        fc.boolean(),
        (c, isNice) => {
          const scale = makeScale({ ...c, isNice });
          scaleTicks(scale, scale.domain(), 5);
          const extra = [...c.family.accessed!].filter(
            (key) => !allowed.has(key),
          );
          expect(extra).toEqual([]);
        },
      ),
      { seed: SEED, numRuns: 50 },
    );
  });
});

describe("makeScale with a factory", () => {
  it("matches the preset for () => scaleLinear() and () => scaleLog()", () => {
    fc.assert(
      fc.property(
        factoryCase(40).filter((c) =>
          ["linear", "log"].includes(c.family.name),
        ),
        fc.boolean(),
        fc.boolean(),
        (c, isNice, withViewport) => {
          // The filter lets only these two families through.
          const preset = c.family.name === "log" ? "log" : "linear";
          const factory = preset === "log" ? scaleLog : scaleLinear;
          const viewport: [number, number] | undefined = withViewport
            ? [along(c, 0.2), along(c, 0.7)]
            : undefined;
          const options = { ...c, isNice, viewport };
          const fromPreset = makeScale({ ...options, axisScale: preset });
          const fromFactory = makeScale({
            ...options,
            axisScale: resolve(() => factory()),
          });
          expect(fromFactory.domain()).toEqual(fromPreset.domain());
          expect(fromFactory.range()).toEqual(fromPreset.range());
          expect(fromFactory.ticks(5)).toEqual(fromPreset.ticks(5));
          const value = along(c, 0.37);
          expect(fromFactory(value)).toBe(fromPreset(value));
        },
      ),
      { seed: SEED, numRuns: 300 },
    );
  });

  it("keeps the inner range for a bounded scale whose invert leaves its image", () => {
    let warned = 0;
    const scale = makeScale({
      inputBounds: [-3, 3],
      outputBounds: [0, 300],
      padStart: 30,
      padEnd: 30,
      axisScale: resolve(tanhScale),
      onPaddingFallback: () => {
        warned += 1;
      },
    });

    expect(warned).toBe(1);
    expect(scale.domain()).toEqual([-3, 3]);
    expect(scale.range()).toEqual([30, 270]);
    expect(scale(-3)).toBeCloseTo(30, 9);
    expect(scale(3)).toBeCloseTo(270, 9);
  });

  it("extends a bounded scale over padding its image covers", () => {
    let warned = 0;
    const scale = makeScale({
      inputBounds: [-1, 1],
      outputBounds: [0, 300],
      padStart: 3,
      padEnd: 3,
      axisScale: resolve(tanhScale),
      onPaddingFallback: () => {
        warned += 1;
      },
    });

    expect(warned).toBe(0);
    expect(scale.range()).toEqual([0, 300]);
    expect(scale(-1)).toBeCloseTo(3, 9);
    expect(scale(1)).toBeCloseTo(297, 9);
  });

  it("holds K1 to half a pixel with interpolateRound", () => {
    const interpolateRound = (a: number, b: number) => (t: number) =>
      Math.round(a * (1 - t) + b * t);
    const axisScale = resolve(() =>
      scaleLinear<number, number>().interpolate(interpolateRound),
    );
    fc.assert(
      fc.property(factoryCase(40), (c) => {
        const scale = makeScale({ ...c, axisScale });
        const [i0, i1] = inner(c);
        expect(Math.abs(scale(c.inputBounds[0]) - i0)).toBeLessThanOrEqual(0.5);
        expect(Math.abs(scale(c.inputBounds[1]) - i1)).toBeLessThanOrEqual(0.5);
      }),
      { seed: SEED, numRuns: 200 },
    );
  });

  // d3's interpolateRound, without importing d3-interpolate.
  const interpolateRound = (a: number, b: number) => (t: number) =>
    Math.round(a * (1 - t) + b * t);

  it.each([
    [
      "sqrt",
      () => scaleSqrt<number, number>().interpolate(interpolateRound),
      [0, 100],
    ],
    [
      "log",
      () => scaleLog<number, number>().interpolate(interpolateRound),
      [1, 1000],
    ],
    ["symlog", () => symlogScale().interpolate(interpolateRound), [-100, 100]],
    [
      "pow 2",
      () =>
        scalePow<number, number>().exponent(2).interpolate(interpolateRound),
      [0, 10],
    ],
  ] as const)(
    "holds K1 to half a pixel with interpolateRound on %s",
    (_name, factory, inputBounds) => {
      const axisScale = resolve(factory);
      fc.assert(
        fc.property(
          fc.integer({ min: 100, max: 1000 }),
          fc.double({ min: 0, max: 40, noNaN: true }),
          fc.double({ min: 0, max: 40, noNaN: true }),
          (length, padStart, padEnd) => {
            const scale = makeScale({
              inputBounds: [...inputBounds],
              outputBounds: [0, length],
              padStart,
              padEnd,
              axisScale,
            });
            expect(
              Math.abs(scale(inputBounds[0]) - padStart),
            ).toBeLessThanOrEqual(0.5);
            expect(
              Math.abs(scale(inputBounds[1]) - (length - padEnd)),
            ).toBeLessThanOrEqual(0.5);
          },
        ),
        { seed: SEED, numRuns: 100 },
      );
    },
  );

  it("forces clamp(true) and unknown(0) off", () => {
    const scale = makeScale({
      inputBounds: [0, 10],
      outputBounds: [0, 100],
      padStart: 10,
      padEnd: 10,
      axisScale: resolve(() => scaleLinear().clamp(true).unknown(0)),
    });

    // Clamping would pin the extended domain to the inner range.
    expect(scale.domain()).toEqual([-1.25, 11.25]);
    expect(scale(20)).toBeCloseTo(170, 9);
    expect(scale(NaN)).toBeUndefined();
  });

  it("puts everything at one point when padding takes the whole range", () => {
    const scale = makeScale({
      inputBounds: [1, 1000],
      outputBounds: [0, 100],
      padStart: 80,
      padEnd: 80,
      axisScale: resolve(() => scaleLog()),
    });

    expect(scale.range()).toEqual([50, 50]);
    expect(scale(10)).toBe(50);
  });

  it("does not nice a scale without nice", () => {
    const scale = makeScale({
      inputBounds: [0.3, 9.7],
      outputBounds: [0, 100],
      isNice: true,
      axisScale: resolve(tanhScale),
    });

    expect(scale.domain()).toEqual([0.3, 9.7]);
  });
});

describe("isUsableDomain", () => {
  it("needs finite, distinct ends the scale maps to finite, distinct pixels", () => {
    const log = resolve(() => scaleLog());
    expect(isUsableDomain(log, [1, 10])).toBe(true);
    expect(isUsableDomain(log, [0, 10])).toBe(false);
    expect(isUsableDomain(log, [5, 5])).toBe(false);
    expect(isUsableDomain(log, [1, Infinity])).toBe(false);
    expect(isUsableDomain("linear", [-1, 1])).toBe(true);
  });
});
