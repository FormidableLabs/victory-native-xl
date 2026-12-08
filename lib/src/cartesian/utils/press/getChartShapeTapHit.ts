import type { Matrix4 } from "react-native-skia";
import type { CartesianChartOrientation, ChartTapTarget } from "../../../types";
import type { PositionOrder } from "../data/getPositionOrder";
import { findClosestCategory } from "./getNearestChartPoint";
import { getTransformComponents } from "../../../utils/transform";
import { type DataOrder, toSortedPosition } from "../data/dataOrder";

/**
 * A drawn mark a tap with a target can hit, in canvas space before the
 * transform. `anchor` is the category-axis
 * position of the mark's source point, before any group offset; `datum`
 * is that point's index in `data` when the chart built the point.
 */
export type ChartHitShape = {
  anchor: number;
  datum?: number;
  /** A segment of a stacked bar: a tap on another segment of the selected stack selects it. */
  stacked?: boolean;
} & (
  | { kind: "rect"; x: number; y: number; w: number; h: number }
  | { kind: "circle"; cx: number; cy: number; r: number }
);

export type ChartShapeTapOptions = {
  mode: ChartTapTarget;
  orientation: CartesianChartOrientation;
  transform: Matrix4 | undefined;
  /** `transformConfig.geometry === "fixed"`: circle radii stay in screen px. */
  fixed: boolean;
  maxDistance: number;
  /** Canvas positions of the category axis (`tData.ox`). */
  categoryPositions: readonly number[];
  /** Whether those positions are sorted (`tData.categoryOrder`). */
  categoryOrder?: PositionOrder;
  /** Maps a shape's `datum` to its sorted position. */
  dataOrder?: DataOrder;
};

const intervalDistance = (value: number, low: number, high: number) => {
  "worklet";
  return Math.max(0, low - value, value - high);
};

/**
 * The screen distance from a pointer to a shape and to its centre:
 * along the category axis for lane, Euclidean for mark. A circle becomes
 * an ellipse when its radius scales with a non-uniform zoom; the distance
 * to it is radial, `|v| - ρ(θ)`.
 */
const getShapeDistances = (
  shape: ChartHitShape,
  pointer: { x: number; y: number },
  options: ChartShapeTapOptions,
  out: { distance: number; centre: number },
) => {
  "worklet";
  const { scaleX, scaleY, translateX, translateY } = getTransformComponents(
    options.transform,
  );
  let left: number;
  let right: number;
  let top: number;
  let bottom: number;
  let rx = 0;
  let ry = 0;
  if (shape.kind === "rect") {
    const x0 = scaleX * shape.x + translateX;
    const x1 = scaleX * (shape.x + shape.w) + translateX;
    const y0 = scaleY * shape.y + translateY;
    const y1 = scaleY * (shape.y + shape.h) + translateY;
    left = Math.min(x0, x1);
    right = Math.max(x0, x1);
    top = Math.min(y0, y1);
    bottom = Math.max(y0, y1);
  } else {
    const cx = scaleX * shape.cx + translateX;
    const cy = scaleY * shape.cy + translateY;
    rx = options.fixed ? shape.r : Math.abs(scaleX) * shape.r;
    ry = options.fixed ? shape.r : Math.abs(scaleY) * shape.r;
    left = cx - rx;
    right = cx + rx;
    top = cy - ry;
    bottom = cy + ry;
  }
  const centreX = (left + right) / 2;
  const centreY = (top + bottom) / 2;

  if (options.mode === "lane") {
    const horizontal = options.orientation === "horizontal";
    const along = horizontal ? pointer.y : pointer.x;
    out.distance = horizontal
      ? intervalDistance(along, top, bottom)
      : intervalDistance(along, left, right);
    out.centre = Math.abs(along - (horizontal ? centreY : centreX));
    return;
  }

  const vx = pointer.x - centreX;
  const vy = pointer.y - centreY;
  const length = Math.sqrt(vx * vx + vy * vy);
  out.centre = length;
  if (shape.kind === "rect") {
    const dx = intervalDistance(pointer.x, left, right);
    const dy = intervalDistance(pointer.y, top, bottom);
    out.distance = Math.sqrt(dx * dx + dy * dy);
    return;
  }
  if (length === 0) {
    out.distance = 0;
    return;
  }
  const bx = ry * vx;
  const ay = rx * vy;
  const denominator = Math.sqrt(bx * bx + ay * ay);
  const radius =
    denominator === 0 ? (vx === 0 ? ry : rx) : (rx * ry * length) / denominator;
  out.distance = Math.max(0, length - radius);
};

/**
 * The lane or mark tap hit: the sorted position of the shape nearest the
 * pointer (container space, screen px), ranked by distance, then centre
 * distance, then datum, so the shapes' order plays no part. -1 when no
 * shape is within `maxDistance`. The caller checks the plot rectangle.
 */
export const getChartShapeTapHit = (
  shapes: readonly ChartHitShape[],
  pointer: { x: number; y: number },
  options: ChartShapeTapOptions,
  /** Receives the shape that wins, or null. */
  winner?: { shape: ChartHitShape | null },
) => {
  "worklet";
  const measured = { distance: 0, centre: 0 };
  if (winner) winner.shape = null;
  let bestDistance = Infinity;
  let bestCentre = Infinity;
  let bestDatum = -1;
  for (const shape of shapes) {
    getShapeDistances(shape, pointer, options, measured);
    const { distance, centre } = measured;
    if (!(distance <= options.maxDistance)) continue;
    if (
      distance > bestDistance ||
      (distance === bestDistance && centre > bestCentre)
    ) {
      continue;
    }
    // A datum whose position moved (a shape from before a data change)
    // falls back to the anchor rule.
    const position =
      shape.datum === undefined
        ? undefined
        : toSortedPosition(options.dataOrder, shape.datum);
    const datum =
      position !== undefined &&
      options.categoryPositions[position] === shape.anchor
        ? position
        : findClosestCategory(
            options.categoryPositions,
            options.categoryOrder,
            shape.anchor,
          );
    if (datum === null) continue;
    if (
      distance === bestDistance &&
      centre === bestCentre &&
      datum >= bestDatum
    ) {
      continue;
    }
    bestDistance = distance;
    bestCentre = centre;
    bestDatum = datum;
    if (winner) winner.shape = shape;
  }
  return bestDatum;
};
