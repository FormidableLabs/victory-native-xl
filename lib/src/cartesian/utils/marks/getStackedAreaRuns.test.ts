import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { PointsArray } from "../../../types";
import { getStackedAreaRuns } from "./getStackedAreaRuns";

const Y0 = 100;

// Canvas space: y grows downward, so a value of 30 px above the baseline is
// y = Y0 - 30.
const layer = (
  heights: (number | null)[],
  xs: number[] = heights.map((_, index) => index * 10),
): PointsArray =>
  heights.map((height, index) => ({
    x: xs[index]!,
    xValue: index,
    y: height === null ? null : Y0 - height,
    yValue: height,
  }));

describe("getStackedAreaRuns", () => {
  it("stacks each layer on the layers below it", () => {
    const runs = getStackedAreaRuns([layer([10, 20]), layer([5, 5])], Y0);

    expect(runs).toEqual([
      [
        [
          { x: 0, y: 90, y0: 100 },
          { x: 10, y: 80, y0: 100 },
        ],
      ],
      [
        [
          { x: 0, y: 85, y0: 90 },
          { x: 10, y: 75, y0: 80 },
        ],
      ],
    ]);
  });

  it("keeps stacking by data index after a gap in the layer itself", () => {
    const runs = getStackedAreaRuns(
      [layer([10, 20, 30]), layer([5, null, 5])],
      Y0,
    );

    expect(runs[1]).toEqual([
      [{ x: 0, y: 85, y0: 90 }],
      [{ x: 20, y: 65, y0: 70 }],
    ]);
  });

  it("gives a missing value no height in the layers above it", () => {
    const runs = getStackedAreaRuns(
      [layer([10, null, 30]), layer([5, 5, 5])],
      Y0,
    );

    expect(runs[1]).toEqual([
      [
        { x: 0, y: 85, y0: 90 },
        { x: 10, y: 95, y0: 100 },
        { x: 20, y: 65, y0: 70 },
      ],
    ]);
  });

  it("connectMissingData bridges a missing value, and the layer above sits on the bridged height", () => {
    const runs = getStackedAreaRuns(
      [layer([10, null, 30]), layer([5, 5, 5])],
      Y0,
      true,
    );

    expect(runs).toEqual([
      [
        [
          { x: 0, y: 90, y0: 100 },
          { x: 10, y: 80, y0: 100 },
          { x: 20, y: 70, y0: 100 },
        ],
      ],
      [
        [
          { x: 0, y: 85, y0: 90 },
          { x: 10, y: 75, y0: 80 },
          { x: 20, y: 65, y0: 70 },
        ],
      ],
    ]);
  });

  it("connectMissingData fills a gap by x, not by position", () => {
    const runs = getStackedAreaRuns(
      [layer([0, null, 40], [0, 30, 40])],
      Y0,
      true,
    );

    expect(runs[0]).toEqual([
      [
        { x: 0, y: 100, y0: 100 },
        { x: 30, y: 70, y0: 100 },
        { x: 40, y: 60, y0: 100 },
      ],
    ]);
  });

  it("connectMissingData keeps a filled value between its neighbours when x is out of order", () => {
    const runs = getStackedAreaRuns(
      [layer([10, null, 30], [0, 20, 10])],
      Y0,
      true,
    );

    expect(runs[0]![0]![1]).toEqual({ x: 20, y: 70, y0: 100 });

    const before = getStackedAreaRuns(
      [layer([10, null, 30], [10, 0, 20])],
      Y0,
      true,
    );

    expect(before[0]![0]![1]).toEqual({ x: 0, y: 90, y0: 100 });
  });

  it("connectMissingData matches the sum-of-heights model with inner gaps filled in x", () => {
    const height = fc.option(fc.integer({ min: 0, max: 40 }), { nil: null });
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 12 }).chain((length) =>
          fc.tuple(
            fc.array(
              fc.array(height, { minLength: length, maxLength: length }),
              { minLength: 1, maxLength: 4 },
            ),
            // Increasing, unevenly spaced x.
            fc
              .array(fc.integer({ min: 1, max: 50 }), {
                minLength: length,
                maxLength: length,
              })
              .map((steps) =>
                steps.reduce<number[]>(
                  (xs, step) => [...xs, (xs[xs.length - 1] ?? 0) + step],
                  [],
                ),
              ),
          ),
        ),
        ([layers, xs]) => {
          // Model: an inner gap takes the height on the straight line between
          // its present neighbours in x; leading and trailing gaps stay empty.
          const filled = layers.map((heights) =>
            heights.map((value, index) => {
              if (value !== null) return value;
              let before = index - 1;
              while (before >= 0 && heights[before] === null) before--;
              let after = index + 1;
              while (after < heights.length && heights[after] === null) after++;
              if (before < 0 || after >= heights.length) return null;
              const low = heights[before]!;
              const high = heights[after]!;
              return (
                low +
                ((high - low) * (xs[index]! - xs[before]!)) /
                  (xs[after]! - xs[before]!)
              );
            }),
          );
          const runs = getStackedAreaRuns(
            layers.map((heights) => layer(heights, xs)),
            Y0,
            true,
          );

          filled.forEach((heights, layerIndex) => {
            const expected = heights.flatMap((value, index) => {
              if (value === null) return [];
              const below = filled
                .slice(0, layerIndex)
                .reduce((sum, lower) => sum + (lower[index] ?? 0), 0);
              return [{ x: xs[index]!, y: Y0 - below - value, y0: Y0 - below }];
            });
            const actual = runs[layerIndex]!.flat();
            expect(actual).toHaveLength(expected.length);
            actual.forEach((point, index) => {
              expect(point.x).toBe(expected[index]!.x);
              expect(point.y).toBeCloseTo(expected[index]!.y, 9);
              expect(point.y0).toBeCloseTo(expected[index]!.y0, 9);
            });
            // Inner gaps are bridged, so a layer is one run or none.
            expect(runs[layerIndex]).toHaveLength(expected.length ? 1 : 0);
          });
        },
      ),
    );
  });

  it("matches a simple sum-of-heights model for any data with gaps", () => {
    const height = fc.option(fc.integer({ min: 0, max: 40 }), { nil: null });
    fc.assert(
      fc.property(
        fc
          .integer({ min: 1, max: 12 })
          .chain((length) =>
            fc.array(
              fc.array(height, { minLength: length, maxLength: length }),
              { minLength: 1, maxLength: 4 },
            ),
          ),
        (layers) => {
          const runs = getStackedAreaRuns(
            layers.map((heights) => layer(heights)),
            Y0,
          );

          layers.forEach((heights, layerIndex) => {
            // Model: a point sits on the sum of the present values below it.
            const expected = heights.flatMap((value, index) => {
              if (value === null) return [];
              const below = layers
                .slice(0, layerIndex)
                .reduce((sum, lower) => sum + (lower[index] ?? 0), 0);
              return [{ x: index * 10, y: Y0 - below - value, y0: Y0 - below }];
            });
            expect(runs[layerIndex]!.flat()).toEqual(expected);

            // A run starts at each present value that does not follow one.
            const runStarts = heights.filter(
              (value, index) =>
                value !== null && (index === 0 || heights[index - 1] === null),
            ).length;
            expect(runs[layerIndex]).toHaveLength(runStarts);
          });
        },
      ),
    );
  });
});
