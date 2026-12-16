import type { MaybeNumber } from "../types";

/**
 * Whether a point can be placed: it has a y value and a finite x. A point
 * without one, such as a missing y value or an x at or below 0 on a log
 * axis, is a gap. A run that has a non-finite y is left out whole when it is
 * drawn.
 */
export const isPlaceablePoint = <Point extends { x: number; y: MaybeNumber }>(
  point: Point,
): point is Point & { y: number } => {
  "worklet";
  return typeof point.y === "number" && Number.isFinite(point.x);
};

/**
 * Filters out the points that cannot be placed, used for interpolating
 * missing data.
 */
export const cleanPointsArray = <Point extends { x: number; y: MaybeNumber }>(
  points: Point[],
): (Point & { y: number })[] => {
  "worklet";
  return points.filter(isPlaceablePoint);
};
