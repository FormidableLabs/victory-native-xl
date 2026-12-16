import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildSlicePath } from "../../src/pie/utils/buildSlicePath";
import { computePieSlices } from "../../src/pie/utils/computePieSlices";
import {
  createPolarHitLayer,
  type PolarHitLayer,
} from "../../src/polar/utils/getPolarPressHit";
import {
  getPolarTapHit,
  isPointInSlice,
} from "../../src/polar/utils/getPolarTapHit";

// The polar tap hit is analytic so it can run in a worklet without building
// paths. Its oracle is the drawn path: the slice that contains a point is the
// one whose buildSlicePath(geometry) contains it, in the topmost layer that has
// one.
//
// Full circles start on an axis and other sweeps stop at 359° in the
// property below; the off-axis full circles and the arcs within a hair of
// 360° that 43.x drew wrong have their own tests at the end.

type LayerSpec = {
  cx: number;
  cy: number;
  radius: number;
  innerRatio: number;
  startAngle: number;
  sweep: number;
  values: number[];
  padAngle: number;
  cornerRadius: number;
};

const buildLayer = (spec: LayerSpec, order: number): PolarHitLayer => {
  const innerRadius = spec.radius * spec.innerRatio;
  const slices = computePieSlices({
    data: spec.values.map((value, i) => ({ value, label: `s${i}`, c: "red" })),
    valueKey: "value",
    labelKey: "label",
    colorKey: "c",
    startAngle: spec.startAngle,
    circleSweepDegrees: spec.sweep,
    innerRadius,
    radius: spec.radius,
    center: { x: spec.cx, y: spec.cy },
    padAngle: spec.padAngle,
    cornerRadius: spec.cornerRadius,
  });
  return createPolarHitLayer({
    order,
    slices,
    center: { x: spec.cx, y: spec.cy },
    innerRadius,
    outerRadius: spec.radius,
    startAngle: spec.startAngle,
    sweep: spec.sweep,
  });
};

const isHittable = (layer: PolarHitLayer, i: number) => {
  const slice = layer.slices[i]!;
  const width = (layer.sweep < 0 ? -1 : 1) * (slice.end - slice.start);
  return width > 0 && slice.value > 0 && Number.isFinite(slice.value);
};

/** The data index of the slice whose drawn path contains the point. */
const drawnHit = (
  point: { x: number; y: number },
  layers: PolarHitLayer[],
  paths: ReturnType<typeof buildSlicePath>[][],
) => {
  for (let l = layers.length - 1; l >= 0; l--) {
    const layer = layers[l]!;
    for (let i = 0; i < layer.slices.length; i++) {
      if (isHittable(layer, i) && paths[l]![i]!.contains(point.x, point.y)) {
        return i;
      }
    }
  }
  return -1;
};

/**
 * Whether every slice's analytic answer is the same all around the point
 * (16 samples at 0.5 px and 8 at 0.25 px): the point is not on or next to
 * a slice boundary, where the path's curve flattening and Skia's
 * containment rule decide differently from the exact shape. Samples miss
 * shapes thinner than their spacing, so the point is also 2 px from every
 * centre (where wedges meet) and, inside a slice, the slice is 2 px wide
 * there.
 */
const isClearOfEdges = (
  point: { x: number; y: number },
  layers: PolarHitLayer[],
) => {
  const answers = (p: { x: number; y: number }) =>
    layers
      .flatMap((layer) =>
        layer.slices.map((slice) => isPointInSlice(p, slice.geometry)),
      )
      .join();
  for (const layer of layers) {
    const d = Math.hypot(point.x - layer.cx, point.y - layer.cy);
    if (d < 2) return false;
    for (const slice of layer.slices) {
      if (!isPointInSlice(point, slice.geometry)) continue;
      const g = slice.geometry;
      const drawn = g.sliceIsEntireCircle
        ? 360
        : Math.abs(g.endAngle - g.startAngle) -
          Math.min(g.padAngle, Math.abs(g.endAngle - g.startAngle));
      if ((drawn * Math.PI * d) / 180 < 2) return false;
    }
  }
  const here = answers(point);
  for (const [count, distance] of [
    [16, 0.5],
    [8, 0.25],
  ] as const) {
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2;
      const near = {
        x: point.x + distance * Math.cos(a),
        y: point.y + distance * Math.sin(a),
      };
      if (answers(near) !== here) return false;
    }
  }
  return true;
};

