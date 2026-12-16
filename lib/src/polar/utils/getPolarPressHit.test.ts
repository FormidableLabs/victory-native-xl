import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { makeTransform } from "../../../test/press/pressCore";
import { getChartTouchCoordinates } from "../../shared/press/getChartTouchCoordinates";
import { computePieSlices } from "../../pie/utils/computePieSlices";
import {
  createPolarHitLayer,
  getPolarPressHit,
  type PolarHitLayer,
} from "./getPolarPressHit";

/** Fixed so a failure reproduces. */
const POLAR_HIT_SEED = 20261026;

type LayerSpec = {
  center?: [number, number];
  innerRadius?: number;
  outerRadius?: number;
  startAngle?: number;
  sweep?: number;
  values: number[];
};

const layerOf = (
  {
    center = [200, 200],
    innerRadius = 0,
    outerRadius = 200,
    startAngle = 0,
    sweep = 360,
    values,
  }: LayerSpec,
  order = 0,
): PolarHitLayer =>
  createPolarHitLayer({
    order,
    slices: computePieSlices({
      data: values.map((value) => ({
        value,
        label: String(value),
        color: "red",
      })),
      valueKey: "value",
      labelKey: "label",
      colorKey: "color",
      startAngle,
      circleSweepDegrees: sweep,
      innerRadius,
      radius: outerRadius,
      center: { x: center[0], y: center[1] },
    }),
    center: { x: center[0], y: center[1] },
    innerRadius,
    outerRadius,
    startAngle,
    sweep,
  });

const pointAt = (layer: PolarHitLayer, angle: number, radius: number) => ({
  x: layer.cx + radius * Math.cos((angle * Math.PI) / 180),
  y: layer.cy + radius * Math.sin((angle * Math.PI) / 180),
});

const FOUR = layerOf({ values: [10, 20, 30, 40] });
const GAUGE = layerOf({
  innerRadius: 100,
  startAngle: 180,
  sweep: 180,
  values: [1, 1],
});

