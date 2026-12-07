import { type MaybeNumber } from "../types";

/** Whether a point has a y value. */
export const hasNumericY = <Point extends { y: MaybeNumber }>(
  point: Point,
): point is Point & { y: number } => {
  "worklet";
  return typeof point.y === "number";
};

/**
 * Filters out points with missing y value, used for interpolating missing data.
 */
export const cleanPointsArray = <Point extends { y: MaybeNumber }>(
  points: Point[],
): (Point & { y: number })[] => {
  "worklet";
  return points.filter(hasNumericY);
};
