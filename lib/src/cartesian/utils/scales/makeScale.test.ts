import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { makeScale } from "./makeScale";
import { getAxisScaleFamily, resolveAxisScale } from "./resolveAxisScale";
import { scaleTicks, utcTicks } from "../axis/tickGenerator";

const value = fc.integer({ min: -1000, max: 1000 });
const bounds = fc.tuple(value, value).filter(([start, end]) => start !== end);

describe("makeScale", () => {
  it("creates a linear scale mapping input bounds to output bounds", () => {
    const scale = makeScale({ inputBounds: [0, 1], outputBounds: [0, 50] });
    expect(scale(0)).toBe(0);
    expect(scale(0.5)).toBe(25);
    expect(scale(1)).toBe(50);
  });

  it("can pad the output bounds", () => {
    const scale = makeScale({
      inputBounds: [0, 1],
      outputBounds: [0, 400],
      padStart: 10,
      padEnd: 30,
    });
    expect(scale.invert(0)).toBeCloseTo(-0.02778, 5);
    expect(scale(0)).toBeCloseTo(10);
    expect(scale(0.5)).toBeCloseTo(190);
    expect(scale(1)).toBeCloseTo(370);
    expect(scale.invert(400)).toBeCloseTo(1.08333, 5);
  });

  it('can "nice" the scale', () => {
    const scale = makeScale({
      inputBounds: [0.03, 0.977], // ew, ugly, not nice.
      outputBounds: [0, 100],
      isNice: true,
    });

    expect(scale.invert(0)).toBe(0);
    expect(scale.invert(100)).toBe(1);
  });

  it("maps a viewport into the output bounds while preserving the full input domain", () => {
    const scale = makeScale({
      inputBounds: [0, 10],
      outputBounds: [0, 100],
      viewport: [2, 4],
    });

    expect(scale.domain()).toEqual([0, 10]);
    expect(scale(2)).toBe(0);
    expect(scale(3)).toBe(50);
    expect(scale(4)).toBe(100);
    expect(scale(0)).toBe(-100);
    expect(scale(10)).toBe(400);
  });

  it("applies padding to a viewport without replacing the full input domain", () => {
    const scale = makeScale({
      inputBounds: [0, 10],
      outputBounds: [0, 100],
      viewport: [2, 4],
      padStart: 10,
      padEnd: 10,
    });

    expect(scale.domain()).toEqual([0, 10]);
    expect(scale(2)).toBeCloseTo(10);
    expect(scale(3)).toBeCloseTo(50);
    expect(scale(4)).toBeCloseTo(90);
    expect(scale(0)).toBeCloseTo(-70);
    expect(scale(10)).toBeCloseTo(330);
  });

  it("keeps a viewport mapped to the output bounds when the scale is niced", () => {
    // Y scales are built with reversed domains and viewports because canvas
    // y grows downward.
    const scale = makeScale({
      inputBounds: [97, 3],
      outputBounds: [0, 300],
      viewport: [80, 20],
      isNice: true,
    });

    expect(scale.domain()).toEqual([100, 0]);
    expect(scale(80)).toBeCloseTo(0);
    expect(scale(20)).toBeCloseTo(300);
  });

  it("keeps a padded viewport mapped to the padded bounds when the scale is niced", () => {
    const scale = makeScale({
      inputBounds: [97, 3],
      outputBounds: [0, 300],
      viewport: [80, 20],
      padStart: 10,
      padEnd: 20,
      isNice: true,
    });

    expect(scale.domain()).toEqual([100, 0]);
    expect(scale(80)).toBeCloseTo(10);
    expect(scale(20)).toBeCloseTo(280);
  });

  it("keeps a log viewport mapped to the output bounds when the scale is niced", () => {
    const scale = makeScale({
      inputBounds: [3, 970],
      outputBounds: [0, 100],
      viewport: [10, 100],
      axisScale: "log",
      isNice: true,
    });

    expect(scale.domain()).toEqual([1, 1000]);
    expect(scale(10)).toBeCloseTo(0);
    expect(scale(100)).toBeCloseTo(100);
  });

  it("maps viewport ends exactly to the output bounds for any domain", () => {
    fc.assert(
      fc.property(
        bounds,
        bounds,
        fc.integer({ min: 0, max: 500 }),
        fc.integer({ min: 50, max: 1000 }),
        fc.option(fc.integer({ min: 0, max: 20 }), { nil: undefined }),
        fc.option(fc.integer({ min: 0, max: 20 }), { nil: undefined }),
        fc.boolean(),
        (inputBounds, viewport, start, length, padStart, padEnd, isNice) => {
          const outputBounds: [number, number] = [start, start + length];
          const scale = makeScale({
            inputBounds,
            outputBounds,
            viewport,
            padStart,
            padEnd,
            isNice,
          });

          expect(scale(viewport[0])).toBeCloseTo(start + (padStart ?? 0), 6);
          expect(scale(viewport[1])).toBeCloseTo(
            start + length - (padEnd ?? 0),
            6,
          );

          // Nicing may only widen the domain, never cut data off.
          const [domainStart, domainEnd] = scale.domain();
          expect(Math.min(domainStart!, domainEnd!)).toBeLessThanOrEqual(
            Math.min(...inputBounds),
          );
          expect(Math.max(domainStart!, domainEnd!)).toBeGreaterThanOrEqual(
            Math.max(...inputBounds),
          );
        },
      ),
    );
  });

  it("creates a log scale", () => {
    const scale = makeScale({
      inputBounds: [1, 100],
      outputBounds: [0, 2],
      axisScale: "log",
    });

    expect(scale(1)).toBeCloseTo(0);
    expect(scale(10)).toBeCloseTo(1);
    expect(scale(100)).toBeCloseTo(2);
  });

  it("maps a log viewport into the output bounds while preserving the full input domain", () => {
    const scale = makeScale({
      inputBounds: [1, 1000],
      outputBounds: [0, 100],
      viewport: [10, 100],
      axisScale: "log",
    });

    expect(scale.domain()).toEqual([1, 1000]);
    expect(scale(10)).toBeCloseTo(0);
    expect(scale(100)).toBeCloseTo(100);
    expect(scale(1)).toBeCloseTo(-100);
    expect(scale(1000)).toBeCloseTo(200);
  });
});