describe("getPolarPressHit", () => {
  describe("1. no layer", () => {
    it("matches nothing and reports angle and radius 0", () => {
      expect(getPolarPressHit({ x: 200, y: 300 }, [])).toEqual({
        layerIndex: -1,
        matchedIndex: -1,
        angle: 0,
        radius: 0,
        centroid: { x: 0, y: 0 },
      });
    });
  });

  describe("2. layer choice", () => {
    const inner = layerOf({ outerRadius: 100, values: [1, 1] }, 0);
    const outer = layerOf({ innerRadius: 120, values: [1, 3] }, 1);

    it("picks the ring that contains the pointer", () => {
      expect(
        getPolarPressHit({ x: 200, y: 350 }, [inner, outer]),
      ).toMatchObject({ layerIndex: 1, matchedIndex: 1, radius: 150 });
      expect(
        getPolarPressHit({ x: 200, y: 250 }, [inner, outer]),
      ).toMatchObject({ layerIndex: 0, matchedIndex: 0, radius: 50 });
    });

    it("picks the nearer ring from a gap or the outside", () => {
      expect(
        getPolarPressHit({ x: 200, y: 315 }, [inner, outer]),
      ).toMatchObject({ layerIndex: 1 });
      expect(
        getPolarPressHit({ x: 200, y: 450 }, [inner, outer]),
      ).toMatchObject({ layerIndex: 1 });
    });

    it("breaks a tie by the lower order, not the array position", () => {
      const point = { x: 200, y: 310 };
      expect(getPolarPressHit(point, [inner, outer]).layerIndex).toBe(0);
      const late = { ...inner, order: 2 };
      expect(getPolarPressHit(point, [late, outer]).layerIndex).toBe(1);
    });
  });

  describe("3. angle and radius", () => {
    it("measures degrees clockwise from 3 o'clock in [0, 360)", () => {
      expect(getPolarPressHit({ x: 200, y: 100 }, [FOUR])).toMatchObject({
        angle: 270,
        radius: 100,
      });
      expect(getPolarPressHit({ x: 100, y: 200 }, [FOUR]).angle).toBe(180);
      const below = getPolarPressHit({ x: 300, y: 200 - 1e-9 }, [FOUR]).angle;
      expect(below).toBeLessThan(360);
      expect(below).toBeGreaterThan(359.99);
    });

    it("uses angle 0 and radius 0 at the exact centre", () => {
      expect(getPolarPressHit({ x: 200, y: 200 }, [FOUR])).toMatchObject({
        matchedIndex: 0,
        angle: 0,
        radius: 0,
      });
    });

    it("uses angle 0 at the exact centre with signed zeros", () => {
      // atan2(-0, -0) is -π: without a guard the centre reads as 180°.
      const origin = layerOf({ center: [0, 0], values: [1, 1, 1, 1] });
      expect(getPolarPressHit({ x: -0, y: -0 }, [origin])).toMatchObject({
        matchedIndex: 0,
        angle: 0,
        radius: 0,
      });
      expect(getPolarPressHit({ x: 0, y: -0 }, [origin]).angle).toBe(0);
      expect(getPolarPressHit({ x: -0, y: 0 }, [origin]).angle).toBe(0);
    });
  });

  describe("4. sweep-relative angle", () => {
    it("clamps outside a partial sweep to the nearer end", () => {
      expect(getPolarPressHit({ x: 210, y: 300 }, [GAUGE])).toMatchObject({
        matchedIndex: 1,
      });
      expect(getPolarPressHit({ x: 190, y: 300 }, [GAUGE])).toMatchObject({
        matchedIndex: 0,
      });
    });

    it("sends a pointer equidistant from both ends to the end", () => {
      expect(getPolarPressHit({ x: 200, y: 300 }, [GAUGE])).toMatchObject({
        matchedIndex: 1,
        angle: 90,
      });
    });

    it("runs counterclockwise for a negative sweep", () => {
      const ccw = layerOf({ sweep: -360, values: [1, 3] });
      expect(getPolarPressHit({ x: 210, y: 100 }, [ccw]).matchedIndex).toBe(0);
      expect(getPolarPressHit({ x: 100, y: 200 }, [ccw]).matchedIndex).toBe(1);
    });

    it("accepts an unnormalised startAngle", () => {
      const shifted = layerOf({ startAngle: -450, values: [10, 20, 30, 40] });
      // -450 is 270 (12 o'clock): slice 0 spans [270, 306).
      expect(
        getPolarPressHit(pointAt(shifted, 280, 50), [shifted]),
      ).toMatchObject({ matchedIndex: 0 });
      expect(
        getPolarPressHit(pointAt(shifted, 0, 50), [shifted]),
      ).toMatchObject({ matchedIndex: 1 });
    });
  });

  describe("5. slice", () => {
    it("gives a boundary to the later slot", () => {
      const even = layerOf({ values: [1, 1, 1, 1] });
      expect(getPolarPressHit({ x: 200, y: 300 }, [even]).matchedIndex).toBe(1);
    });

    it("skips a zero slice and never rejects by radius", () => {
      const donut = layerOf({ innerRadius: 100, values: [10, 0, 10] });
      expect(getPolarPressHit({ x: 150, y: 200 }, [donut])).toMatchObject({
        matchedIndex: 2,
        radius: 50,
      });
      expect(getPolarPressHit({ x: -800, y: 199 }, [donut])).toMatchObject({
        matchedIndex: 2,
      });
    });

    it("gives the slot end to the last hittable slice", () => {
      const tail = layerOf({ startAngle: 180, sweep: 180, values: [1, 1, 0] });
      expect(getPolarPressHit({ x: 300, y: 200 }, [tail]).matchedIndex).toBe(1);
    });

    it("matches the last slice in a float gap just short of the sweep", () => {
      const layer: PolarHitLayer = {
        ...FOUR,
        slices: FOUR.slices.map((slice, i) =>
          i === 3 ? { ...slice, end: 360 - 1e-9 } : slice,
        ),
      };
      expect(
        getPolarPressHit(pointAt(layer, -1e-10, 50), [layer]),
      ).toMatchObject({ matchedIndex: 3 });
    });

    it("takes the lowest index where negative values overlap slots", () => {
      // Sweeps 720, -720, 360: slots 0 and 2 both cover the circle.
      const overlap = layerOf({ values: [2, -2, 1] });
      expect(getPolarPressHit({ x: 300, y: 210 }, [overlap]).matchedIndex).toBe(
        0,
      );
    });

    it("never matches a negative value, even with a forward sweep", () => {
      // The values sum below zero, so the negative values get forward sweeps.
      expect(
        getPolarPressHit({ x: 300, y: 210 }, [layerOf({ values: [-1, -3] })])
          .matchedIndex,
      ).toBe(-1);
      expect(
        getPolarPressHit({ x: 300, y: 210 }, [layerOf({ values: [-3, 1] })])
          .matchedIndex,
      ).toBe(-1);
    });

    it("reports the matched value and the centroid at mid-angle, mid-radius", () => {
      const hit = getPolarPressHit({ x: 250, y: 113.397 }, [FOUR]);
      expect(hit.matchedIndex).toBe(3);
      expect(hit.angle).toBeCloseTo(299.999868, 5);
      expect(hit.centroid.x).toBeCloseTo(230.901699, 5);
      expect(hit.centroid.y).toBeCloseTo(104.894348, 5);
      expect(FOUR.slices[hit.matchedIndex]!.value).toBe(40);
    });
  });

  describe("6. no hittable slice", () => {
    it.each([
      ["all zero", [0, 0]],
      ["empty", []],
      ["non-finite", [1, Number.NaN]],
    ])(
      "matches nothing for %s data and still reports the pointer",
      (_, values) => {
        expect(
          getPolarPressHit({ x: 200, y: 300 }, [layerOf({ values })]),
        ).toEqual({
          layerIndex: 0,
          matchedIndex: -1,
          angle: 90,
          radius: 100,
          centroid: { x: 0, y: 0 },
        });
      },
    );
  });
});

