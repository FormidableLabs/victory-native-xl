import { type MaybeNumber } from "../types";
import { isPlaceablePoint } from "./cleanPointsArray";

/**
 * Takes a PointsArray and chunks it into groups, breaking at points that
 * cannot be placed.
 */
export const groupPointsArray = <Point extends { x: number; y: MaybeNumber }>(
  points: Point[],
): (Point & { y: number })[][] => {
  "worklet";
  const groups: (Point & { y: number })[][] = [];
  let group: (Point & { y: number })[] = [];

  for (const point of points) {
    if (!isPlaceablePoint(point)) {
      if (group.length > 0) {
        groups.push(group);
        group = [];
      }
    } else {
      group.push(point);
    }
  }

  if (group.length > 0) {
    groups.push(group);
  }

  return groups;
};
