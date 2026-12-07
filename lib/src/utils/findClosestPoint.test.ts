import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { findClosestPoint } from "./findClosestPoint";

const xValues = Array.from({ length: 10 }).map((_, i) => i * 10);

describe("findClosesPoint", () => {
  it("chooses 0-index if target is less than first point", () => {
    expect(findClosestPoint(xValues, -10)).toBe(0);
  });

  it("chooses last-index if target is greater than last point", () => {
    expect(findClosestPoint(xValues, 110)).toBe(xValues.length - 1);
  });

  it("chooses index of closest point", () => {
    expect(findClosestPoint(xValues, 2)).toBe(0);
    expect(findClosestPoint(xValues, 8)).toBe(1);
    expect(findClosestPoint(xValues, 12)).toBe(1);
    expect(findClosestPoint(xValues, 78)).toBe(8);
  });

  it("rounds up if split exactly between two points", () => {
    expect(findClosestPoint(xValues, 5)).toBe(1);
  });
});

describe("findClosestPoint properties", () => {
  const sortedDistinct = fc
    .uniqueArray(fc.integer({ min: -10_000, max: 10_000 }), {
      minLength: 1,
      maxLength: 50,
    })
    .map((values) => values.sort((a, b) => a - b));
  const target = fc.double({ min: -20_000, max: 20_000, noNaN: true });

  it("always returns an index in range", () => {
    fc.assert(
      fc.property(sortedDistinct, target, (positions, x) => {
        const index = findClosestPoint(positions, x);
        expect(index).not.toBeNull();
        expect(index).toBeGreaterThanOrEqual(0);
        expect(index).toBeLessThan(positions.length);
      }),
    );
  });

  it("never moves backwards as the pointer moves forwards", () => {
    fc.assert(
      fc.property(sortedDistinct, target, target, (positions, a, b) => {
        const [lo, hi] = a <= b ? [a, b] : [b, a];
        expect(findClosestPoint(positions, lo)!).toBeLessThanOrEqual(
          findClosestPoint(positions, hi)!,
        );
      }),
    );
  });

  it("returns i when touching exactly on position i", () => {
    fc.assert(
      fc.property(sortedDistinct, (positions) => {
        positions.forEach((position, i) => {
          expect(findClosestPoint(positions, position)).toBe(i);
        });
      }),
    );
  });

  it("returns null for no positions", () => {
    expect(findClosestPoint([], 10)).toBeNull();
  });
});
