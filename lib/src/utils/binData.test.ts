import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { binData, type BinDataOptions, type HistogramBin } from "./binData";

// Histogram binning. The fixed cases were recorded from
// d3-array 3.2.4's `bin()` (a probe, 2026-10-26): d3-array resolves from
// lib only as d3-scale's undeclared, untyped dependency, so the outputs
// are pinned rather than imported. Each row is [x0, x1, values].

type Row = [number, number, number[]];
const rows = (bins: HistogramBin[]): Row[] =>
  bins.map(({ x0, x1, values }) => [x0, x1, values]);

describe("binData: cases equal to d3 bin", () => {
  it.each<[string, number[], Parameters<typeof binData>[1], Row[]]>([
    [
      "Sturges, niced domain",
      [1, 2, 3, 4, 5, 6, 7, 8, 9],
      undefined,
      [
        [0, 2, [1]],
        [2, 4, [2, 3]],
        [4, 6, [4, 5]],
        [6, 8, [6, 7]],
        [8, 10, [8, 9]],
      ],
    ],
    [
      "uneven values",
      [0.3, 1.7, 2.2, 4.9, 4.9, 7.1],
      undefined,
      [
        [0, 2, [0.3, 1.7]],
        [2, 4, [2.2]],
        [4, 6, [4.9, 4.9]],
        [6, 8, [7.1]],
      ],
    ],
    ["one distinct value", [5, 5, 5], undefined, [[5, 5, [5, 5, 5]]]],
    [
      "explicit thresholds",
      [0, 1, 2, 3, 5, 8, 9, 10],
      { thresholds: [8, 2, 5] },
      [
        [0, 2, [0, 1]],
        [2, 5, [2, 3]],
        [5, 8, [5]],
        [8, 10, [8, 9, 10]],
      ],
    ],
    [
      "explicit domain and thresholds",
      [-1, 0, 1, 2, 3, 5, 8, 9, 10, 11],
      { domain: [0, 10], thresholds: [2, 5, 8] },
      [
        [0, 2, [0, 1]],
        [2, 5, [2, 3]],
        [5, 8, [5]],
        [8, 10, [8, 9, 10]],
      ],
    ],
    [
      "explicit domain and a count",
      [-1, 0, 1, 2, 3, 5, 8, 9, 10, 11],
      { domain: [0, 10], thresholds: 5 },
      [
        [0, 2, [0, 1]],
        [2, 4, [2, 3]],
        [4, 6, [5]],
        [6, 8, []],
        [8, 10, [8, 9, 10]],
      ],
    ],
    [
      "negative values",
      [-3.2, -1, 0, 0.5, 2.7],
      undefined,
      [
        [-4, -2, [-3.2]],
        [-2, 0, [-1]],
        [0, 2, [0, 0.5]],
        [2, 4, [2.7]],
      ],
    ],
    [
      "float thresholds",
      [0.1, 0.2, 0.30000000000000004],
      { thresholds: 3 },
      [
        [0.1, 0.2, [0.1]],
        [0.2, 0.3, [0.2]],
        [0.3, 0.4, [0.30000000000000004]],
      ],
    ],
  ])("%s", (_, values, options, expected) => {
    expect(rows(binData(values, options))).toEqual(expected);
  });
});

describe("binData: the rules where d3-array 3 differs", () => {
  it("keeps a maximum on a tick in the last bin (d3 3 adds a bin [10, 12))", () => {
    expect(rows(binData([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]))).toEqual([
      [0, 2, [0, 1]],
      [2, 4, [2, 3]],
      [4, 6, [4, 5]],
      [6, 8, [6, 7]],
      [8, 10, [8, 9, 10]],
    ]);
  });

  it("drops non-finite values (d3 keeps Infinity)", () => {
    expect(rows(binData([1, NaN, 2, Infinity, 3, -Infinity]))).toEqual(
      rows(binData([1, 2, 3])),
    );
  });

  it("gives no bins for no values (d3 gives one empty bin)", () => {
    expect(binData([])).toEqual([]);
    expect(binData([NaN])).toEqual([]);
  });

  it("keeps a count of 1 over an extent across 0 to one bin (d3 gives ±1e308 edges)", () => {
    expect(rows(binData([-0.3, 0.1, 0.7], { thresholds: 1 }))).toEqual([
      [-0.3, 0.7, [-0.3, 0.1, 0.7]],
    ]);
  });

  it("keeps an extreme that nice rounds off, with uniform bins", () => {
    // d3-scale nices [-5e-324, 1.41] at 1 to [-0, 2], dropping -5e-324.
    expect(rows(binData([-5e-324, Math.SQRT2], { thresholds: 1 }))).toEqual([
      [-2, 0, [-5e-324]],
      [0, 2, [Math.SQRT2]],
    ]);
  });

  it("puts a subnormal extent in one bin (d3's ticks throw)", () => {
    expect(rows(binData([5e-324, 1e-323], { thresholds: 1 }))).toEqual([
      [5e-324, 1e-323, [5e-324, 1e-323]],
    ]);
  });

  it("bins 200 000 values without a stack overflow", () => {
    const values = Array.from({ length: 200_000 }, (_, i) => (i * 7919) % 1000);
    const byCount = binData(values);
    expect(byCount.reduce((sum, bin) => sum + bin.count, 0)).toBe(200_000);
    expect(byCount[0]!.x0).toBe(0);
    expect(byCount[byCount.length - 1]!.x1).toBe(1000);
    const byThresholds = binData(values, { thresholds: [250, 500, 750] });
    expect(byThresholds.map((bin) => bin.count)).toEqual([
      50_000, 50_000, 50_000, 50_000,
    ]);
  });

  it("drops non-finite thresholds before sorting", () => {
    const bins = binData([1, 3, 4, 6, 7, 9], { thresholds: [8, NaN, 2, 5] });
    expect(bins.map(({ x0, x1 }) => [x0, x1])).toEqual([
      [1, 2],
      [2, 5],
      [5, 8],
      [8, 9],
    ]);
    expect(bins.map((bin) => bin.count)).toEqual([1, 2, 2, 1]);
  });

  it("gives each bin its centre and count", () => {
    expect(binData([1, 2, 3], { thresholds: [2] })).toEqual([
      { x0: 1, x1: 2, x: 1.5, count: 1, values: [1] },
      { x0: 2, x1: 3, x: 2.5, count: 2, values: [2, 3] },
    ]);
  });
});

