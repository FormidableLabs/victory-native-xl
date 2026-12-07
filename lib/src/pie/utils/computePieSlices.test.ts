import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { computePieSlices } from "./computePieSlices";

const base = {
  valueKey: "value",
  labelKey: "label",
  colorKey: "color",
  startAngle: 0,
  circleSweepDegrees: 360,
  innerRadius: 0,
  radius: 50,
  center: { x: 50, y: 50 },
};
const datum = (value: number, label = "a") => ({ value, label, color: "red" });

describe("computePieSlices", () => {
  it.each([
    ["without a pad", 0],
    ["with a pad", 10],
  ])("gives each slice its datum's index in data, %s", (_, padAngle) => {
    const slices = computePieSlices({
      ...base,
      padAngle,
      data: [datum(3, "a"), datum(0, "b"), datum(1, "c")],
    });

    expect(slices.map(({ index, label }) => ({ index, label }))).toEqual([
      { index: 0, label: "a" },
      { index: 1, label: "b" },
      { index: 2, label: "c" },
    ]);
  });

  it("splits the sweep in proportion to each value", () => {
    const slices = computePieSlices({
      ...base,
      startAngle: 90,
      data: [datum(1, "a"), datum(3, "b")],
    });

    expect(
      slices.map(({ startAngle, endAngle, sweepAngle }) => ({
        startAngle,
        endAngle,
        sweepAngle,
      })),
    ).toEqual([
      { startAngle: 90, endAngle: 180, sweepAngle: 90 },
      { startAngle: 180, endAngle: 450, sweepAngle: 270 },
    ]);
    expect(slices.map((slice) => slice.sliceIsEntireCircle)).toEqual([
      false,
      false,
    ]);
  });

  it("draws a single value as a partial arc when the sweep is partial", () => {
    const [slice] = computePieSlices({
      ...base,
      circleSweepDegrees: 180,
      data: [datum(5)],
    });

    expect(slice).toMatchObject({
      sweepAngle: 180,
      sliceIsEntireCircle: false,
    });
  });

  it("draws a single value as a full circle when the sweep is full", () => {
    const [slice] = computePieSlices({ ...base, data: [datum(5)] });

    expect(slice).toMatchObject({ sweepAngle: 360, sliceIsEntireCircle: true });
  });

  it("draws a single value as a full circle counterclockwise", () => {
    const [slice] = computePieSlices({
      ...base,
      circleSweepDegrees: -360,
      data: [datum(5)],
    });

    expect(slice).toMatchObject({
      sweepAngle: -360,
      sliceIsEntireCircle: true,
    });
  });

  it("marks the only non-zero slice as the full circle", () => {
    const slices = computePieSlices({
      ...base,
      data: [datum(0, "a"), datum(4, "b"), datum(0, "c")],
    });

    expect(slices.map((slice) => slice.sliceIsEntireCircle)).toEqual([
      false,
      true,
      false,
    ]);
  });

  it("gives every slice an empty sweep when the values sum to zero", () => {
    const slices = computePieSlices({
      ...base,
      data: [datum(0, "a"), datum(0, "b")],
    });

    expect(slices.map((slice) => slice.sweepAngle)).toEqual([0, 0]);
    expect(slices.every((slice) => Number.isFinite(slice.endAngle))).toBe(true);
  });

  it("tiles the sweep exactly for any non-negative values", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 1000 }), {
          minLength: 1,
          maxLength: 12,
        }),
        fc.integer({ min: -360, max: 360 }),
        fc.integer({ min: 1, max: 360 }),
        (values, startAngle, circleSweepDegrees) => {
          const slices = computePieSlices({
            ...base,
            startAngle,
            circleSweepDegrees,
            data: values.map((value) => datum(value)),
          });
          const total = values.reduce((sum, value) => sum + value, 0);

          slices.forEach((slice, index) => {
            expect(slice.startAngle).toBe(
              index === 0 ? startAngle : slices[index - 1]!.endAngle,
            );
            expect(slice.sweepAngle).toBeGreaterThanOrEqual(0);
          });
          const swept = slices.reduce((sum, s) => sum + s.sweepAngle, 0);
          expect(swept).toBeCloseTo(total > 0 ? circleSweepDegrees : 0, 6);
        },
      ),
    );
  });
});

/**
 * Fixed so a failure reproduces. The padAngle properties, with pa the
 * clamped pad, S the sweep and n the number of positive slices:
 * - PA1 padAngle <= 0 or not finite draws no pad;
 * - PA2 the slots tile the sweep;
 * - PA3 each drawn sweep is the slice's value times one constant k >= 0;
 * - PA4 no drawn sweep is negative, and neighbouring drawn arcs are pa apart;
 * - PA5 fewer than two positive slices draw no pad;
 * - PA6 the pad is clamped to S / n, and no angle is NaN.
 */
