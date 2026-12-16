import fs from "node:fs";
import path from "node:path";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Matrix4 } from "react-native-skia";
import {
  type ChartHitShape,
  type ChartShapeTapOptions,
  getChartShapeTapHit,
} from "./getChartShapeTapHit";
import { identity4, setScale, setTranslate } from "../../../utils/transform";

const rect = (
  anchor: number,
  x: number,
  y: number,
  w: number,
  h: number,
): ChartHitShape => ({ kind: "rect", anchor, x, y, w, h });

const circle = (
  anchor: number,
  cx: number,
  cy: number,
  r: number,
): ChartHitShape => ({ kind: "circle", anchor, cx, cy, r });

const options = (
  overrides: Partial<ChartShapeTapOptions> = {},
): ChartShapeTapOptions => ({
  mode: "mark",
  orientation: "vertical",
  transform: undefined,
  fixed: false,
  maxDistance: 0,
  categoryPositions: [100, 200, 300],
  ...overrides,
});

// Short bars from y 350 to 400 at each category, 40 px wide.
const bars = [
  rect(100, 80, 350, 40, 50),
  rect(200, 180, 350, 40, 50),
  rect(300, 280, 350, 40, 50),
];

describe("getChartShapeTapHit", () => {
  it("lane: hits the bar whose category extent holds the tap", () => {
    const lane = options({ mode: "lane" });
    expect(getChartShapeTapHit(bars, { x: 190, y: 20 }, lane)).toBe(1);
    expect(getChartShapeTapHit(bars, { x: 150, y: 380 }, lane)).toBe(-1);
    expect(
      getChartShapeTapHit(
        bars,
        { x: 150, y: 380 },
        { ...lane, maxDistance: 30 },
      ),
    ).toBe(0);
  });

  it("lane: runs along y on a horizontal chart", () => {
    const shapes = [rect(100, 0, 80, 50, 40), rect(200, 0, 180, 50, 40)];
    const lane = options({ mode: "lane", orientation: "horizontal" });
    expect(getChartShapeTapHit(shapes, { x: 300, y: 190 }, lane)).toBe(1);
    expect(getChartShapeTapHit(shapes, { x: 10, y: 150 }, lane)).toBe(-1);
  });

  it("mark: hits inside a bar, and within maxDistance of its outline", () => {
    expect(getChartShapeTapHit(bars, { x: 190, y: 380 }, options())).toBe(1);
    expect(getChartShapeTapHit(bars, { x: 190, y: 20 }, options())).toBe(-1);
    // 3 px left and 4 px above the corner (180, 350): 5 px away.
    const corner = { x: 177, y: 346 };
    expect(
      getChartShapeTapHit(bars, corner, options({ maxDistance: 4.9 })),
    ).toBe(-1);
    expect(getChartShapeTapHit(bars, corner, options({ maxDistance: 5 }))).toBe(
      1,
    );
  });

  it("mark: a circle keeps its radius in screen px with fixed geometry", () => {
    const shapes = [circle(100, 100, 100, 10)];
    const zoom = setScale(identity4, 2, 2);
    // The centre maps to (200, 200); the radius is 10 fixed, 20 scaled.
    const at = { x: 215, y: 200 };
    expect(
      getChartShapeTapHit(
        shapes,
        at,
        options({ transform: zoom, fixed: true }),
      ),
    ).toBe(-1);
    expect(getChartShapeTapHit(shapes, at, options({ transform: zoom }))).toBe(
      0,
    );
  });

  it("mark: a scaled circle is an ellipse under a non-uniform zoom", () => {
    const shapes = [circle(100, 100, 100, 10)];
    const zoom = setScale(identity4, 1, 3);
    // Radii 10 along x and 30 along y around (100, 300).
    const scaled = options({ transform: zoom });
    expect(getChartShapeTapHit(shapes, { x: 100, y: 325 }, scaled)).toBe(0);
    expect(getChartShapeTapHit(shapes, { x: 115, y: 300 }, scaled)).toBe(-1);
    expect(
      getChartShapeTapHit(
        shapes,
        { x: 115, y: 300 },
        { ...scaled, maxDistance: 5 },
      ),
    ).toBe(0);
  });

  it("ranks by distance, then centre distance, then datum", () => {
    // Overlapping bars: both hold the tap; the nearer centre wins.
    const overlap = [rect(100, 80, 300, 60, 100), rect(200, 100, 300, 60, 100)];
    expect(getChartShapeTapHit(overlap, { x: 135, y: 350 }, options())).toBe(1);
    // Equal distance and centre distance: the lower datum wins.
    const twins = [rect(200, 100, 300, 40, 40), rect(100, 100, 300, 40, 40)];
    expect(getChartShapeTapHit(twins, { x: 120, y: 320 }, options())).toBe(0);
  });

  it("maps each shape to the datum nearest its anchor", () => {
    // A sliced points array: the only shape belongs to datum 2.
    const shapes = [rect(301, 280, 350, 40, 50)];
    expect(getChartShapeTapHit(shapes, { x: 300, y: 380 }, options())).toBe(2);
    expect(
      getChartShapeTapHit(
        shapes,
        { x: 300, y: 380 },
        options({ categoryPositions: [] }),
      ),
    ).toBe(-1);
  });

  it("misses with no shape", () => {
    expect(getChartShapeTapHit([], { x: 100, y: 380 }, options())).toBe(-1);
  });

  it("is all worklets (the tap hit runs on the UI thread)", () => {
    const source = fs.readFileSync(
      path.join(__dirname, "getChartShapeTapHit.ts"),
      "utf8",
    );
    const functions = [
      ...source.matchAll(/^(?:export )?const (\w+) = \(/gm),
    ].map((match) => match[1]!);
    expect(functions).toEqual([
      "intervalDistance",
      "getShapeDistances",
      "getChartShapeTapHit",
    ]);
    for (const name of functions) {
      // Parameter types hold braces, so check from the arrow's body.
      const declaration = source.slice(source.indexOf(`const ${name} = (`));
      const body = declaration.slice(declaration.indexOf("=> {") + 3);
      expect(body, name).toMatch(/^\{\s*"worklet";/);
    }
  });

  const shapeArb = fc.oneof(
    fc
      .record({
        anchor: fc.integer({ min: 0, max: 400 }),
        x: fc.integer({ min: 0, max: 400 }),
        y: fc.integer({ min: 0, max: 400 }),
        w: fc.integer({ min: -40, max: 40 }),
        h: fc.integer({ min: -40, max: 40 }),
      })
      .map((s): ChartHitShape => ({ kind: "rect", ...s })),
    fc
      .record({
        anchor: fc.integer({ min: 0, max: 400 }),
        cx: fc.integer({ min: 0, max: 400 }),
        cy: fc.integer({ min: 0, max: 400 }),
        r: fc.integer({ min: 0, max: 20 }),
      })
      .map((s): ChartHitShape => ({ kind: "circle", ...s })),
  );
  const tapArb = fc.record({
    shapes: fc.array(shapeArb, { maxLength: 8 }),
    pointer: fc.record({
      x: fc.integer({ min: -20, max: 420 }),
      y: fc.integer({ min: -20, max: 420 }),
    }),
    options: fc.record({
      mode: fc.constantFrom("lane" as const, "mark" as const),
      orientation: fc.constantFrom("vertical" as const, "horizontal" as const),
      fixed: fc.boolean(),
      maxDistance: fc.constantFrom(0, 3, 12.5, Infinity),
      scale: fc.record({
        x: fc.constantFrom(0.5, 1, 2),
        y: fc.constantFrom(0.5, 1, 3),
      }),
    }),
  });
  const toOptions = (
    o: Omit<ChartShapeTapOptions, "transform" | "categoryPositions">,
    transform: Matrix4,
  ): ChartShapeTapOptions => ({
    mode: o.mode,
    orientation: o.orientation,
    fixed: o.fixed,
    maxDistance: o.maxDistance,
    transform,
    categoryPositions: [0, 100, 200, 300, 400],
  });

  it("does not depend on the shapes' order", () => {
    fc.assert(
      fc.property(
        tapArb,
        fc.integer(),
        ({ shapes, pointer, options }, seed) => {
          const transform = setScale(
            identity4,
            options.scale.x,
            options.scale.y,
          );
          const permuted = shapes
            .map((shape, i) => ({ shape, key: ((i + 1) * (seed | 1)) % 101 }))
            .sort((a, b) => a.key - b.key)
            .map(({ shape }) => shape);
          expect(
            getChartShapeTapHit(
              permuted,
              pointer,
              toOptions(options, transform),
            ),
          ).toBe(
            getChartShapeTapHit(shapes, pointer, toOptions(options, transform)),
          );
        },
      ),
      { seed: 20261117, numRuns: 500 },
    );
  });

  it("measures in screen px: a pan moves the pointer and the shapes together", () => {
    fc.assert(
      fc.property(
        tapArb,
        fc.integer({ min: -200, max: 200 }),
        fc.integer({ min: -200, max: 200 }),
        ({ shapes, pointer, options }, tx, ty) => {
          const zoom = setScale(identity4, options.scale.x, options.scale.y);
          const panned = setTranslate(zoom, tx, ty);
          expect(
            getChartShapeTapHit(
              shapes,
              { x: pointer.x + tx, y: pointer.y + ty },
              toOptions(options, panned),
            ),
          ).toBe(
            getChartShapeTapHit(shapes, pointer, toOptions(options, zoom)),
          );
        },
      ),
      { seed: 20261117, numRuns: 500 },
    );
  });
});
