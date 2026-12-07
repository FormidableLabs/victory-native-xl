/* eslint-disable @typescript-eslint/no-non-null-assertion -- Per-frame worklet
 * math keeps unchecked reads. Each index is bounded by its loop or by a
 * length check before the read. */
import {
  Skia,
  type Matrix4,
  type NonUniformRRect,
  type SkPath,
  type SkPathBuilder,
} from "react-native-skia";
import { identity4, invert4 } from "../../../utils/transform";
import {
  createRoundedRectPath,
  type RoundedCorners,
} from "../../../utils/createRoundedRectPath";
import type { CartesianChartOrientation } from "../../../types";
import type { ScatterShape } from "../../components/Scatter";
import { addScatterShape } from "./scatterShapes";

/** Whether `m` is the identity, exactly. */
export const isIdentity4 = (m: Matrix4) => {
  "worklet";
  for (let i = 0; i < 16; i++) {
    if (m[i] !== identity4[i]) return false;
  }
  return true;
};

/**
 * The matrix to draw mapped geometry under, inside the chart's matrix group:
 * the inverse, so the two cancel. The identity maps to itself exactly, so
 * `"fixed"` at rest draws what `"scale"` draws.
 */
export const inverseForFixedGeometry = (m: Matrix4): Matrix4 => {
  "worklet";
  return isIdentity4(m) ? identity4 : invert4(m);
};

/**
 * The path with every point mapped through the matrix. The identity
 * returns the path itself.
 */
export const mapPathThroughMatrix = (path: SkPath, m: Matrix4): SkPath => {
  "worklet";
  if (isIdentity4(m)) return path;
  const builder = Skia.PathBuilder.MakeFromPath(path);
  builder.transform(m);
  return builder.detach();
};

/**
 * A mark's shapes as numbers, for marks whose shapes keep a size in pixels
 * under `"fixed"`: a bar keeps its corner radii, a point its radius. Only
 * the anchors are mapped through the matrix. A bar is 10 numbers: x, y,
 * width, height, the `createRoundedRectPath` sign, 1 when rounded, then the
 * top-left, top-right, bottom-right and bottom-left radii. A point is 3: x,
 * y and its radius.
 */
export type FixedShapes =
  | { kind: "bar"; orientation: CartesianChartOrientation; data: number[] }
  | { kind: "point"; shape: ScatterShape; data: number[] };

export const BAR_STRIDE = 10;
export const POINT_STRIDE = 3;

// Keyed by the path the mark draws under "scale", so the public path hooks
// keep their return types: `MarkPath` looks the shapes up by its `path`.
const shapesByPath = new WeakMap<SkPath, FixedShapes>();

/** Records `shapes` as the shapes of `path`, and returns `path`. */
export const recordFixedShapes = (path: SkPath, shapes: FixedShapes) => {
  shapesByPath.set(path, shapes);
  return path;
};

export const getFixedShapes = (path: SkPath) => shapesByPath.get(path);

// The conic weight of a quarter circle.
const QUARTER_CONIC = Math.SQRT1_2;

/**
 * A rounded bar with the same verbs whatever its size and radii. Skia's
 * `addRRect` adds a zero-height or zero-radius rect as a plain rect and a
 * fully rounded one as an oval, and a path with other verbs cannot
 * interpolate with it, so a bar growing from 0 would snap. Radii that do
 * not fit are scaled down together, as Skia does.
 */
