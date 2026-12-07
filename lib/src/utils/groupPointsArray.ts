import { type MaybeNumber } from "../types";
import { hasNumericY } from "./cleanPointsArray";

/**
 * Takes a PointsArray and chunks it into groups, breaking at non-numerical y-values
 */
export const groupPointsArray = <Point extends { y: MaybeNumber }>(
  points: Point[],
): (Point & { y: number })[][] => {
  "worklet";
  const groups: (Point & { y: number })[][] = [];
  let group: (Point & { y: number })[] = [];

  for (const point of points) {
    if (!hasNumericY(point)) {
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