describe("binData properties", () => {
  const values = fc.array(
    fc.oneof(
      { weight: 8, arbitrary: fc.double({ min: -1e3, max: 1e3, noNaN: true }) },
      { weight: 2, arbitrary: fc.integer({ min: -20, max: 20 }) },
      {
        weight: 1,
        arbitrary: fc.constantFrom(NaN, Infinity, -Infinity),
      },
    ),
    { maxLength: 60 },
  );
  const options: fc.Arbitrary<BinDataOptions | undefined> = fc.oneof(
    fc.constant(undefined),
    fc.record({ thresholds: fc.integer({ min: 1, max: 30 }) }),
    fc.record({
      thresholds: fc.array(fc.double({ min: -1e3, max: 1e3, noNaN: true }), {
        maxLength: 8,
      }),
    }),
    fc
      .tuple(
        fc.double({ min: -500, max: 0, noNaN: true }),
        fc.double({ min: 1, max: 500, noNaN: true }),
        fc.option(fc.integer({ min: 1, max: 20 }), { nil: undefined }),
      )
      .map(([lo, hi, thresholds]) => ({
        domain: [lo, hi] as const,
        thresholds,
      })),
  );

  it("counts, contiguity, uniform count bins, one bin per value", () => {
    fc.assert(
      fc.property(values, options, (input, opts) => {
        const bins = binData(input, opts);
        const finite = input.filter(Number.isFinite);
        const inDomain = opts?.domain
          ? finite.filter((v) => v >= opts.domain![0] && v <= opts.domain![1])
          : finite;
        if (finite.length === 0) {
          expect(bins).toEqual([]);
          return;
        }
        expect(bins.reduce((sum, bin) => sum + bin.count, 0)).toBe(
          inDomain.length,
        );
        bins.forEach((bin, i) => {
          expect(bin.count).toBe(bin.values.length);
          expect(bin.x).toBe((bin.x0 + bin.x1) / 2);
          if (i > 0) expect(bin.x0).toBe(bins[i - 1]!.x1);
          const last = i === bins.length - 1;
          for (const v of bin.values) {
            expect(v).toBeGreaterThanOrEqual(bin.x0);
            if (last) expect(v).toBeLessThanOrEqual(bin.x1);
            else expect(v).toBeLessThan(bin.x1);
          }
        });
        if (opts?.domain) {
          expect(bins[0]!.x0).toBe(opts.domain[0]);
          expect(bins[bins.length - 1]!.x1).toBe(opts.domain[1]);
        } else {
          expect(bins[0]!.x0).toBeLessThanOrEqual(Math.min(...finite));
          expect(bins[bins.length - 1]!.x1).toBeGreaterThanOrEqual(
            Math.max(...finite),
          );
        }
        const isCount = !Array.isArray(opts?.thresholds);
        if (isCount && !opts?.domain && bins.length > 1) {
          const width = bins[0]!.x1 - bins[0]!.x0;
          for (const bin of bins) {
            expect(bin.x1 - bin.x0).toBeCloseTo(width, 6);
          }
        }
      }),
      { numRuns: 300, seed: 4506 },
    );
  });
});

describe("binData centres", () => {
  const expectCentresInside = (bins: HistogramBin[]) => {
    expect(bins.length).toBeGreaterThan(0);
    for (const bin of bins) {
      expect(Number.isFinite(bin.x)).toBe(true);
      expect(bin.x).toBeGreaterThanOrEqual(Math.min(bin.x0, bin.x1));
      expect(bin.x).toBeLessThanOrEqual(Math.max(bin.x0, bin.x1));
    }
  };

  it("are finite for a single large value (a bin with equal edges)", () => {
    const bins = binData([1e308]);
    expectCentresInside(bins);
    expect(bins[0]!.x).toBe(1e308);
  });

  it("are finite for large edges of the same sign", () => {
    expectCentresInside(
      binData([1.2e308, 1.6e308], { domain: [1e308, 1.7e308], thresholds: 1 }),
    );
    expectCentresInside(
      binData([-1.2e308], { domain: [-1.7e308, -1e308], thresholds: 1 }),
    );
  });

  it("are finite for large edges of opposite signs", () => {
    expectCentresInside(
      binData([0], { domain: [-1.7e308, 1.7e308], thresholds: [] }),
    );
  });
});
