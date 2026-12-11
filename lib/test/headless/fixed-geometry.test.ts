import path from "node:path";
import { fileURLToPath } from "node:url";
import type { ReactElement } from "react";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import { afterEach, describe, expect, it } from "vitest";
import { multiply4, type Matrix4, type SkPath } from "react-native-skia";
import {
  barLabelsChart,
  FIXED_CORNER,
  FIXED_GEOMETRY_SIZE,
  FIXED_POINT_RADII,
  fixedGeometryState,
  horizontalShapeMarksChart,
  pathMarksChart,
  shapeMarksChart,
} from "./fixtures/fixedGeometryCharts";
import { compareGoldenPng } from "./utils/compareGoldenPng";
import { renderHeadlessToPng } from "./utils/renderHeadlessToPng";
import { __markSharedValues } from "./stubs/react-native-reanimated";
import { identity4 } from "../../src/utils/transform";
import { getFontGlyphWidth } from "../../src/utils/getFontGlyphWidth";
import { loadTestFont } from "./utils/loadTestFont";
import { mountHeadless } from "./utils/mountHeadless";
import type { SceneNode } from "./utils/skiaInternals";
import { readBoxed } from "./utils/readBoxed";
import {
  sceneNumber,
  sceneOptionalMatrix,
  sceneOptionalNumber,
  scenePath,
  sceneString,
  sceneTransform,
} from "./utils/sceneProps";

// transformConfig.geometry. "fixed" maps each mark's geometry through the
// matrix and draws it under the inverse, so strokes stay in screen pixels.
// At the identity "fixed" draws what "scale" draws. Under a transform, a
// path's points are the matrix applied to the untransformed points, and the
// stroke is drawn under no scale, whatever kx and ky are.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
/** A drawn path: its geometry, the canvas matrix it is drawn under, its paint. */
type DrawnPath = { path: SkPath; ctm: Matrix4; strokeWidth?: number };

const collect = (
  node: SceneNode,
  color: string,
  ctm: Matrix4,
  out: Record<string, DrawnPath[]>,
) => {
  const props = node.props ?? {};
  const own = typeof props.color === "string" ? props.color : color;
  const matrix = sceneOptionalMatrix(readBoxed(props.matrix));
  const here = matrix ? multiply4(ctm, matrix) : ctm;
  if (node.type === "skPath") {
    (out[own] ??= []).push({
      path: scenePath(readBoxed(props.path)),
      ctm: here,
      strokeWidth: sceneOptionalNumber(props.strokeWidth),
    });
  }
  for (const child of node.children ?? []) collect(child, own, here, out);
};

const drawnPaths = async (element: ReactElement) => {
  const mounted = await mountHeadless(element);
  const out: Record<string, DrawnPath[]> = {};
  collect(mounted.scene(), "", identity4, out);
  await mounted.unmount();
  return out;
};

const points = (p: SkPath) =>
  Array.from({ length: p.countPoints() }, (_, i) => p.getPoint(i));

const apply = (m: Matrix4, { x, y }: { x: number; y: number }) => ({
  x: m[0] * x + m[1] * y + m[3],
  y: m[4] * x + m[5] * y + m[7],
});

// The colors of the path marks in the fixture (one path each).
const MARKS = ["red", "blue", "green", "purple", "orange"];

const TRANSFORMS = [
  { kx: 2, ky: 2, tx: -40, ty: -30 },
  { kx: 4, ky: 0.5, tx: -300, ty: 20 },
];

describe("geometry: fixed, path marks", () => {
  it.each(TRANSFORMS)(
    "maps each path through the matrix and draws it unscaled at %o",
    async (transform) => {
      const matrix = fixedGeometryState(transform).matrix.value;
      const scaled = await drawnPaths(
        pathMarksChart({ transformState: fixedGeometryState(transform) }),
      );
      const fixed = await drawnPaths(
        pathMarksChart({
          transformState: fixedGeometryState(transform),
          geometry: "fixed",
        }),
      );

      for (const color of MARKS) {
        const [before] = scaled[color]!;
        const [after] = fixed[color]!;
        expect(scaled[color], color).toHaveLength(1);
        expect(fixed[color], color).toHaveLength(1);

        // "scale" draws the data path under the matrix.
        expect(before!.ctm, color).toEqual(matrix);

        // The matrix applied to the untransformed points.
        const expected = points(before!.path).map((p) => apply(matrix, p));
        const actual = points(after!.path);
        expect(actual.length, color).toBe(expected.length);
        actual.forEach((p, i) => {
          expect(p.x, `${color} x${i}`).toBeCloseTo(expected[i]!.x, 3);
          expect(p.y, `${color} y${i}`).toBeCloseTo(expected[i]!.y, 3);
        });

        // Drawn under no scale, so its stroke and paint stay in pixels.
        identity4.forEach((value, i) =>
          expect(after!.ctm[i], `${color} ctm[${i}]`).toBeCloseTo(value, 6),
        );
        expect(after!.strokeWidth).toBe(before!.strokeWidth);
      }
      expect(fixed.red![0]!.strokeWidth).toBe(3);
    },
  );

  it("draws the same paths as scale at the identity", async () => {
    const scaled = await drawnPaths(
      pathMarksChart({ transformState: fixedGeometryState() }),
    );
    const fixed = await drawnPaths(
      pathMarksChart({
        transformState: fixedGeometryState(),
        geometry: "fixed",
      }),
    );
    for (const color of MARKS) {
      expect(points(fixed[color]![0]!.path), color).toEqual(
        points(scaled[color]![0]!.path),
      );
    }
  });
});

