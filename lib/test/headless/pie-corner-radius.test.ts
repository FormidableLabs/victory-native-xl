import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { SkPath } from "react-native-skia";
import {
  buildSlicePath,
  getSliceGeometry,
  type SliceGeometry,
} from "../../src/pie/utils/buildSlicePath";
import {
  type PieGridCapture,
  type PieGridOptions,
  pieRows,
  renderPieGridChart,
} from "./fixtures/pieGrid";
import { recordPiePaths } from "./utils/pieScene";

// Rounded slice corners, run as plain JS (CanvasKit).

/** Fixed so a failure reproduces. */
const CORNER_SEED = 20261028;

const RADIAN = Math.PI / 180;

const geometry = (overrides: Partial<SliceGeometry>): SliceGeometry => ({
  cx: 160,
  cy: 160,
  innerRadius: 0,
  radius: 150,
  startAngle: 0,
  endAngle: 90,
  padAngle: 0,
  cornerRadius: 0,
  sliceIsEntireCircle: false,
  ...overrides,
});

const pointAt = (g: SliceGeometry, distance: number, degrees: number) => ({
  x: g.cx + distance * Math.cos(degrees * RADIAN),
  y: g.cy + distance * Math.sin(degrees * RADIAN),
});

/** The drawn arc: the slot less half the pad at each end. */
const drawnArc = (g: SliceGeometry) => {
  const dir = g.endAngle < g.startAngle ? -1 : 1;
  const half = Math.min(g.padAngle, Math.abs(g.endAngle - g.startAngle)) / 2;
  return { dir, a0: g.startAngle + dir * half, a1: g.endAngle - dir * half };
};

/** Grid points of the slice's bounding square inside `path`. */
const inside = (path: SkPath, g: SliceGeometry, steps: number) => {
  const points: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    for (let j = 0; j <= steps; j++) {
      // Offset by a fraction so no grid line runs along an axis edge.
      const x = g.cx - g.radius + ((i + 0.37) * 2 * g.radius) / (steps + 1);
      const y = g.cy - g.radius + ((j + 0.61) * 2 * g.radius) / (steps + 1);
      if (path.contains(x, y)) points.push([x, y]);
    }
  }
  return points;
};

/**
 * The corner properties for one geometry (finite, inside the unrounded
 * path, centroid kept, outer corners cut); returns how many grid points
 * rounding cut.
 */
const checkCorners = (g: SliceGeometry, steps = 60) => {
  const rounded = buildSlicePath(g);
  const square = buildSlicePath({ ...g, cornerRadius: 0 });
  const svg = rounded.toSVGString();

  // Nothing is NaN.
  expect(svg).not.toMatch(/NaN|Infinity/);
  const bounds = rounded.getBounds();
  for (const value of [bounds.x, bounds.y, bounds.width, bounds.height]) {
    expect(Number.isFinite(value)).toBe(true);
  }

  // The rounded path lies inside the unrounded one (so its area is
  // no larger).
  const roundedInside = inside(rounded, g, steps);
  for (const [x, y] of roundedInside) {
    expect(square.contains(x, y), `(${x}, ${y})`).toBe(true);
  }
  const cut = inside(square, g, steps).length - roundedInside.length;
  expect(cut).toBeGreaterThanOrEqual(0);

  const { dir, a0, a1 } = drawnArc(g);
  const drawnSweep = dir * (a1 - a0);
  if (drawnSweep > 0 && g.innerRadius < g.radius) {
    // The centroid (slot middle, ring middle) is inside. With r = R
    // the slice has no area (the unrounded path is empty too).
    const centroid = pointAt(
      g,
      (g.innerRadius + g.radius) / 2,
      (g.startAngle + g.endAngle) / 2,
    );
    expect(rounded.contains(centroid.x, centroid.y)).toBe(true);
  }

  // With an outer corner, the sharp outer corners are cut off. The
  // probe sits 1e-3 px inside the corner, or cₒ / 10 for a smaller corner
  // (the cut is about cₒ deep); corners under 0.01 px are below CanvasKit's
  // float precision here and are not probed.
  const h = (drawnSweep / 2) * RADIAN;
  const c0 = Math.min(g.cornerRadius, (g.radius - g.innerRadius) / 2);
  const outer =
    h >= Math.PI / 2
      ? c0
      : Math.min(c0, (g.radius * Math.sin(h)) / (1 + Math.sin(h)));
  if (outer >= 0.01 && !g.sliceIsEntireCircle) {
    const probe = Math.min(1e-3, outer / 10);
    const nudge = probe / g.radius / RADIAN;
    for (const [angle, side] of [
      [a0, dir],
      [a1, -dir],
    ] as const) {
      const corner = pointAt(g, g.radius - probe, angle + side * nudge);
      expect(square.contains(corner.x, corner.y)).toBe(true);
      expect(rounded.contains(corner.x, corner.y)).toBe(false);
    }
  }
  return cut;
};