const PAD_SEED = 20261027;

/** The drawn arc of a slice: its slot less half its pad at each end. */
const drawnArc = (slice: { startAngle: number; endAngle: number }, pad = 0) => {
  const dir = slice.endAngle < slice.startAngle ? -1 : 1;
  return {
    start: slice.startAngle + (dir * pad) / 2,
    end: slice.endAngle - (dir * pad) / 2,
    sweep: dir * (slice.endAngle - slice.startAngle) - pad,
  };
};

describe("computePieSlices padAngle", () => {
  const noPad = (data: ReturnType<typeof datum>[], extra = {}) =>
    computePieSlices({ ...base, ...extra, data });

  it("gives each positive slice a slot of v·k + pa and pa as its padAngle", () => {
    // S = 360, n = 4, pa = 10, k = (360 - 40) / 10 = 32.
    const slices = noPad([datum(1), datum(2), datum(3), datum(4)], {
      startAngle: 90,
      padAngle: 10,
    });

    expect(
      slices.map(({ startAngle, endAngle, sweepAngle, padAngle }) => [
        startAngle,
        endAngle,
        sweepAngle,
        padAngle,
      ]),
    ).toEqual([
      [90, 132, 42, 10],
      [132, 206, 74, 10],
      [206, 312, 106, 10],
      [312, 450, 138, 10],
    ]);
    expect(slices.map((slice) => drawnArc(slice, 10).sweep)).toEqual([
      32, 64, 96, 128,
    ]);
  });

  it("pads only positive slices; the others get a zero slot and no pad", () => {
    // P = {6, 2}, n = 2, pa = 20, k = (360 - 40) / 8 = 40.
    const slices = noPad([datum(6), datum(0), datum(-3), datum(2)], {
      padAngle: 20,
    });

    expect(
      slices.map(({ startAngle, endAngle, padAngle }) => [
        startAngle,
        endAngle,
        padAngle,
      ]),
    ).toEqual([
      [0, 260, 20],
      [260, 260, 0],
      [260, 260, 0],
      [260, 360, 20],
    ]);
  });

  it("runs a counterclockwise sweep from the start angle", () => {
    const slices = noPad([datum(1), datum(1)], {
      startAngle: 90,
      circleSweepDegrees: -180,
      padAngle: 30,
    });

    expect(
      slices.map(({ startAngle, endAngle, sweepAngle }) => [
        startAngle,
        endAngle,
        sweepAngle,
      ]),
    ).toEqual([
      [90, 0, -90],
      [0, -90, -90],
    ]);
    expect(drawnArc(slices[0]!, 30)).toEqual({ start: 75, end: 15, sweep: 60 });
  });

  it("PA1/PA5: no pad without two positive slices, or with padAngle <= 0", () => {
    const cases: [ReturnType<typeof datum>[], number][] = [
      [[datum(1), datum(2), datum(3)], 0],
      [[datum(1), datum(2), datum(3)], -5],
      [[datum(1), datum(2), datum(3)], Number.NaN],
      [[datum(1), datum(2), datum(3)], Number.POSITIVE_INFINITY],
      [[datum(5)], 10],
      [[datum(0), datum(4), datum(0)], 10],
      [[datum(-3), datum(1), datum(-4)], 10],
      [[datum(0), datum(0)], 10],
      [[], 10],
    ];
    for (const [data, padAngle] of cases) {
      expect(noPad(data, { padAngle })).toStrictEqual(noPad(data));
    }
  });

  it("PA6: clamps the pad to S / n; then every drawn sweep is zero", () => {
    const slices = noPad([datum(1), datum(5), datum(2)], {
      circleSweepDegrees: 90,
      padAngle: 60,
    });

    expect(slices.map((slice) => slice.padAngle)).toEqual([30, 30, 30]);
    expect(slices.map((slice) => drawnArc(slice, 30).sweep)).toEqual([0, 0, 0]);
    expect(slices.at(-1)!.endAngle).toBe(90);
  });

  it("PA6: never draws a negative sweep when the pad takes the whole sweep", () => {
    // pa = 100 / 11; 100 - 11 * pa rounds below zero. The drawn sweep is
    // the slot's width less its pad (the slot ends carry rounding of their
    // own, which buildSlicePath clamps).
    const slices = noPad(
      Array.from({ length: 11 }, () => datum(1)),
      { circleSweepDegrees: 100, padAngle: 20 },
    );

    slices.forEach((slice) => {
      expect(Math.abs(slice.sweepAngle) - slice.padAngle!).toBe(0);
    });
  });

  const padArbitraries = [
    fc.array(
      fc.oneof(
        fc.integer({ min: 1, max: 1000 }),
        fc.double({ min: 1e-6, max: 1e6, noNaN: true }),
        fc.constant(0),
        fc.integer({ min: -100, max: -1 }),
      ),
      { minLength: 0, maxLength: 12 },
    ),
    fc.double({ min: -720, max: 720, noNaN: true }),
    fc.oneof(
      fc.integer({ min: 1, max: 360 }),
      fc.integer({ min: -360, max: -1 }),
      fc.double({ min: 1, max: 360, noNaN: true }),
    ),
    fc.oneof(
      fc.double({ min: 1e-6, max: 400, noNaN: true }),
      fc.integer({ min: 1, max: 90 }),
      // Always clamps: pa = S / n.
      fc.constant(720),
    ),
  ] as const;

  it("PA2-PA6 hold for any data, start, sweep and pad", () => {
    fc.assert(
      fc.property(
        ...padArbitraries,
        (values, startAngle, circleSweepDegrees, padAngle) => {
          const slices = computePieSlices({
            ...base,
            startAngle,
            circleSweepDegrees,
            padAngle,
            data: values.map((value) => datum(value)),
          });
          const positive = values.filter((value) => value > 0);
          const n = positive.length;
          const S = Math.abs(circleSweepDegrees);

          if (n < 2) {
            // PA5
            expect(slices).toStrictEqual(
              computePieSlices({
                ...base,
                startAngle,
                circleSweepDegrees,
                data: values.map((value) => datum(value)),
              }),
            );
            return;
          }

          const pa = Math.min(padAngle, S / n);
          // PA2: slots tile the sweep.
          slices.forEach((slice, i) => {
            expect(slice.startAngle).toBe(
              i === 0 ? startAngle : slices[i - 1]!.endAngle,
            );
          });
          expect(
            Math.abs(
              slices.at(-1)!.endAngle - (startAngle + circleSweepDegrees),
            ),
          ).toBeLessThanOrEqual(1e-9 * Math.max(1, Math.abs(startAngle) + S));

          const drawn = slices.map((slice, i) => {
            const isPositive = values[i]! > 0;
            // PA6: the pad is clamped; no NaN anywhere.
            expect(slice.padAngle).toBe(isPositive ? pa : 0);
            expect(Number.isFinite(slice.startAngle)).toBe(true);
            expect(Number.isFinite(slice.endAngle)).toBe(true);
            if (!isPositive) expect(slice.endAngle).toBe(slice.startAngle);
            return drawnArc(slice, slice.padAngle);
          });

          // PA3: drawn sweep / value is one constant k >= 0.
          const k = Math.max(
            0,
            (S - n * pa) / positive.reduce((a, b) => a + b, 0),
          );
          drawn.forEach((arc, i) => {
            if (!(values[i]! > 0)) return;
            // The slot less its pad is never below zero, not even by
            // rounding.
            expect(
              Math.abs(slices[i]!.sweepAngle) - slices[i]!.padAngle!,
            ).toBeGreaterThanOrEqual(0);
            // PA4: never negative.
            expect(arc.sweep).toBeGreaterThanOrEqual(-1e-9);
            expect(Math.abs(arc.sweep - values[i]! * k)).toBeLessThanOrEqual(
              1e-9 * Math.max(1, S),
            );
          });

          // PA4: the gap between neighbouring drawn arcs is exactly pa.
          const dir = circleSweepDegrees < 0 ? -1 : 1;
          const arcs = drawn.filter((_, i) => values[i]! > 0);
          for (let i = 1; i < arcs.length; i++) {
            const gap = dir * (arcs[i]!.start - arcs[i - 1]!.end);
            expect(Math.abs(gap - pa)).toBeLessThanOrEqual(
              1e-9 * Math.max(1, S),
            );
          }
          // The outer ends are inset by pa / 2.
          expect(
            Math.abs(dir * (arcs[0]!.start - startAngle) - pa / 2),
          ).toBeLessThanOrEqual(1e-9 * Math.max(1, S));
        },
      ),
      { seed: PAD_SEED, numRuns: 500 },
    );
  });
});

describe("computePieSlices cornerRadius", () => {
  const data = [datum(1), datum(0), datum(3)];

  it("carries a positive cornerRadius on every slice", () => {
    for (const padAngle of [0, 10]) {
      const slices = computePieSlices({
        ...base,
        data,
        padAngle,
        cornerRadius: 12,
      });
      expect(slices.map((slice) => slice.cornerRadius)).toEqual([12, 12, 12]);
      const { cornerRadius: _, ...withoutCorners } = slices[0]!;
      expect(withoutCorners).toStrictEqual(
        computePieSlices({ ...base, data, padAngle })[0],
      );
    }
  });

  it("leaves slices untouched for 0, negative or NaN", () => {
    for (const cornerRadius of [0, -4, Number.NaN]) {
      expect(computePieSlices({ ...base, data, cornerRadius })).toStrictEqual(
        computePieSlices({ ...base, data }),
      );
    }
  });
});
