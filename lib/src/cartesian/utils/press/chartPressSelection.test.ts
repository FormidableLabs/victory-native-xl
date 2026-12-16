import { describe, expect, it } from "vitest";
import fc from "fast-check";
import rawFixture from "../../../../test/fixtures/selection-sequences.json";
import {
  buildPressContext,
  DEFAULT_PRESS_OPTIONS,
  getTapHitOracle,
  makeTransform,
  parsePressFixture,
} from "../../../../test/press/pressHarness";
import { getChartTapHit, getChartTapOptions } from "./chartPressSelection";

const file = parsePressFixture(rawFixture);

const quarter = (min: number, max: number) =>
  fc.integer({ min, max }).map((value) => value / 4);
// Anywhere, or within 2 px of a plot edge (the fixtures' edges are 0, 200
// and 400).
const coordinate = fc.oneof(
  quarter(-200, 1800),
  fc
    .tuple(fc.constantFrom(0, 200, 400), quarter(-8, 8))
    .map(([edge, offset]) => edge + offset),
);

describe("getChartTapOptions", () => {
  it("turns taps on for true or an object, with no limit by default", () => {
    expect(getChartTapOptions(undefined)).toEqual({
      enabled: false,
      maxDistance: Infinity,
    });
    expect(getChartTapOptions(false)).toEqual({
      enabled: false,
      maxDistance: Infinity,
    });
    expect(getChartTapOptions(true)).toEqual({
      enabled: true,
      maxDistance: Infinity,
    });
    expect(getChartTapOptions({})).toEqual({
      enabled: true,
      maxDistance: Infinity,
    });
    expect(getChartTapOptions({ maxDistance: 12 })).toEqual({
      enabled: true,
      maxDistance: 12,
    });
  });

  it("defaults maxDistance to 0 with a target, and replaces a negative or NaN one", () => {
    expect(getChartTapOptions({ maxDistance: -1 }).maxDistance).toBe(Infinity);
    for (const target of ["lane", "mark"] as const) {
      expect(getChartTapOptions({ target })).toEqual({
        enabled: true,
        maxDistance: 0,
        target,
      });
      expect(getChartTapOptions({ target, maxDistance: NaN }).maxDistance).toBe(
        0,
      );
      expect(getChartTapOptions({ target, maxDistance: 8 }).maxDistance).toBe(
        8,
      );
    }
    // @ts-expect-error an unknown target, as untyped JavaScript can pass
    expect(getChartTapOptions({ target: "point" })).toEqual({
      enabled: true,
      maxDistance: Infinity,
    });
  });
});

describe("getChartTapHit", () => {
  it("matches the reference hit test on every fixture, transform and maxDistance", () => {
    const fixtures = Object.values(file.fixtures);
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: fixtures.length - 1 }),
        // Quarter-pixel grids: fast-check's doubles cluster near 0, which
        // would leave the plot edges and maxDistance untested.
        fc.record({
          kx: quarter(2, 16),
          ky: quarter(2, 16),
          tx: quarter(-800, 800),
          ty: quarter(-800, 800),
        }),
        fc.boolean(),
        fc.boolean(),
        fc.oneof(fc.constant(Infinity), quarter(0, 240)),
        coordinate,
        coordinate,
        (fixtureIndex, t, transformed, horizontal, maxDistance, x, y) => {
          // The fixtures are vertical; the same positions on the y axis
          // cover horizontal charts (their plots are square).
          const fixture = horizontal
            ? { ...fixtures[fixtureIndex]!, orientation: "horizontal" as const }
            : fixtures[fixtureIndex]!;
          const world = {
            fixture,
            transform: transformed
              ? makeTransform(t.kx, t.ky, t.tx, t.ty)
              : undefined,
          };
          const options = { ...DEFAULT_PRESS_OPTIONS, tap: true, maxDistance };
          const hit = getChartTapHit(
            buildPressContext(world),
            {
              tap: { enabled: true, maxDistance },
              plotBounds: fixture.plotBounds,
            },
            { x, y },
          );
          expect(hit).toBe(getTapHitOracle(world, options, { x, y }));
        },
      ),
      { seed: 20261027, numRuns: 1000 },
    );
  });

  it("includes the plot edges and a distance of exactly maxDistance", () => {
    const fixture = file.fixtures["five-points"]!;
    const ctx = buildPressContext({ fixture, transform: undefined });
    const hit = (x: number, y: number, maxDistance = Infinity) =>
      getChartTapHit(
        ctx,
        { tap: { enabled: true, maxDistance }, plotBounds: fixture.plotBounds },
        { x, y },
      );
    // five-points: categories at x 0…400, plot 0…400 on both axes.
    expect(hit(0, 0)).toBe(0);
    expect(hit(400, 400)).toBe(4);
    expect(hit(-0.25, 200)).toBe(-1);
    expect(hit(400.25, 200)).toBe(-1);
    expect(hit(200, -0.25)).toBe(-1);
    expect(hit(200, 400.25)).toBe(-1);
    expect(hit(120, 200, 20)).toBe(1);
    expect(hit(120.25, 200, 20)).toBe(-1);
  });
});