// Scale pipeline invariants over linear, log and utc scales, random domains
// (either direction), ranges and sided padding. A utc axis is linear over
// epoch ms with calendar ticks. Each test names the invariant it checks:
// - K1 the domain ends sit at the padded range ends, data extremes inside;
// - K2 a bound the scale was not asked to nice stays exact;
// - K3 invert(scale(v)) gives v back;
// - K4 every tick lies in the visible domain;
// - K5 the viewport fills the padded range;
// - K6 padding wider than the range stays finite and not inverted.
const SEED = 20261023;

type ScaleCase = {
  kind: "linear" | "log" | "utc";
  axisScale: "linear" | "log";
  inputBounds: [number, number];
  outputBounds: [number, number];
  padStart: number;
  padEnd: number;
};

const linearDomain = fc
  .tuple(
    fc.double({ min: -1000, max: 1000, noNaN: true }),
    fc.double({ min: -1000, max: 1000, noNaN: true }),
  )
  .filter(([a, b]) => Math.abs(a - b) > 1e-3);
const logDomain = fc
  .tuple(
    fc.double({ min: 1e-3, max: 1e6, noNaN: true }),
    fc.double({ min: 1e-3, max: 1e6, noNaN: true }),
  )
  .filter(([a, b]) => Math.abs(Math.log10(a / b)) > 1e-3);
// 1970 to 2100 in epoch ms, at least a second apart.
const utcDomain = fc
  .tuple(
    fc.integer({ min: 0, max: 4_102_444_800_000 }),
    fc.integer({ min: 0, max: 4_102_444_800_000 }),
  )
  .filter(([a, b]) => Math.abs(a - b) >= 1000);

const scaleCase = (maxPadding: number): fc.Arbitrary<ScaleCase> =>
  fc
    .record({
      kind: fc.constantFrom("linear" as const, "log" as const, "utc" as const),
      linear: linearDomain,
      log: logDomain,
      utc: utcDomain,
      start: fc.integer({ min: -200, max: 500 }),
      length: fc.integer({ min: 100, max: 1000 }),
      padStart: fc.double({ min: 0, max: maxPadding, noNaN: true }),
      padEnd: fc.double({ min: 0, max: maxPadding, noNaN: true }),
    })
    .map(({ kind, linear, log, utc, start, length, padStart, padEnd }) => ({
      kind,
      axisScale: getAxisScaleFamily(resolveAxisScale(kind, undefined)),
      inputBounds: kind === "log" ? log : kind === "utc" ? utc : linear,
      outputBounds: [start, start + length],
      padStart,
      padEnd,
    }));

// A point a fraction t of the way along the domain, in the scale's own space.
const along = ({ axisScale, inputBounds: [d0, d1] }: ScaleCase, t: number) =>
  axisScale === "log"
    ? Math.exp(Math.log(d0) + t * (Math.log(d1) - Math.log(d0)))
    : d0 + t * (d1 - d0);

