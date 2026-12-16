import { scaleLinear, scaleLog } from "d3-scale";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { PointsArray } from "../../../types";
import {
  getLargerValueDirection,
  getMinLengthBarPoints,
  getMinLengthValuePx,
} from "./getMinLengthBarPoints";

describe("getLargerValueDirection", () => {
  it("reads the scale's direction", () => {
    expect(getLargerValueDirection(scaleLinear([0, 10], [200, 0]), 1)).toBe(-1);
    expect(getLargerValueDirection(scaleLinear([0, 10], [0, 300]), -1)).toBe(1);
    // An inverted y domain: larger values go down.
    expect(getLargerValueDirection(scaleLinear([10, 0], [200, 0]), -1)).toBe(1);
    expect(getLargerValueDirection(scaleLog([1, 100], [200, 0]), 1)).toBe(-1);
  });

  it("falls back when the scale cannot tell", () => {
    expect(getLargerValueDirection(scaleLinear([5, 5], [200, 0]), -1)).toBe(-1);
  });
});

describe("getMinLengthValuePx", () => {
  const args = { base: 0, basePx: 100, largerDirection: -1 as const };

  it("keeps a long enough bar", () => {
    expect(
      getMinLengthValuePx({ ...args, value: 5, valuePx: 50, minLength: 10 }),
    ).toBe(50);
  });

  it("grows a short bar toward its side, and zero toward larger values", () => {
    expect(
      getMinLengthValuePx({ ...args, value: 1, valuePx: 98, minLength: 10 }),
    ).toBe(90);
    expect(
      getMinLengthValuePx({ ...args, value: -1, valuePx: 102, minLength: 10 }),
    ).toBe(110);
    expect(
      getMinLengthValuePx({ ...args, value: 0, valuePx: 100, minLength: 10 }),
    ).toBe(90);
  });

  it("draws at least minLength for any finite value (property)", () => {
    fc.assert(
      fc.property(
        fc.double({ min: -50, max: 50, noNaN: true }),
        fc.double({ min: -20, max: 20, noNaN: true }),
        fc.double({ min: 0, max: 80, noNaN: true }),
        fc.constantFrom<1 | -1>(1, -1),
        (value, base, minLength, largerDirection) => {
          const scale = scaleLinear(
            [-50, 50],
            largerDirection === 1 ? [0, 300] : [300, 0],
          );
          const basePx = scale(base);
          const drawn = getMinLengthValuePx({
            value,
            valuePx: scale(value),
            base,
            basePx,
            minLength,
            largerDirection,
          });
          expect(Math.abs(drawn - basePx)).toBeGreaterThanOrEqual(
            minLength - 1e-9,
          );
          // The drawn end is on the value's side of the base (zero: larger).
          const side = Math.sign(drawn - basePx) * largerDirection;
          if (Math.abs(drawn - basePx) > 0) {
            expect(side).toBe(value < base ? -1 : 1);
          }
        },
      ),
      { numRuns: 200, seed: 4508 },
    );
  });
});

describe("getMinLengthBarPoints", () => {
  const POINTS: PointsArray = [
    { x: 10, xValue: "a", y: 99, yValue: 0.1 },
    { x: 20, xValue: "b", y: null, yValue: null },
    { x: 30, xValue: "c", y: 20, yValue: 8 },
  ];
  const options = {
    baseline: 0,
    baselinePx: 100,
    valueAxis: "y" as const,
    largerDirection: -1 as const,
  };

  it("returns the same array when minLength is not positive", () => {
    expect(
      getMinLengthBarPoints({ ...options, points: POINTS, minLength: 0 }),
    ).toBe(POINTS);
  });

  it("moves only short bars, and never a null", () => {
    expect(
      getMinLengthBarPoints({ ...options, points: POINTS, minLength: 5 }),
    ).toEqual([{ ...POINTS[0], y: 95 }, POINTS[1], POINTS[2]]);
  });

  it("grows range bars from the lower end", () => {
    expect(
      getMinLengthBarPoints({
        ...options,
        points: [{ x: 10, xValue: "a", y: 49, yValue: 5.1 }],
        lowerPoints: [{ x: 10, xValue: "a", y: 50, yValue: 5 }],
        minLength: 6,
      }),
    ).toEqual([{ x: 10, xValue: "a", y: 44, yValue: 5.1 }]);
  });
});