describe("buildSlicePath cornerRadius", () => {
  it("cornerRadius 0 builds the unrounded path", () => {
    for (const g of [
      geometry({}),
      geometry({ innerRadius: 60, startAngle: 30, endAngle: -100 }),
      geometry({ innerRadius: 60, padAngle: 8, endAngle: 72 }),
      geometry({ sliceIsEntireCircle: true, startAngle: 0, endAngle: 360 }),
    ]) {
      const { cornerRadius: _, ...withoutCorner } = g;
      expect(buildSlicePath(g).toSVGString()).toBe(
        // @ts-expect-error cornerRadius left out: the unrounded path.
        buildSlicePath(withoutCorner).toSVGString(),
      );
    }
  });

  it("a full ring or disc has no corners", () => {
    for (const innerRadius of [0, 90]) {
      const ring = geometry({
        innerRadius,
        endAngle: 360,
        sliceIsEntireCircle: true,
      });
      expect(buildSlicePath({ ...ring, cornerRadius: 30 }).toSVGString()).toBe(
        buildSlicePath(ring).toSVGString(),
      );
    }
  });

  const CASES: [string, Partial<SliceGeometry>][] = [
    ["a pie quarter", { cornerRadius: 20 }],
    ["a pie half and more", { endAngle: 230, cornerRadius: 40 }],
    [
      "a thin donut (clamped to (R - r) / 2)",
      { innerRadius: 135, endAngle: 120, cornerRadius: 20 },
    ],
    ["a narrow pie slice", { endAngle: 2, cornerRadius: 30 }],
    [
      "a narrow donut slice",
      { innerRadius: 60, startAngle: 40, endAngle: 43, cornerRadius: 30 },
    ],
    [
      "a counterclockwise donut slice",
      { innerRadius: 70, startAngle: 90, endAngle: -30, cornerRadius: 18 },
    ],
    [
      "a wide donut slice",
      { innerRadius: 60, startAngle: -20, endAngle: 200, cornerRadius: 25 },
    ],
    [
      "pad and corners",
      { innerRadius: 70, endAngle: 72, padAngle: 6, cornerRadius: 16 },
    ],
    [
      "pad and corners, counterclockwise pie",
      { startAngle: 0, endAngle: -45, padAngle: 10, cornerRadius: 30 },
    ],
  ];

  for (const [name, overrides] of CASES) {
    it(`keeps the corner properties: ${name}`, () => {
      checkCorners(geometry(overrides));
    });
  }

  it("rounding removes area from a slice wide enough to sample", () => {
    expect(checkCorners(geometry({ cornerRadius: 20 }))).toBeGreaterThan(0);
    expect(
      checkCorners(
        geometry({ innerRadius: 70, endAngle: 72, cornerRadius: 16 }),
      ),
    ).toBeGreaterThan(0);
  });

  it("zero sweep, r close to R, and huge radii are finite", () => {
    for (const g of [
      geometry({ endAngle: 0, cornerRadius: 10 }),
      geometry({
        innerRadius: 60,
        startAngle: 50,
        endAngle: 50,
        cornerRadius: 10,
      }),
      geometry({ innerRadius: 149.999, endAngle: 60, cornerRadius: 10 }),
      geometry({ innerRadius: 150, endAngle: 60, cornerRadius: 10 }),
      geometry({ innerRadius: 40, endAngle: 300, cornerRadius: 1e9 }),
      geometry({ endAngle: 359.99, cornerRadius: 1e9 }),
      geometry({ endAngle: 30, padAngle: 30, cornerRadius: 10 }),
    ]) {
      checkCorners(g, 20);
    }
  });

  it("keeps the corner properties for any slice, pad and radius", () => {
    fc.assert(
      fc.property(
        fc.double({ min: 10, max: 300, noNaN: true }),
        fc.double({ min: 0, max: 0.95, noNaN: true }),
        fc.double({ min: -360, max: 360, noNaN: true }),
        fc.oneof(
          fc.double({ min: 0.5, max: 359.5, noNaN: true }),
          fc.double({ min: -359.5, max: -0.5, noNaN: true }),
        ),
        fc.oneof(fc.constant(0), fc.double({ min: 0, max: 20, noNaN: true })),
        fc.oneof(
          fc.double({ min: 1, max: 400, noNaN: true }),
          fc.integer({ min: 1, max: 40 }),
        ),
        (radius, ratio, startAngle, sweep, padAngle, cornerRadius) => {
          checkCorners(
            geometry({
              cx: 320,
              cy: 320,
              radius,
              innerRadius: ratio < 0.05 ? 0 : radius * ratio,
              startAngle,
              endAngle: startAngle + sweep,
              padAngle: Math.min(padAngle, Math.abs(sweep) - 0.25),
              cornerRadius,
            }),
            24,
          );
        },
      ),
      { seed: CORNER_SEED, numRuns: 300 },
    );
  });
});