describe("makeScale invariants", () => {
  it("K1: puts the domain ends exactly at the padded range ends", () => {
    fc.assert(
      fc.property(scaleCase(40), (c) => {
        const scale = makeScale(c);
        expect(
          Math.abs(scale(c.inputBounds[0]) - (c.outputBounds[0] + c.padStart)),
        ).toBeLessThan(1e-9);
        expect(
          Math.abs(scale(c.inputBounds[1]) - (c.outputBounds[1] - c.padEnd)),
        ).toBeLessThan(1e-9);
        expect(scale.range()).toEqual(c.outputBounds);
      }),
      { seed: SEED, numRuns: 300 },
    );
  });

  it("K1: keeps niced data extremes inside the padded range", () => {
    fc.assert(
      fc.property(scaleCase(40), (c) => {
        const scale = makeScale({ ...c, isNice: true });
        const inner = [
          c.outputBounds[0] + c.padStart,
          c.outputBounds[1] - c.padEnd,
        ];
        for (const value of c.inputBounds) {
          expect(scale(value)).toBeGreaterThanOrEqual(inner[0]! - 1e-9);
          expect(scale(value)).toBeLessThanOrEqual(inner[1]! + 1e-9);
        }
      }),
      { seed: SEED, numRuns: 300 },
    );
  });

  it("K2: keeps a bound it was not asked to nice exactly", () => {
    fc.assert(
      fc.property(scaleCase(40), fc.boolean(), fc.boolean(), (c, n0, n1) => {
        const scale = makeScale({ ...c, isNice: [n0, n1] });
        const inner = [
          c.outputBounds[0] + c.padStart,
          c.outputBounds[1] - c.padEnd,
        ] as const;
        c.inputBounds.forEach((bound, end) => {
          const isNiced = end === 0 ? n0 : n1;
          const output = scale(bound);
          if (!isNiced) {
            expect(Math.abs(output - inner[end]!)).toBeLessThan(1e-9);
          } else {
            expect(output).toBeGreaterThanOrEqual(inner[0] - 1e-9);
            expect(output).toBeLessThanOrEqual(inner[1] + 1e-9);
          }
        });
      }),
      { seed: SEED, numRuns: 300 },
    );
  });

  it("K3: inverts what it scales", () => {
    fc.assert(
      fc.property(
        scaleCase(40),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.boolean(),
        (c, t, isNice) => {
          const scale = makeScale({ ...c, isNice });
          const value = along(c, t);
          const roundTrip = scale.invert(scale(value));
          const span = Math.max(...c.inputBounds.map(Math.abs));
          expect(Math.abs(roundTrip - value)).toBeLessThanOrEqual(
            1e-9 * Math.max(Math.abs(value), c.axisScale === "log" ? 0 : span),
          );
        },
      ),
      { seed: SEED, numRuns: 300 },
    );
  });

  it("K4: makes ticks inside the visible domain", () => {
    fc.assert(
      fc.property(scaleCase(40), fc.boolean(), (c, isNice) => {
        const scale = makeScale({ ...c, isNice });
        const [o0, o1] = c.outputBounds;
        const [v0, v1] = [scale.invert(o0), scale.invert(o1)];
        const tolerance = 1e-9 * Math.max(Math.abs(v0), Math.abs(v1));
        const generateTicks = c.kind === "utc" ? utcTicks : scaleTicks;
        for (const tick of generateTicks(scale, scale.domain(), 5)) {
          expect(tick).toBeGreaterThanOrEqual(Math.min(v0, v1) - tolerance);
          expect(tick).toBeLessThanOrEqual(Math.max(v0, v1) + tolerance);
        }
      }),
      { seed: SEED, numRuns: 300 },
    );
  });

  it("K5: fills the padded range with the viewport", () => {
    fc.assert(
      fc.property(
        scaleCase(40),
        fc.double({ min: 0, max: 0.45, noNaN: true }),
        fc.double({ min: 0.55, max: 1, noNaN: true }),
        fc.boolean(),
        (c, t0, t1, isNice) => {
          const viewport: [number, number] = [along(c, t0), along(c, t1)];
          const scale = makeScale({ ...c, viewport, isNice });
          expect(scale(viewport[0])).toBeCloseTo(
            c.outputBounds[0] + c.padStart,
            6,
          );
          expect(scale(viewport[1])).toBeCloseTo(
            c.outputBounds[1] - c.padEnd,
            6,
          );
        },
      ),
      { seed: SEED, numRuns: 300 },
    );
  });

  it("K6: keeps padding wider than the range finite and not inverted", () => {
    fc.assert(
      fc.property(
        scaleCase(2000),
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
      { seed: SEED, numRuns: 300 },
    );
  });
});
