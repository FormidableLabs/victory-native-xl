import type { ChartBounds } from "../../../types";
import { placeEdgeLabel } from "./placeEdgeLabel";

export const getXAxisLabelPosition = ({
  tickPosition,
  labelWidth,
  chartBounds,
}: {
  tickPosition: number;
  labelWidth: number;
  chartBounds: Pick<ChartBounds, "left" | "right">;
}) => {
  "worklet";
  const { start, isTickInside } = placeEdgeLabel({
    tickPosition,
    size: labelWidth,
    min: chartBounds.left,
    max: chartBounds.right,
  });

  return {
    canRenderLabel: isTickInside,
    labelX: start,
    labelCenterX: start + labelWidth / 2,
  };
};