const AXIS_START_ANGLES = [-90, 0, 90, 180];

const layerArbitrary = fc.record({
  cx: fc.double({ min: 140, max: 260, noNaN: true }),
  cy: fc.double({ min: 140, max: 260, noNaN: true }),
  radius: fc.double({ min: 20, max: 140, noNaN: true }),
  innerRatio: fc.oneof(
    fc.constant(0),
    fc.double({ min: 0, max: 0.95, noNaN: true }),
  ),
  startAngle: fc.double({ min: -360, max: 360, noNaN: true }),
  sweep: fc.oneof(
    fc.constantFrom(360, -360),
    fc
      .double({ min: 10, max: 359, noNaN: true })
      .chain((size) => fc.constantFrom(size, -size)),
  ),
  values: fc.array(
    fc.oneof(fc.constant(0), fc.double({ min: 0.1, max: 100, noNaN: true })),
    { minLength: 1, maxLength: 6 },
  ),
  padAngle: fc.oneof(
    fc.constant(0),
    fc.double({ min: 0, max: 30, noNaN: true }),
  ),
  cornerRadius: fc.oneof(
    fc.constant(0),
    fc.double({ min: 0, max: 60, noNaN: true }),
  ),
});

// A full circle starts on an axis (see the note at the top).
const drawableLayerArbitrary = layerArbitrary.chain((spec) =>
  Math.abs(spec.sweep) === 360
    ? fc
        .constantFrom(...AXIS_START_ANGLES)
        .map((startAngle) => ({ ...spec, startAngle }))
    : fc.constant(spec),
);

// A point in a layer's bounding box, a little beyond the outer radius.
// Integer-based so fast-check's bias towards 0 and the bounds does not pile
// points on the centre.
const fraction = fc
  .integer({ min: -110_000, max: 110_000 })
  .map((n) => n / 100_000);
const pointArbitrary = fc.record({ layer: fc.nat(), u: fraction, v: fraction });