describe("Pie.Chart cornerRadius", () => {
  const render = async (values: number[], options: PieGridOptions) => {
    const capture: PieGridCapture = { slices: [], labels: [] };
    const paths = await recordPiePaths(
      renderPieGridChart(pieRows(values), options, capture),
    );
    return {
      slices: capture.slices.slice(-values.length),
      labels: capture.labels.slice(-values.length),
      fills: paths
        .filter((drawn) => drawn.style === "fill")
        .map((drawn) => drawn.svg),
      insets: paths
        .filter((drawn) => drawn.style === "stroke")
        .map((drawn) => drawn.svg),
    };
  };

  const ROUNDED: [string, PieGridOptions][] = [
    ["pie", { chartProps: { cornerRadius: 12 } }],
    [
      "donut with pad",
      { innerRadius: "55%", chartProps: { cornerRadius: 10, padAngle: 4 } },
    ],
    [
      "counterclockwise gauge with pad",
      {
        innerRadius: 50,
        circleSweepDegrees: -270,
        startAngle: 0,
        chartProps: { cornerRadius: 30, padAngle: 3 },
      },
    ],
  ];
  for (const [name, options] of ROUNDED) {
    it(`${name}: slices draw rounded paths; labels and insets do not move`, async () => {
      const values = [10, 1, 20, 30];
      const rounded = await render(values, options);
      const square = await render(values, {
        ...options,
        chartProps: { ...options.chartProps, cornerRadius: 0 },
      });
      const requested = options.chartProps!.cornerRadius;

      expect(rounded.slices.map((slice) => slice.cornerRadius)).toEqual(
        values.map(() => requested),
      );
      rounded.slices.forEach((slice, i) => {
        expect(rounded.fills[i]).toBe(
          buildSlicePath(getSliceGeometry(slice)).toSVGString(),
        );
        expect(rounded.fills[i]).not.toBe(square.fills[i]);
        checkCorners(getSliceGeometry(slice), 40);
      });
      expect(rounded.labels).toEqual(square.labels);
      expect(rounded.insets).toEqual(square.insets);
    });
  }
});

describe("Pie.Chart full circle in either direction", () => {
  const render = async (options: PieGridOptions) => {
    const capture: PieGridCapture = { slices: [], labels: [] };
    const paths = await recordPiePaths(
      renderPieGridChart(pieRows([7]), options, capture),
    );
    return {
      slice: capture.slices.at(-1)!,
      fill: paths.find((drawn) => drawn.style === "fill")!.svg,
    };
  };

  for (const circleSweepDegrees of [360, -360]) {
    it(`draws a lone value at sweep ${circleSweepDegrees} as a full ring without corners`, async () => {
      const options: PieGridOptions = {
        innerRadius: 50,
        circleSweepDegrees,
        startAngle: 0,
      };
      const square = await render(options);
      const rounded = await render({
        ...options,
        chartProps: { cornerRadius: 20 },
      });
      const g = getSliceGeometry(square.slice);

      expect(square.slice.sliceIsEntireCircle).toBe(true);
      const { x, y } = pointAt(g, 100, 180);
      expect(buildSlicePath(g).contains(x, y)).toBe(true);
      expect(square.fill).toBe(buildSlicePath(g).toSVGString());
      expect(rounded.fill).toBe(square.fill);
    });
  }
});
