import type { ChartBounds, PointsArray } from "../../types";
import type { RoundedCorners } from "../../utils/createRoundedRectPath";
import { useCategoryBandStep } from "../contexts/CategoryBandContext";
import { getBarThickness } from "../utils/bars/getBarThickness";

export type UseBarWidthOptions = {
  points: PointsArray | PointsArray[];
  chartBounds: ChartBounds;
  innerPadding: number;
  roundedCorners?: RoundedCorners;
  customBarWidth?: number;
  barCount?: number;
};
export const useBarWidth = ({
  customBarWidth,
  chartBounds,
  innerPadding,
  barCount,
  points,
}: UseBarWidthOptions) => {
  // In band mode the bar takes the band's thickness; otherwise as
  // getBarWidth.
  const bandStep = useCategoryBandStep();
  return getBarThickness({
    axisStart: chartBounds.left,
    axisEnd: chartBounds.right,
    points,
    innerPadding,
    customBarThickness: customBarWidth,
    barCount,
    bandStep,
  });
};
