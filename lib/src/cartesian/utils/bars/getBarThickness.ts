import type { PointsArray } from "../../../types";

export type GetBarThicknessArgs = {
  axisStart: number;
  axisEnd: number;
  points: PointsArray | PointsArray[];
  innerPadding: number;
  customBarThickness?: number;
  barCount?: number;
  /** The band step in px in band mode. */
  bandStep?: number;
};

const isLayers = (
  points: PointsArray | PointsArray[],
): points is PointsArray[] => Array.isArray(points[0]);

export const getBarThickness = ({
  axisStart,
  axisEnd,
  points,
  innerPadding,
  customBarThickness,
  barCount,
  bandStep,
}: GetBarThicknessArgs) => {
  // Precedence: an explicit thickness, then barCount, then the
  // band, then the point layout.
  if (customBarThickness !== undefined) return customBarThickness;
  if (!(barCount && barCount > 0) && bandStep !== undefined) {
    return (1 - innerPadding) * bandStep;
  }

  // Stacks count their bars from the first layer that has points.
  const pointsLength = isLayers(points)
    ? points.find((layer) => layer.length > 0)?.length ?? 0
    : points.length;
  const axisLength = axisEnd - axisStart;
  const numerator = (1 - innerPadding) * axisLength;
  const denominator =
    barCount && barCount > 0
      ? barCount
      : pointsLength - 1 <= 0
        ? pointsLength
        : pointsLength - 1;

  if (denominator <= 0) return 0;

  return numerator / denominator;
};
