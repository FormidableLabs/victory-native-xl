import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { findClosestCategory } from "./getNearestChartPoint";

const xValues = Array.from({ length: 10 }).map((_, i) => i * 10);

describe("findClosestCategory", () => {
  it("clamps a touch before the first or after the last category", () => {
    expect(findClosestCategory(xValues, "ascending", -10)).toBe(0);
    expect(findClosestCategory(xValues, "ascending", 110)).toBe(9);
    const reversed = [...xValues].reverse();
    expect(findClosestCategory(reversed, "descending", -10)).toBe(9);
    expect(findClosestCategory(reversed, "descending", 110)).toBe(0);
  });

  it("chooses the closest category", () => {
    expect(findClosestCategory(xValues, "ascending", 2)).toBe(0);
    expect(findClosestCategory(xValues, "ascending", 8)).toBe(1);
    expect(findClosestCategory(xValues, "ascending", 12)).toBe(1);
    expect(findClosestCategory(xValues, "ascending", 78)).toBe(8);
  });

  it("goes to the later datum halfway between two categories", () => {
    expect(findClosestCategory(xValues, "ascending", 5)).toBe(1);
    expect(findClosestCategory([10, 0], "descending", 5)).toBe(1);
    expect(findClosestCategory([10, 0, 20], "unordered", 5)).toBe(1);
  });

  it("goes to the first datum on a repeated position", () => {
    const repeated = [0, 10, 10, 10, 20];
    for (const touch of [8, 10, 12]) {
      expect(findClosestCategory(repeated, "ascending", touch)).toBe(1);
    }
    expect(findClosestCategory([20, 10, 10, 0], "descending", 12)).toBe(1);
    expect(findClosestCategory([20, 10, 10, 0], "descending", 8)).toBe(1);
  });

  it("skips categories that are not finite", () => {
    const gaps = [Number.NaN, 0, Number.NaN, Number.NaN, 100, Number.NaN];
    expect(findClosestCategory(gaps, "ascending", -5)).toBe(1);
    expect(findClosestCategory(gaps, "ascending", 40)).toBe(1);
    expect(findClosestCategory(gaps, "ascending", 60)).toBe(4);
    expect(findClosestCategory(gaps, "ascending", 500)).toBe(4);
    expect(findClosestCategory(gaps, undefined, 60)).toBe(4);
    expect(findClosestCategory([Number.NaN], "ascending", 1)).toBeNull();
  });

  it("returns null for no positions", () => {
    expect(findClosestCategory([], "ascending", 10)).toBeNull();
    expect(findClosestCategory([], undefined, 10)).toBeNull();
  });
});

describe("findClosestCategory properties", () => {
  const sortedDistinct = fc
    .uniqueArray(fc.integer({ min: -10_000, max: 10_000 }), {
      minLength: 1,
      maxLength: 50,
    })
    .map((values) => values.sort((a, b) => a - b));
  const target = fc.double({ min: -20_000, max: 20_000, noNaN: true });

  it("never moves backwards as the pointer moves forwards", () => {
    fc.assert(
      fc.property(sortedDistinct, target, target, (positions, a, b) => {
        const [lo, hi] = a <= b ? [a, b] : [b, a];
        expect(findClosestCategory(positions, "ascending", lo)!).toBe(
          Math.min(
            findClosestCategory(positions, "ascending", lo)!,
            findClosestCategory(positions, "ascending", hi)!,
          ),
        );
      }),
    );
  });

  it("returns i when touching exactly on position i", () => {
    fc.assert(
      fc.property(sortedDistinct, (positions) => {
        positions.forEach((position, i) => {
          expect(findClosestCategory(positions, "ascending", position)).toBe(i);
        });
      }),
    );
  });

  /**
   * The rule, by brute force: the nearest finite category; between two
   * positions equally near, the later datum's; at that position, the first
   * datum.
   */
  const oracle = (positions: readonly number[], touch: number) => {
    let best: number | null = null;
    positions.forEach((position, i) => {
      if (!Number.isFinite(position)) return;
      const distance = Math.abs(touch - position);
      const bestDistance =
        best === null ? Infinity : Math.abs(touch - positions[best]!);
      if (distance < bestDistance) best = i;
      else if (distance === bestDistance && position !== positions[best!]) {
        best = i;
      }
    });
    if (best === null) return null;
    const at = positions[best];
    return positions.findIndex((position) => position === at);
  };

  // Sorted positions, repeats allowed, with gaps that are not finite.
  const sortedWithGaps = fc
    .array(
      fc.oneof(
        { weight: 4, arbitrary: fc.integer({ min: -50, max: 50 }) },
        { weight: 1, arbitrary: fc.constant(Number.NaN) },
      ),
      { maxLength: 30 },
    )
    .map((values) => {
      const finite = values
        .filter((value) => Number.isFinite(value))
        .sort((a, b) => a - b);
      return values.map((value) =>
        Number.isFinite(value) ? finite.shift()! : value,
      );
    });
  const touch = fc.double({ min: -60, max: 60, noNaN: true });

  it("follows the rule for ascending and descending positions with gaps", () => {
    fc.assert(
      fc.property(sortedWithGaps, touch, (positions, at) => {
        expect(findClosestCategory(positions, "ascending", at)).toBe(
          oracle(positions, at),
        );
        const reversed = [...positions].reverse();
        expect(findClosestCategory(reversed, "descending", at)).toBe(
          oracle(reversed, at),
        );
      }),
    );
  });

  it("follows the rule for distinct positions in any order", () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: -50, max: 50 }), { maxLength: 30 }),
        touch,
        (positions, at) => {
          expect(findClosestCategory(positions, "unordered", at)).toBe(
            oracle(positions, at),
          );
        },
      ),
    );
  });
});
