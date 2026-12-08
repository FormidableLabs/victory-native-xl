import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { computePieSlices } from "../../pie/utils/computePieSlices";
import { createPolarHitLayer, type PolarHitLayer } from "./getPolarPressHit";
import { getPolarTapHit } from "./getPolarTapHit";

// The exact shape is checked against the drawn path in
// test/headless/polar-tap-hit.test.ts; these are the named cases, and the
// cost.

const layerOf = (
  values: number[],
  {
    innerRadius = 0,
    radius = 100,
    startAngle = 0,
    sweep = 360,
    padAngle = 0,
    cornerRadius = 0,
    center = { x: 200, y: 200 },
  } = {},
  order = 0,
): PolarHitLayer =>
  createPolarHitLayer({
    order,
    slices: computePieSlices({
      data: values.map((value, i) => ({ value, label: `s${i}`, c: "red" })),
      valueKey: "value",
      labelKey: "label",
      colorKey: "c",
      startAngle,
      circleSweepDegrees: sweep,
      innerRadius,
      radius,
      center,
      padAngle,
      cornerRadius,
    }),
    center,
    innerRadius,
    outerRadius: radius,
    startAngle,
    sweep,
  });

const at = (degrees: number, distance: number) => ({
  x: 200 + distance * Math.cos((degrees * Math.PI) / 180),
  y: 200 + distance * Math.sin((degrees * Math.PI) / 180),
});

describe("getPolarTapHit", () => {
  it("is all worklets (the tap hit runs on the UI thread)", () => {
    const source = fs.readFileSync(
      path.join(__dirname, "getPolarTapHit.ts"),
      "utf8",
    );
    const functions = [
      ...source.matchAll(/^(?:export )?const (\w+) = \(/gm),
    ].map((match) => match[1]!);
    expect(functions).toEqual([
      "mod360",
      "isCutByCorner",
      "isPointInSlice",
      "getPolarDrawnHit",
      "getPolarTapHit",
    ]);
    for (const name of functions) {
      // Parameter types hold braces, so check from the arrow's body.
      const declaration = source.slice(source.indexOf(`const ${name} = (`));
      const body = declaration.slice(declaration.indexOf(") => {") + 5);
      expect(body, name).toMatch(/^\{\s*"worklet";/);
    }
  });

  it("hits the slice under the point and misses the hole and the outside", () => {
    const layer = layerOf([1, 1, 1, 1], { innerRadius: 50 });
    expect(getPolarTapHit(at(45, 75), [layer])).toBe(0);
    expect(getPolarTapHit(at(135, 75), [layer])).toBe(1);
    expect(getPolarTapHit(at(315, 75), [layer])).toBe(3);
    expect(getPolarTapHit(at(45, 25), [layer])).toBe(-1);
    expect(getPolarTapHit(at(45, 105), [layer])).toBe(-1);
  });

  it("misses the pad gaps and the rounded-off corners", () => {
    const layer = layerOf([1, 1, 1, 1], {
      innerRadius: 50,
      padAngle: 20,
      cornerRadius: 20,
    });
    // The gap at 90° is 20° wide (10° of pad on each side).
    expect(getPolarTapHit(at(90, 75), [layer])).toBe(-1);
    expect(getPolarTapHit(at(84, 75), [layer])).toBe(-1);
    expect(getPolarTapHit(at(78, 75), [layer])).toBe(0);
    // The outer corner at 80° is rounded off; the middle of the edge is not.
    expect(getPolarTapHit(at(79.5, 99), [layer])).toBe(-1);
    expect(getPolarTapHit(at(45, 99), [layer])).toBe(0);
  });

  it("follows the sweep direction", () => {
    const layer = layerOf([1, 3], { sweep: -360 });
    // Counterclockwise: slice 0 covers [-90, 0), slice 1 the rest.
    expect(getPolarTapHit(at(-45, 50), [layer])).toBe(0);
    expect(getPolarTapHit(at(45, 50), [layer])).toBe(1);
  });

  it("never hits a zero or negative value", () => {
    const layer = layerOf([0, 2, -1, 2]);
    for (let degrees = 0; degrees < 360; degrees += 10) {
      expect([1, 3, -1]).toContain(getPolarTapHit(at(degrees, 50), [layer]));
    }
  });

  it("takes the topmost layer that contains the point", () => {
    const inner = layerOf([1, 1], { radius: 60 }, 0);
    const outer = layerOf([1, 1, 1, 1], { innerRadius: 60, radius: 100 }, 1);
    // A ring on top of a pie: each point is in at most one of them.
    expect(getPolarTapHit(at(45, 30), [inner, outer])).toBe(0);
    expect(getPolarTapHit(at(135, 80), [inner, outer])).toBe(1);
    // Two full pies at the same place: the later one wins.
    const under = layerOf([1, 1], {}, 0);
    const over = layerOf([1, 1, 1, 1], {}, 1);
    expect(getPolarTapHit(at(100, 50), [under, over])).toBe(1);
    expect(getPolarTapHit(at(100, 50), [under])).toBe(0);
  });

  it("costs well under 1 ms per tap at 50 slices", () => {
    const layer = layerOf(
      Array.from({ length: 50 }, (_, i) => 1 + (i % 7)),
      { innerRadius: 40, padAngle: 2, cornerRadius: 6 },
    );
    const points = Array.from({ length: 1000 }, (_, i) =>
      at((i * 137.5) % 360, 30 + (i % 80)),
    );
    // Warm up, then time 1,000 taps; the best of five runs is the cost.
    points.forEach((point) => getPolarTapHit(point, [layer]));
    let best = Infinity;
    for (let run = 0; run < 5; run++) {
      const start = performance.now();
      points.forEach((point) => getPolarTapHit(point, [layer]));
      best = Math.min(best, performance.now() - start);
    }
    // A tap must cost less than 1 ms.
    console.info(`getPolarTapHit: ${(best / 1000).toFixed(4)} ms per tap`);
    expect(best / 1000).toBeLessThan(1);
  });
});