// ---------------------------------------------------------------------------
// Properties PH1–PH8
// ---------------------------------------------------------------------------

const config = { seed: POLAR_HIT_SEED, numRuns: 300 };

const positiveValues = fc.array(fc.integer({ min: 1, max: 50 }), {
  minLength: 1,
  maxLength: 6,
});
const sweepArb = fc
  .integer({ min: -360, max: 360 })
  .filter((sweep) => Math.abs(sweep) >= 10);
const startAngleArb = fc.integer({ min: -720, max: 720 });
const radiiArb = fc
  .tuple(fc.integer({ min: 0, max: 150 }), fc.integer({ min: 1, max: 150 }))
  .map(([inner, band]) => ({ innerRadius: inner, outerRadius: inner + band }));
const pointerRadiusArb = fc.double({ min: 0.5, max: 600, noNaN: true });

/** The pointer's sweep-relative angle, as rule step 4 computes it. */
const relOf = (layer: PolarHitLayer, angle: number) => {
  const s = layer.sweep < 0 ? -1 : 1;
  return (((s * (angle - layer.startAngle)) % 360) + 360) % 360;
};

/** True when `rel` is within `eps` of a slot boundary, the sweep end or 0. */
const nearBoundary = (layer: PolarHitLayer, rel: number, eps = 1e-6) => {
  const s = layer.sweep < 0 ? -1 : 1;
  const edges = [0, 360, Math.min(Math.abs(layer.sweep), 360)];
  layer.slices.forEach(({ start, end }) => {
    edges.push(s * (start - layer.startAngle), s * (end - layer.startAngle));
  });
  return edges.some((edge) => Math.abs(rel - edge) < eps);
};

