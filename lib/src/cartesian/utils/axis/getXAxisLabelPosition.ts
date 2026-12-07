import type { ChartBounds } from "../../../types";
import { PLOT_WINDOW_TOLERANCE } from "./plotWindow";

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
  const labelX = tickPosition - labelWidth / 2;
  const minLabelX = chartBounds.left;
  const maxLabelX = chartBounds.right - labelWidth;
  const clampedLabelX =
    maxLabelX < minLabelX
      ? minLabelX
      : Math.min(Math.max(labelX, minLabelX), maxLabelX);
  // A tick this close past a plot edge is on it: the window ticks reach as
  // far (plotWindow.ts), and `xScale` can put an edge tick a few 1e-14 px
  // outside.
  const edgeTolerance =
    PLOT_WINDOW_TOLERANCE * (chartBounds.right - chartBounds.left);

  return {
    canRenderLabel:
      tickPosition >= chartBounds.left - edgeTolerance &&
      tickPosition <= chartBounds.right + edgeTolerance,
    labelX: clampedLabelX,
    labelCenterX: clampedLabelX + labelWidth / 2,
  };
};