describe("geometry: fixed at the identity", () => {
  afterEach(() => __markSharedValues(false));

  const render = (geometry?: "scale" | "fixed") =>
    renderHeadlessToPng(
      pathMarksChart({ transformState: fixedGeometryState(), geometry }),
      FIXED_GEOMETRY_SIZE.width,
      FIXED_GEOMETRY_SIZE.height,
    );

  it("draws the path marks pixel for pixel as scale", async () => {
    // Skia reads the derived path and the matrix through `.value`.
    __markSharedValues(true);
    const scaled = PNG.sync.read(await render());
    const fixedPng = await render("fixed");
    const fixed = PNG.sync.read(fixedPng);
    const { width, height } = FIXED_GEOMETRY_SIZE;

    expect(
      pixelmatch(scaled.data, fixed.data, undefined, width, height, {
        threshold: 0,
      }),
    ).toBe(0);
    compareGoldenPng(
      fixedPng,
      path.join(__dirname, "__golden__", "fixed-geometry-paths.png"),
    );
  });
});

// Bars and points (step 3): anchors mapped, radii in pixels. A bar's rect is
// mapped, so its bounds are the matrix applied to its "scale" bounds; its
// corners stay circles of FIXED_CORNER px. A point's centre is mapped and its
// shape keeps its size, so the bounds of all points are the mapped centres'
// bounds plus the shape's own extent.

type Chart = typeof shapeMarksChart;

const drawnPair = async (chart: Chart, transform: (typeof TRANSFORMS)[0]) => ({
  matrix: fixedGeometryState(transform).matrix.value,
  scaled: await drawnPaths(
    chart({ transformState: fixedGeometryState(transform) }),
  ),
  fixed: await drawnPaths(
    chart({ transformState: fixedGeometryState(transform), geometry: "fixed" }),
  ),
});

const expectUnscaled = (drawn: DrawnPath, label: string) =>
  identity4.forEach((value, i) =>
    expect(drawn.ctm[i], `${label} ctm[${i}]`).toBeCloseTo(value, 6),
  );

// The bar's corner at the baseline (bottom-left on vertical bars, top-left
// on horizontal ones) is a circle of radius r: the diagonal leaves the path
// before 0.293 r and is inside after it.
const expectRoundCorner = (
  path: SkPath,
  corner: "bottomLeft" | "topLeft",
  r: number,
  label: string,
) => {
  const b = path.getBounds();
  const y = corner === "bottomLeft" ? b.y + b.height : b.y;
  const dy = corner === "bottomLeft" ? -1 : 1;
  expect(path.contains(b.x + 0.25 * r, y + dy * 0.25 * r), `${label} cut`).toBe(
    false,
  );
  expect(path.contains(b.x + 0.34 * r, y + dy * 0.34 * r), `${label} in`).toBe(
    true,
  );
};

const BAR_FIXTURES = [
  {
    name: "vertical",
    chart: shapeMarksChart,
    corner: "bottomLeft",
  },
  {
    name: "horizontal",
    chart: horizontalShapeMarksChart,
    corner: "topLeft",
  },
] as const;

// Bar/HorizontalBar, BarGroup and StackedBar series, by color.
const BAR_COLORS = ["green", "purple", "orange", "teal", "navy"];

describe("geometry: fixed, bars", () => {
  describe.each(BAR_FIXTURES)("$name", ({ chart, corner }) => {
    it.each(TRANSFORMS)(
      "maps each bar and keeps its corners in pixels at %o",
      async (transform) => {
        const { matrix, scaled, fixed } = await drawnPair(chart, transform);
        const [kx, , , tx, , ky, , ty] = matrix;

        for (const color of BAR_COLORS) {
          expect(fixed[color]?.length, color).toBe(scaled[color]?.length);
          scaled[color]!.forEach((before, i) => {
            const after = fixed[color]![i]!;
            const label = `${color} ${i}`;
            const b = before.path.getBounds();
            const a = after.path.getBounds();
            expect(a.x, `${label} x`).toBeCloseTo(kx! * b.x + tx!, 3);
            expect(a.y, `${label} y`).toBeCloseTo(ky! * b.y + ty!, 3);
            expect(a.width, `${label} width`).toBeCloseTo(kx! * b.width, 3);
            expect(a.height, `${label} height`).toBeCloseTo(ky! * b.height, 3);
            expectUnscaled(after, label);
            expectRoundCorner(after.path, corner, FIXED_CORNER, label);
          });
        }
      },
    );
  });
});