const addRoundedBar = (
  builder: SkPathBuilder,
  { rect, ...radii }: NonUniformRRect,
) => {
  "worklet";
  // As Skia's rrect: a corner with a radius of 0 or less is square, and
  // any radius that is not finite makes every corner square.
  const finite = Object.values(radii).every(
    (c) => Number.isFinite(c.x) && Number.isFinite(c.y),
  );
  const corner = (c: { x: number; y: number }) =>
    finite && c.x > 0 && c.y > 0 ? c : { x: 0, y: 0 };
  const topLeft = corner(radii.topLeft);
  const topRight = corner(radii.topRight);
  const bottomRight = corner(radii.bottomRight);
  const bottomLeft = corner(radii.bottomLeft);
  // Skia keeps the rect and radii in 32-bit floats and sums them there.
  const f = Math.fround;
  const left = f(Math.min(rect.x, rect.x + rect.width));
  const right = f(Math.max(rect.x, rect.x + rect.width));
  const top = f(Math.min(rect.y, rect.y + rect.height));
  const bottom = f(Math.max(rect.y, rect.y + rect.height));
  const width = right - left;
  const height = bottom - top;
  let scale = 1;
  const fit = (side: number, a: number, b: number) => {
    if (a + b > side) scale = Math.min(scale, side / (a + b));
  };
  fit(width, topLeft.x, topRight.x);
  fit(width, bottomLeft.x, bottomRight.x);
  fit(height, topLeft.y, bottomLeft.y);
  fit(height, topRight.y, bottomRight.y);
  const r = (radius: number) => f(radius * scale);
  const tl = { x: r(topLeft.x), y: r(topLeft.y) };
  const tr = { x: r(topRight.x), y: r(topRight.y) };
  const br = { x: r(bottomRight.x), y: r(bottomRight.y) };
  const bl = { x: r(bottomLeft.x), y: r(bottomLeft.y) };

  // Skia's start point and direction, so that sized bars keep their path.
  builder.moveTo(left, f(bottom - bl.y));
  builder.lineTo(left, f(top + tl.y));
  builder.conicTo(left, top, f(left + tl.x), top, QUARTER_CONIC);
  builder.lineTo(f(right - tr.x), top);
  builder.conicTo(right, top, right, f(top + tr.y), QUARTER_CONIC);
  builder.lineTo(right, f(bottom - br.y));
  builder.conicTo(right, bottom, f(right - br.x), bottom, QUARTER_CONIC);
  builder.lineTo(f(left + bl.x), bottom);
  builder.conicTo(left, bottom, left, f(bottom - bl.y), QUARTER_CONIC);
  builder.close();
};

/**
 * One bar, as every bar path hook adds it, and its numbers into `data`. A
 * worklet: geometry `"fixed"` adds the same bar on the UI thread from the
 * mapped rect.
 */
export const addBarShape = (
  builder: SkPathBuilder,
  data: number[] | null,
  x: number,
  y: number,
  width: number,
  height: number,
  roundedCorners: RoundedCorners | undefined,
  sign: number,
  orientation?: CartesianChartOrientation,
) => {
  "worklet";
  if (roundedCorners) {
    addRoundedBar(
      builder,
      createRoundedRectPath(
        x,
        y,
        width,
        height,
        roundedCorners,
        sign,
        orientation,
      ),
    );
  } else {
    builder.addRect(Skia.XYWHRect(x, y, width, height));
  }
  data?.push(
    x,
    y,
    width,
    height,
    sign,
    roundedCorners ? 1 : 0,
    roundedCorners?.topLeft || 0,
    roundedCorners?.topRight || 0,
    roundedCorners?.bottomRight || 0,
    roundedCorners?.bottomLeft || 0,
  );
};

/**
 * The shapes with their anchors mapped through the matrix and their radii
 * in pixels. The chart's matrix only scales and translates.
 * `data` is `shapes.data`, or its animated value.
 */
export const buildFixedShapes = (
  shapes: FixedShapes,
  data: number[],
  m: Matrix4,
): SkPath => {
  "worklet";
  const kx = m[0];
  const ky = m[5];
  const tx = m[3];
  const ty = m[7];
  const builder = Skia.PathBuilder.Make();
  if (shapes.kind === "bar") {
    for (let i = 0; i + BAR_STRIDE <= data.length; i += BAR_STRIDE) {
      addBarShape(
        builder,
        null,
        kx * data[i]! + tx,
        ky * data[i + 1]! + ty,
        kx * data[i + 2]!,
        ky * data[i + 3]!,
        data[i + 5]! >= 0.5
          ? {
              topLeft: data[i + 6],
              topRight: data[i + 7],
              bottomRight: data[i + 8],
              bottomLeft: data[i + 9],
            }
          : undefined,
        data[i + 4]!,
        shapes.orientation,
      );
    }
  } else {
    for (let i = 0; i + POINT_STRIDE <= data.length; i += POINT_STRIDE) {
      addScatterShape(
        builder,
        shapes.shape,
        kx * data[i]! + tx,
        ky * data[i + 1]! + ty,
        data[i + 2]!,
      );
    }
  }
  return builder.build();
};
