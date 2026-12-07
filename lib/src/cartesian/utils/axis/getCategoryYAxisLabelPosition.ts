import type { ChartBounds } from "../../../types";
import { getYAxisLabelX, type YAxisGeometry } from "./getCartesianAxisLayout";

export const getCategoryYAxisLabelPosition = ({
  geometry,
  labelWidth,
  lineCount,
  lineHeight,
  fontSize,
  tickPosition,
  chartBounds,
}: {
  geometry: Pick<
    YAxisGeometry,
    | "side"
    | "labelPosition"
    | "edge"
    | "tickOuter"
    | "tickInner"
    | "labelOffset"
  >;
  labelWidth: number;
  lineCount: number;
  lineHeight: number;
  fontSize: number;
  tickPosition: number;
  chartBounds: ChartBounds;
}) => {
  const y =
    tickPosition +
    fontSize / 3 -
    Math.max(0, lineCount * lineHeight - fontSize) / 2;
  const x = getYAxisLabelX({ geometry, chartBounds, labelWidth });
  const lastLineY = y + (lineCount - 1) * lineHeight;
  const canFitContent =
    y > chartBounds.top + fontSize / 2 &&
    lastLineY < chartBounds.bottom + fontSize / 2;

  return {
    x,
    y,
    canFitContent,
  };
};