// The extent of each Scatter shape around its centre: left, top, right,
// bottom (the star's outer points are at -90, -18, 54, 126 and 198 degrees).
const STAR_SIDE = Math.cos(Math.PI / 10);
const STAR_BOTTOM = Math.sin((3 * Math.PI) / 10);
const POINTS = [
  { color: "red", extent: [1, 1, 1, 1] },
  { color: "blue", extent: [1, 1, 1, 1] },
  { color: "cyan", extent: [STAR_SIDE, 1, STAR_SIDE, STAR_BOTTOM] },
] as const;

describe("geometry: fixed, points", () => {
  it.each(TRANSFORMS)(
    "maps each centre and keeps each point's size at %o",
    async (transform) => {
      const { matrix, scaled, fixed } = await drawnPair(
        shapeMarksChart,
        transform,
      );
      const [kx, , , tx, , ky, , ty] = matrix;

      for (const { color, extent } of POINTS) {
        const r = FIXED_POINT_RADII[color];
        const [left, top, right, bottom] = extent.map((e) => e * r);
        const b = scaled[color]![0]!.path.getBounds();
        const after = fixed[color]![0]!;
        const a = after.path.getBounds();
        // The centres' bounds, before and after the matrix.
        const cx0 = b.x + left!;
        const cy0 = b.y + top!;
        const cx1 = b.x + b.width - right!;
        const cy1 = b.y + b.height - bottom!;
        expect(a.x, `${color} left`).toBeCloseTo(kx! * cx0 + tx! - left!, 3);
        expect(a.y, `${color} top`).toBeCloseTo(ky! * cy0 + ty! - top!, 3);
        expect(a.x + a.width, `${color} right`).toBeCloseTo(
          kx! * cx1 + tx! + right!,
          3,
        );
        expect(a.y + a.height, `${color} bottom`).toBeCloseTo(
          ky! * cy1 + ty! + bottom!,
          3,
        );
        expectUnscaled(after, color);
      }
    },
  );
});

// Candlestick bodies are rects with no radius and its wicks are strokes: the
// path is mapped as the path marks are.
const CANDLE_COLORS = ["#26a69a", "#ef5350"];

describe("geometry: fixed, Candlestick", () => {
  it.each(TRANSFORMS)(
    "maps each wick and body and draws them unscaled at %o",
    async (transform) => {
      const { matrix, scaled, fixed } = await drawnPair(
        shapeMarksChart,
        transform,
      );
      for (const color of CANDLE_COLORS) {
        expect(fixed[color]?.length, color).toBe(2);
        scaled[color]!.forEach((before, i) => {
          const after = fixed[color]![i]!;
          const label = `${color} ${i}`;
          const expected = points(before.path).map((p) => apply(matrix, p));
          const actual = points(after.path);
          expect(actual.length, label).toBe(expected.length);
          expect(actual.length, label).toBeGreaterThan(0);
          actual.forEach((p, j) => {
            expect(p.x, `${label} x${j}`).toBeCloseTo(expected[j]!.x, 3);
            expect(p.y, `${label} y${j}`).toBeCloseTo(expected[j]!.y, 3);
          });
          expectUnscaled(after, label);
          expect(after.strokeWidth, label).toBe(before.strokeWidth);
        });
      }
    },
  );
});

describe("geometry: fixed at the identity, shapes", () => {
  afterEach(() => __markSharedValues(false));

  it.each([
    { name: "vertical", chart: shapeMarksChart, golden: "shapes" },
    {
      name: "horizontal",
      chart: horizontalShapeMarksChart,
      golden: "horizontal-bars",
    },
  ])(
    "draws the $name marks pixel for pixel as scale",
    async ({ chart, golden }) => {
      __markSharedValues(true);
      const render = (geometry?: "fixed") =>
        renderHeadlessToPng(
          chart({ transformState: fixedGeometryState(), geometry }),
          FIXED_GEOMETRY_SIZE.width,
          FIXED_GEOMETRY_SIZE.height,
        );
      const scaled = PNG.sync.read(await render());
      const fixedPng = await render("fixed");
      const fixed = PNG.sync.read(fixedPng);
      const { width, height } = FIXED_GEOMETRY_SIZE;

      expect(
        pixelmatch(scaled.data, fixed.data, undefined, width, height, {
          threshold: 0,
        }),
      ).toBe(0);
      compareGoldenPng(
        fixedPng,
        path.join(__dirname, "__golden__", `fixed-geometry-${golden}.png`),
      );
    },
  );
});

