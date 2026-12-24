import type { Matrix4 } from "react-native-skia";
import type { TickGenerator, TickSourceScale } from "../../../types";
import type { SkiaTransforms } from "../../../utils/skiaTypes";
import { TICK_COVERAGE } from "../../../shared/viewport/transformGeneration";
import { scaleTicks } from "./tickGenerator";

/**
 * Axes under pan and zoom.
 *
 * The JS thread renders axis ticks for the transform it last saw (the
 * "generated" transform), over a range wider than the visible window. On the
 * UI thread each tick is then moved from where it was rendered to where the
 * current transform puts it, every frame. JS renders a new tick set only when
 * the visible window moves half way into the range beyond its edges that the
 * ticks cover (a quarter of a span), its span changes by more than
 * SPAN_TOLERANCE since the last set, or the plot layout changes;
 * useCartesianTransformContext and onScaleChange update at that cadence, and
 * whenever the view is at rest (the phase is "idle") and has moved.
 */

export type AxisTransformSnapshot = {
  kx: number;
  ky: number;
  tx: number;
  ty: number;
};

const safeScale = (k: number) => {
  "worklet";
  return k === 0 || !Number.isFinite(k) ? 1 : k;
};

/**
 * Where a position rendered under the generated transform is under the
 * current matrix, along one axis. Scales that are zero or not finite read as
 * 1, as createSafeZoomTransform does when the axes are rendered.
 */
export const projectAxisPosition = (
  position: number,
  axis: "x" | "y",
  generated: AxisTransformSnapshot,
  matrix: Matrix4,
) => {
  "worklet";
  const generatedScale = safeScale(axis === "x" ? generated.kx : generated.ky);
  const generatedTranslate = axis === "x" ? generated.tx : generated.ty;
  const scale = safeScale(matrix[axis === "x" ? 0 : 5]);
  const translate = matrix[axis === "x" ? 3 : 7];
  return (scale / generatedScale) * (position - generatedTranslate) + translate;
};

/** The snapshot of the identity transform: positions on the base plot. */
export const IDENTITY_BASIS: AxisTransformSnapshot = {
  kx: 1,
  ky: 1,
  tx: 0,
  ty: 0,
};

/**
 * Where a position rendered under `generated` lies on the base plot (the
 * identity transform): the inverse of `projectAxisPosition` at `generated`.
 */
export const baseAxisPosition = (
  position: number,
  axis: "x" | "y",
  generated: AxisTransformSnapshot,
) => {
  "worklet";
  const scale = safeScale(axis === "x" ? generated.kx : generated.ky);
  return (position - (axis === "x" ? generated.tx : generated.ty)) / scale;
};

/**
 * The live matrix along one axis as group transforms: `move` maps the base
 * plot to the screen (scale, then translate) and `unscale` undoes the scale,
 * so children placed at a base position under `move` and drawn under
 * `unscale` keep their size. Scales that are zero or not finite read as 1.
 */
export const axisMoveTransform = (
  axis: "x" | "y",
  matrix: Matrix4,
): SkiaTransforms => {
  "worklet";
  return axis === "x"
    ? [{ translateX: matrix[3] }, { scaleX: safeScale(matrix[0]) }]
    : [{ translateY: matrix[7] }, { scaleY: safeScale(matrix[5]) }];
};

export const axisUnscaleTransform = (
  axis: "x" | "y",
  matrix: Matrix4,
): SkiaTransforms => {
  "worklet";
  return axis === "x"
    ? [{ scaleX: 1 / safeScale(matrix[0]) }]
    : [{ scaleY: 1 / safeScale(matrix[5]) }];
};

/** The parts of a d3 continuous scale the coverage needs. */
type TickScale = TickSourceScale & {
  range: () => number[];
  invert: (value: number) => number;
};

/**
 * The axis's ticks for its visible domain plus the windows TICK_COVERAGE of
 * a span to either side, so the tick step stays the one the visible domain
 * would get. The windows are shifted in range space, so log scales shift
 * correctly. `generateTicks` is the axis's generator (calendar ticks on a
 * time axis). The visible domain is the scale's inverse over `extent`, the
 * plot's pixel range in the scale's range order; it defaults to the range,
 * which is the plot unless a static viewport extends the range past it.
 */
export const getCoveredTicks = (
  scale: TickScale,
  count: number,
  generateTicks: TickGenerator = scaleTicks,
  extent?: readonly [number, number],
) => {
  const [range0 = 0, range1 = 0] = scale.range();
  const [r0, r1] = !extent
    ? [range0, range1]
    : range0 <= range1
      ? [Math.min(...extent), Math.max(...extent)]
      : [Math.max(...extent), Math.min(...extent)];
  const shift = TICK_COVERAGE * (r1 - r0);
  const ticks = new Set<number>();
  for (const offset of [-shift, 0, shift]) {
    const domain = [scale.invert(r0 + offset), scale.invert(r1 + offset)];
    if (!domain.every(Number.isFinite)) continue;
    for (const tick of generateTicks(scale, domain, count)) {
      ticks.add(Number(tick));
    }
  }
  return [...ticks].sort((a, b) => a - b);
};
