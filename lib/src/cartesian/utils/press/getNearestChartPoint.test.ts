import fs from "node:fs";
import path from "node:path";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { getNearestChartPoint } from "./getNearestChartPoint";
import { getPositionOrder } from "../data/getPositionOrder";

type Positions = (number | null)[];

const chart = (
  categoryPositions: number[],
  series: Record<string, Positions>,
  orientation: "vertical" | "horizontal" = "vertical",
  categoryOrder?: ReturnType<typeof getPositionOrder>,
) => ({
  orientation,
  yKeys: Object.keys(series),
  categoryPositions,
  categoryOrder,
  series: Object.fromEntries(
    Object.entries(series).map(([key, positions]) => [
      key,
      { positions, values: positions },
    ]),
  ),
});

const unit = { x: 1, y: 1 };

describe("getNearestChartPoint", () => {
  it("picks the nearest point of any key by screen distance", () => {
    const ctx = chart([0, 100, 200], { a: [50, 50, 50], b: [300, 0, 300] });
    // (100, 0) of key b is 10 px away; key a at datum 1 is 50 px away.
    expect(getNearestChartPoint(ctx, { x: 100, y: 10 }, unit)).toEqual({
      index: 1,
      distance: 10,
    });
    // Closer to datum 0's category, but nearer datum 1's b point.
    expect(getNearestChartPoint(ctx, { x: 60, y: 0 }, unit)?.index).toBe(1);
  });

  it("swaps the axes on a horizontal chart", () => {
    const ctx = chart([0, 100], { a: [40, 300] }, "horizontal");
    // Points are (40, 0) and (300, 100).
    expect(getNearestChartPoint(ctx, { x: 290, y: 40 }, unit)?.index).toBe(1);
    expect(getNearestChartPoint(ctx, { x: 40, y: 60 }, unit)?.index).toBe(0);
  });

  it("measures in screen px under a non-uniform scale", () => {
    const ctx = chart([0, 30], { a: [0, 10] });
    // Canvas distances: 10 to datum 0, 20 to datum 1; with ky = 4 the
    // screen distances are 40 and 20.
    const point = { x: 10, y: 10 };
    expect(getNearestChartPoint(ctx, point, unit)?.index).toBe(0);
    expect(getNearestChartPoint(ctx, point, { x: 1, y: 4 })).toEqual({
      index: 1,
      distance: 20,
    });
  });

  it("breaks ties by the lowest datum, then the first key", () => {
    const ctx = chart([0, 20], { a: [10, 0], b: [0, 10] });
    expect(getNearestChartPoint(ctx, { x: 10, y: 0 }, unit)?.index).toBe(0);
  });

  it("skips points that are not finite, and finds none without one", () => {
    const ctx = chart([0, 100, NaN], {
      a: [null, 0, 0],
      b: [-Infinity, NaN, 0],
    });
    expect(getNearestChartPoint(ctx, { x: 0, y: 0 }, unit)?.index).toBe(1);
    expect(
      getNearestChartPoint(chart([0], { a: [null] }), { x: 0, y: 0 }, unit),
    ).toBeNull();
    expect(getNearestChartPoint(chart([], {}), { x: 0, y: 0 }, unit)).toBe(
      null,
    );
  });

  it("is all worklets (the tap hit runs on the UI thread)", () => {
    const source = fs.readFileSync(
      path.join(__dirname, "getNearestChartPoint.ts"),
      "utf8",
    );
    const functions = [
      ...source.matchAll(/^(?:export )?const (\w+) = \(/gm),
    ].map((match) => match[1]!);
    expect(functions).toEqual([
      "isFiniteNumber",
      "searchCategory",
      "findClosestCategory",
      "getNearestChartPoint",
    ]);
    for (const name of functions) {
      // Parameter types hold braces, so check from the arrow's body.
      const declaration = source.slice(source.indexOf(`const ${name} = (`));
      const body = declaration.slice(declaration.indexOf("=> {") + 3);
      expect(body, name).toMatch(/^\{\s*"worklet";/);
    }
  });

  it("equals a brute force over random charts", () => {
    const position = fc.oneof(
      fc.integer({ min: -50, max: 50 }),
      fc.constant(null),
      fc.constant(NaN),
      fc.constant(-Infinity),
    );
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: -50, max: 50 }), { maxLength: 12 }),
        fc.array(fc.array(position, { minLength: 12, maxLength: 12 }), {
          minLength: 1,
          maxLength: 3,
        }),
        fc.boolean(),
        fc.record({
          x: fc.integer({ min: -60, max: 60 }),
          y: fc.integer({ min: -60, max: 60 }),
        }),
        fc.record({
          x: fc.constantFrom(0.5, 1, 2, 3),
          y: fc.constantFrom(0.5, 1, 2, 3),
        }),
        (categories, keyPositions, horizontal, point, scale) => {
          const series = Object.fromEntries(
            keyPositions.map((positions, k) => [`k${k}`, positions]),
          );
          const ctx = chart(
            categories,
            series,
            horizontal ? "horizontal" : "vertical",
          );
          let best: { index: number; distance: number } | null = null;
          for (const [d, c] of categories.entries()) {
            for (const positions of keyPositions) {
              const v = positions[d];
              if (!Number.isFinite(c) || v == null || !Number.isFinite(v)) {
                continue;
              }
              const [qx, qy] = horizontal ? [v, c] : [c, v];
              const distance = Math.hypot(
                scale.x * (point.x - qx),
                scale.y * (point.y - qy),
              );
              if (!best || distance < best.distance) {
                best = { index: d, distance };
              }
            }
          }
          const hit = getNearestChartPoint(ctx, point, scale);
          expect(hit?.index ?? null).toBe(best?.index ?? null);
          if (hit && best) {
            expect(hit.distance).toBeCloseTo(best.distance, 9);
          }
        },
      ),
      { seed: 20261117, numRuns: 500 },
    );
  });

  it("reads few category positions on sorted data with gaps", () => {
    const n = 10_000;
    // Every third category is a gap.
    const positions = Array.from({ length: n }, (_, i) =>
      i % 3 === 0 ? NaN : i,
    );
    let reads = 0;
    const counted = new Proxy(positions, {
      get(target, key, receiver) {
        if (typeof key === "string" && /^\d+$/.test(key)) reads++;
        return Reflect.get(target, key, receiver);
      },
    });
    const ctx = chart(
      counted,
      { a: positions.map((i) => i % 50) },
      "vertical",
      getPositionOrder(positions),
    );

    expect(getNearestChartPoint(ctx, { x: 4321.4, y: 21 }, unit)?.index).toBe(
      4321,
    );
    expect(reads).toBeLessThan(200);
  });

  it("equals the full scan on sorted charts (ties, gaps, reversed, repeats)", () => {
    const gap = fc.constantFrom(null, NaN, Infinity, -Infinity);
    const value = fc.oneof(
      { weight: 4, arbitrary: fc.integer({ min: -20, max: 20 }) },
      { weight: 1, arbitrary: gap },
    );
    fc.assert(
      fc.property(
        // Sorted categories with repeats, some replaced by gaps.
        fc.array(fc.integer({ min: -30, max: 30 }), { maxLength: 16 }),
        fc.array(
          fc.constantFrom(false, false, false, NaN, Infinity, -Infinity),
          {
            minLength: 16,
            maxLength: 16,
          },
        ),
        fc.boolean(),
        fc.array(fc.array(value, { minLength: 16, maxLength: 16 }), {
          minLength: 1,
          maxLength: 3,
        }),
        fc.boolean(),
        fc.record({
          x: fc.integer({ min: -40, max: 40 }),
          y: fc.integer({ min: -40, max: 40 }),
        }),
        fc.record({
          x: fc.constantFrom(0, 0.5, 1, 3),
          y: fc.constantFrom(0, 0.5, 1, 3),
        }),
        (raw, gaps, reversed, keyPositions, horizontal, point, scale) => {
          const sorted = [...raw].sort((a, b) => (reversed ? b - a : a - b));
          const categories = sorted.map((c, i) => {
            const gap = gaps[i];
            return typeof gap === "number" ? gap : c;
          });
          const series = Object.fromEntries(
            keyPositions.map((positions, k) => [`k${k}`, positions]),
          );
          const orientation = horizontal ? "horizontal" : "vertical";
          const order = getPositionOrder(categories);
          expect(order).not.toBe("unordered");

          const searched = getNearestChartPoint(
            chart(categories, series, orientation, order),
            point,
            scale,
          );
          const scanned = getNearestChartPoint(
            chart(categories, series, orientation),
            point,
            scale,
          );
          expect(searched).toEqual(scanned);
        },
      ),
      { seed: 20261120, numRuns: 2000 },
    );
  });
});