// Bar labels (step 4): under "fixed" a label is drawn under no scale, so its
// font keeps its size, and it keeps its pixel offset from the bar point it
// hangs from (top: centred, 5 px above the value end; right: 5 px right of
// the value end, a third of the font size below the bar's middle).

const font = loadTestFont();

type DrawnText = { text: string; x: number; y: number; ctm: Matrix4 };

const collectTexts = (node: SceneNode, ctm: Matrix4, out: DrawnText[]) => {
  const props = node.props ?? {};
  const matrix = sceneOptionalMatrix(readBoxed(props.matrix));
  let here = matrix ? multiply4(ctm, matrix) : ctm;
  if (node.type !== "skText") {
    const transform = sceneTransform(readBoxed(props.transform));
    for (const step of transform) {
      const tx = step.translateX ?? 0;
      const ty = step.translateY ?? 0;
      here = multiply4(here, [
        1,
        0,
        0,
        tx,
        0,
        1,
        0,
        ty,
        0,
        0,
        1,
        0,
        0,
        0,
        0,
        1,
      ]);
    }
  }
  if (node.type === "skText") {
    out.push({
      text: sceneString(props.text),
      x: sceneNumber(readBoxed(props.x)),
      y: sceneNumber(readBoxed(props.y)),
      ctm: here,
    });
  }
  for (const child of node.children ?? []) collectTexts(child, here, out);
};

const drawnTexts = async (element: ReactElement) => {
  const mounted = await mountHeadless(element);
  const out: DrawnText[] = [];
  collectTexts(mounted.scene(), identity4, out);
  await mounted.unmount();
  return out;
};

describe("geometry: fixed, bar labels", () => {
  describe.each([
    { name: "Bar, top", horizontal: false },
    { name: "HorizontalBar, right", horizontal: true },
  ])("$name", ({ horizontal }) => {
    it.each(TRANSFORMS)(
      "keeps each label's size and offset from its bar at %o",
      async (transform) => {
        const matrix = fixedGeometryState(transform).matrix.value;
        const [kx, , , tx, , ky, , ty] = matrix;
        const scaled = await drawnTexts(
          barLabelsChart({
            transformState: fixedGeometryState(transform),
            font,
            horizontal,
          }),
        );
        const fixed = await drawnTexts(
          barLabelsChart({
            transformState: fixedGeometryState(transform),
            geometry: "fixed",
            font,
            horizontal,
          }),
        );
        expect(scaled).toHaveLength(4);
        expect(fixed).toHaveLength(4);

        scaled.forEach((before, i) => {
          const after = fixed[i]!;
          const label = `label ${before.text}`;
          // "scale" draws the label under the matrix.
          expect(before.ctm, label).toEqual(matrix);
          // The label's offset from its anchor, in pixels.
          const offset = horizontal
            ? { x: 5, y: font.getSize() / 3 }
            : { x: -getFontGlyphWidth(before.text, font) / 2, y: -5 };
          const anchor = { x: before.x - offset.x, y: before.y - offset.y };
          const screen = apply(after.ctm, after);
          expect(after.text).toBe(before.text);
          expect(screen.x, `${label} x`).toBeCloseTo(
            kx! * anchor.x + tx! + offset.x,
            3,
          );
          expect(screen.y, `${label} y`).toBeCloseTo(
            ky! * anchor.y + ty! + offset.y,
            3,
          );
          // No scale, so the font is drawn at its own size.
          expect(after.ctm[0], `${label} sx`).toBeCloseTo(1, 9);
          expect(after.ctm[5], `${label} sy`).toBeCloseTo(1, 9);
        });
      },
    );
  });
});

describe("geometry: fixed at the identity, bar labels", () => {
  afterEach(() => __markSharedValues(false));

  it("draws the labels pixel for pixel as scale", async () => {
    __markSharedValues(true);
    const { width, height } = FIXED_GEOMETRY_SIZE;
    for (const horizontal of [false, true]) {
      const render = (geometry?: "fixed") =>
        renderHeadlessToPng(
          barLabelsChart({
            transformState: fixedGeometryState(),
            geometry,
            font,
            horizontal,
          }),
          width,
          height,
        );
      const scaled = PNG.sync.read(await render());
      const fixedPng = await render("fixed");
      const fixed = PNG.sync.read(fixedPng);
      expect(
        pixelmatch(scaled.data, fixed.data, undefined, width, height, {
          threshold: 0,
        }),
      ).toBe(0);
      compareGoldenPng(
        fixedPng,
        path.join(
          __dirname,
          "__golden__",
          `fixed-geometry-labels-${horizontal ? "horizontal" : "vertical"}.png`,
        ),
      );
    }
  });
});
