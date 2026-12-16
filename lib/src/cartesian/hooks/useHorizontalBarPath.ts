import type { RoundedCorners } from "../../utils/createRoundedRectPath";
import type { ChartBounds, PointsArray } from "../../types";
import { useBarPathCore } from "./bars/useBarPathCore";

export const useHorizontalBarPath = (
  points: PointsArray,
  chartBounds: ChartBounds,
  innerPadding = 0.2,
  roundedCorners?: RoundedCorners,
  customBarWidth?: number,
  barCount?: number,
  baseline?: number,
) => {
  const { path, barWidth } = useBarPathCore({
    valueAxis: "x",
    points,
    chartBounds,
    innerPadding,
    roundedCorners,
    customBarWidth,
    barCount,
    baseline,
  });
  return { path, barWidth };
};