describe("getPolarPressHit properties", () => {
  it("PH1: a pointer inside a slot hits that slice at any radius", () => {
    fc.assert(
      fc.property(
        positiveValues,
        startAngleArb,
        sweepArb,
        radiiArb,
        pointerRadiusArb,
        fc.nat(),
        fc.double({ min: 0.01, max: 0.99, noNaN: true }),
        (values, startAngle, sweep, radii, r, pick, f) => {
          const layer = layerOf({ values, startAngle, sweep, ...radii });
          const i = pick % values.length;
          const { start, end } = layer.slices[i]!;
          const hit = getPolarPressHit(
            pointAt(layer, start + f * (end - start), r),
            [layer],
          );
          expect(hit.matchedIndex).toBe(i);
        },
      ),
      config,
    );
  });

  it("PH2: rotating the start and the pointer together keeps the match", () => {
    fc.assert(
      fc.property(
        positiveValues,
        startAngleArb,
        sweepArb,
        fc.integer({ min: -720, max: 720 }),
        fc.double({ min: 0, max: 360, noNaN: true, maxExcluded: true }),
        pointerRadiusArb,
        (values, startAngle, sweep, delta, angle, r) => {
          const before = layerOf({ values, startAngle, sweep });
          const after = layerOf({
            values,
            startAngle: startAngle + delta,
            sweep,
          });
          fc.pre(!nearBoundary(before, relOf(before, angle)));
          fc.pre(!nearBoundary(after, relOf(after, angle + delta)));
          const span = Math.min(Math.abs(sweep), 360);
          const rel = relOf(before, angle);
          fc.pre(span === 360 || Math.abs(rel - span - (360 - rel)) > 1e-6);
          expect(
            getPolarPressHit(pointAt(after, angle + delta, r), [after])
              .matchedIndex,
          ).toBe(
            getPolarPressHit(pointAt(before, angle, r), [before]).matchedIndex,
          );
        },
      ),
      config,
    );
  });

  // The exact tie (to the end) is a unit case above: a pointer built from
  // an angle does not land on the tie exactly.
  it("PH3: outside a partial sweep, the nearer end wins", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 50 }), {
          minLength: 1,
          maxLength: 6,
        }),
        startAngleArb,
        fc
          .integer({ min: -350, max: 350 })
          .filter((sweep) => Math.abs(sweep) >= 10),
        fc.double({ min: 0.001, max: 0.999, noNaN: true }),
        pointerRadiusArb,
        (values, startAngle, sweep, f, r) => {
          fc.pre(values.some((value) => value > 0));
          const layer = layerOf({ values, startAngle, sweep });
          const span = Math.abs(sweep);
          const outside = span + f * (360 - span);
          const angle = startAngle + Math.sign(sweep) * outside;
          const hittable = values.flatMap((value, i) => (value > 0 ? [i] : []));
          const toEnd = outside - span < 360 - outside;
          fc.pre(Math.abs(outside - span - (360 - outside)) > 1e-6);
          expect(
            getPolarPressHit(pointAt(layer, angle, r), [layer]).matchedIndex,
          ).toBe(toEnd ? hittable[hittable.length - 1] : hittable[0]);
        },
      ),
      config,
    );
  });

  it("PH4: zero, negative and non-finite values are never matched", () => {
    const valueArb = fc.oneof(
      fc.integer({ min: -20, max: 20 }),
      fc.constantFrom(Number.NaN, Infinity, -Infinity),
    );
    fc.assert(
      fc.property(
        fc.array(valueArb, { maxLength: 6 }),
        startAngleArb,
        sweepArb,
        fc.double({ min: 0, max: 360, noNaN: true }),
        pointerRadiusArb,
        (values, startAngle, sweep, angle, r) => {
          const layer = layerOf({ values, startAngle, sweep });
          const { matchedIndex } = getPolarPressHit(pointAt(layer, angle, r), [
            layer,
          ]);
          if (values.every((value) => !(value > 0))) {
            expect(matchedIndex).toBe(-1);
          }
          if (matchedIndex !== -1) {
            const value = values[matchedIndex]!;
            expect(value > 0 && Number.isFinite(value)).toBe(true);
          }
        },
      ),
      config,
    );
  });

  it("PH5: a screen point under a transform hits as its inverse does at identity", () => {
    fc.assert(
      fc.property(
        positiveValues,
        startAngleArb,
        sweepArb,
        fc.double({ min: 0.25, max: 4, noNaN: true }),
        fc.double({ min: 0.25, max: 4, noNaN: true }),
        fc.integer({ min: -400, max: 400 }),
        fc.integer({ min: -400, max: 400 }),
        fc.integer({ min: -200, max: 800 }),
        fc.integer({ min: -200, max: 800 }),
        (values, startAngle, sweep, kx, ky, tx, ty, px, py) => {
          const layer = layerOf({ values, startAngle, sweep });
          const inverse = { x: (px - tx) / kx, y: (py - ty) / ky };
          const viaTransform = getChartTouchCoordinates({
            touch: { x: px, y: py },
            transform: makeTransform(kx, ky, tx, ty),
          });
          const expected = getPolarPressHit(inverse, [layer]);
          const actual = getPolarPressHit(viaTransform, [layer]);
          expect(actual.matchedIndex).toBe(expected.matchedIndex);
          expect(actual.radius).toBeCloseTo(expected.radius, 6);
        },
      ),
      config,
    );
  });

  it("PH6: mirroring the pointer about the start ray and negating the sweep keeps the match", () => {
    fc.assert(
      fc.property(
        positiveValues,
        startAngleArb,
        sweepArb,
        fc.double({ min: 0, max: 360, noNaN: true, maxExcluded: true }),
        pointerRadiusArb,
        (values, startAngle, sweep, angle, r) => {
          const layer = layerOf({ values, startAngle, sweep });
          const mirror = layerOf({ values, startAngle, sweep: -sweep });
          const mirrored = 2 * startAngle - angle;
          const rel = relOf(layer, angle);
          fc.pre(!nearBoundary(layer, rel));
          fc.pre(!nearBoundary(mirror, relOf(mirror, mirrored)));
          const span = Math.min(Math.abs(sweep), 360);
          fc.pre(span === 360 || Math.abs(rel - span - (360 - rel)) > 1e-6);
          expect(
            getPolarPressHit(pointAt(mirror, mirrored, r), [mirror])
              .matchedIndex,
          ).toBe(
            getPolarPressHit(pointAt(layer, angle, r), [layer]).matchedIndex,
          );
        },
      ),
      config,
    );
  });

  it("PH7: a pointer inside exactly one ring hits that ring's layer", () => {
    const ringArb = fc.record({
      center: fc.tuple(
        fc.integer({ min: 0, max: 400 }),
        fc.integer({ min: 0, max: 400 }),
      ),
      radii: radiiArb,
    });
    fc.assert(
      fc.property(
        fc.array(ringArb, { minLength: 1, maxLength: 4 }),
        fc.shuffledSubarray([0, 1, 2, 3], { minLength: 4, maxLength: 4 }),
        fc.integer({ min: -100, max: 500 }),
        fc.integer({ min: -100, max: 500 }),
        (rings, orders, x, y) => {
          const layers = rings.map(({ center, radii }, i) =>
            layerOf({ center, ...radii, values: [1, 2] }, orders[i]!),
          );
          const inside = layers.flatMap((layer, i) => {
            const r = Math.hypot(x - layer.cx, y - layer.cy);
            return layer.innerRadius <= r && r <= layer.outerRadius ? [i] : [];
          });
          fc.pre(inside.length === 1);
          expect(getPolarPressHit({ x, y }, layers).layerIndex).toBe(inside[0]);
        },
      ),
      config,
    );
  });

  it("PH8: the centroid lies on the slot's middle ray at mid-radius", () => {
    fc.assert(
      fc.property(
        positiveValues,
        startAngleArb,
        sweepArb,
        radiiArb,
        fc.double({ min: 0, max: 360, noNaN: true }),
        pointerRadiusArb,
        (values, startAngle, sweep, radii, angle, r) => {
          const layer = layerOf({ values, startAngle, sweep, ...radii });
          const hit = getPolarPressHit(pointAt(layer, angle, r), [layer]);
          expect(hit.matchedIndex).not.toBe(-1);
          const { start, end } = layer.slices[hit.matchedIndex]!;
          const middle = (((start + end) / 2) * Math.PI) / 180;
          const mid = (radii.innerRadius + radii.outerRadius) / 2;
          expect(hit.centroid.x).toBeCloseTo(
            layer.cx + mid * Math.cos(middle),
            9,
          );
          expect(hit.centroid.y).toBeCloseTo(
            layer.cy + mid * Math.sin(middle),
            9,
          );
          expect(
            Math.hypot(hit.centroid.x - layer.cx, hit.centroid.y - layer.cy),
          ).toBeCloseTo(mid, 9);
        },
      ),
      config,
    );
  });
});