describe("getPolarTapHit", () => {
  it("equals path.contains on the drawn slices, topmost layer first", () => {
    let compared = 0;
    let hits = 0;
    fc.assert(
      fc.property(
        fc.array(drawableLayerArbitrary, { minLength: 1, maxLength: 2 }),
        fc.array(pointArbitrary, { minLength: 40, maxLength: 40 }),
        (specs, points) => {
          const layers = specs.map(buildLayer);
          const paths = layers.map((layer) =>
            layer.slices.map((slice) => buildSlicePath(slice.geometry)),
          );
          // Points spread over the box, plus each slice's mid-ring centroid
          // so pads, corners and narrow slices are hit often.
          const targets = [
            ...points.map(({ layer, u, v }) => {
              const spec = specs[layer % specs.length]!;
              return {
                x: spec.cx + u * spec.radius,
                y: spec.cy + v * spec.radius,
              };
            }),
            ...layers.flatMap((layer) =>
              layer.slices.map((slice) => {
                const g = slice.geometry;
                const mid = ((g.startAngle + g.endAngle) / 2) * (Math.PI / 180);
                const d = (g.radius + g.innerRadius) / 2;
                return {
                  x: g.cx + d * Math.cos(mid),
                  y: g.cy + d * Math.sin(mid),
                };
              }),
            ),
          ];
          for (const point of targets) {
            if (!isClearOfEdges(point, layers)) continue;
            const expected = drawnHit(point, layers, paths);
            compared += 1;
            if (expected !== -1) hits += 1;
            expect(
              getPolarTapHit(point, layers),
              `${JSON.stringify(point)} in ${JSON.stringify(specs)}`,
            ).toBe(expected);
          }
        },
      ),
      { seed: 0x5e1ec7, numRuns: 400 },
    );
    // Enough of both outcomes were compared for the property to mean
    // something.
    expect(compared).toBeGreaterThan(10_000);
    expect(hits).toBeGreaterThan(3_000);
    expect(compared - hits).toBeGreaterThan(3_000);
  });

  const ring = (sweep: number, startAngle: number, innerRatio = 0.5) =>
    buildLayer(
      {
        cx: 200,
        cy: 200,
        radius: 100,
        innerRatio,
        startAngle,
        sweep,
        values: [7],
        padAngle: 10,
        cornerRadius: 20,
      },
      0,
    );
  const ringPoints = () =>
    Array.from({ length: 24 }, (_, k) => (k * 15 * Math.PI) / 180).flatMap(
      (a) =>
        [10, 49, 51, 75, 99, 101].map((d) => ({
          d,
          x: 200 + d * Math.cos(a),
          y: 200 + d * Math.sin(a),
        })),
    );

  for (const sweep of [360, -360]) {
    it(`hits a lone value's full ring at sweep ${sweep} everywhere but the hole`, () => {
      const layer = ring(sweep, -90);
      expect(layer.slices[0]!.geometry.sliceIsEntireCircle).toBe(true);
      const path = buildSlicePath(layer.slices[0]!.geometry);
      for (const point of ringPoints()) {
        const expected = point.d > 50 && point.d < 100 ? 0 : -1;
        expect(getPolarTapHit(point, [layer]), JSON.stringify(point)).toBe(
          expected,
        );
        expect(path.contains(point.x, point.y)).toBe(expected === 0);
      }
    });

    // A full circle draws its ovals only, so it is whole at any start angle.
    // The 43.x path added an arcToOval of ±360° that cancelled the oval (pie)
    // or inverted the ring (donut) off the axes.
    const starts = sweep > 0 ? [137, -60, 200] : [30, 45, 137, -60, 200];
    for (const startAngle of starts) {
      for (const innerRatio of [0.5, 0]) {
        it(`draws a lone value's full ${innerRatio ? "ring" : "disc"} at sweep ${sweep} from ${startAngle}°`, () => {
          const layer = ring(sweep, startAngle, innerRatio);
          expect(layer.slices[0]!.geometry.sliceIsEntireCircle).toBe(true);
          const path = buildSlicePath(layer.slices[0]!.geometry);
          for (const point of ringPoints()) {
            const expected =
              point.d > 100 * innerRatio && point.d < 100 ? 0 : -1;
            expect(getPolarTapHit(point, [layer]), JSON.stringify(point)).toBe(
              expected,
            );
            expect(path.contains(point.x, point.y), JSON.stringify(point)).toBe(
              expected === 0,
            );
          }
        });
      }
    }
  }

  // A slice that is not a full circle but sweeps more than 359° drew
  // nothing at some start angles: its arcToOval collapsed (seen in a sweep
  // of start angles for ±359.99998° and 359.999999°; 359.99° never did). It
  // now draws as two half arcs.
  for (const [startAngle, sweep] of [
    [160, 359.99998],
    [-170, -359.99998],
    [-90, 359.999999],
  ] as const) {
    for (const innerRadius of [50, 0]) {
      it(`draws a ${innerRadius ? "ring" : "disc"} slice of ${sweep}° from ${startAngle}°`, () => {
        const path = buildSlicePath({
          cx: 200,
          cy: 200,
          radius: 100,
          innerRadius,
          startAngle,
          endAngle: startAngle + sweep,
          padAngle: 0,
          cornerRadius: 0,
          sliceIsEntireCircle: false,
        });
        // Clear of the hairline gap at the start angle.
        for (let k = 0; k < 24; k++) {
          const a = ((startAngle + k * 15 + 7) * Math.PI) / 180;
          for (const d of [25, 75, 101]) {
            expect(
              path.contains(200 + d * Math.cos(a), 200 + d * Math.sin(a)),
              `${k} ${d}`,
            ).toBe(d > innerRadius && d < 100);
          }
        }
      });
    }
  }
});
