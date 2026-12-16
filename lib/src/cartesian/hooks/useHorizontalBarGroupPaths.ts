import type { ChartBounds, PointsArray } from "../../types";
import type { RoundedCorners } from "../../utils/createRoundedRectPath";
import { useBarGroupPathsCore } from "./bars/useBarGroupPathsCore";

export const useHorizontalBarGroupPaths = (
  points: PointsArray[],
  chartBounds: ChartBounds,
  betweenGroupPadding = 0,
  withinGroupPadding = 0,
  roundedCorners?: RoundedCorners,
  customBarWidth?: number,
  barCount?: number,
) => {
  const { barWidth, groupWidth, gapWidth, paths } = useBarGroupPathsCore({
    valueAxis: "x",
    points,
    chartBounds,
    betweenGroupPadding,
    withinGroupPadding,
    roundedCorners,
    customBarWidth,
    barCount,
  });
  return { barWidth, groupWidth, gapWidth, paths };
};
