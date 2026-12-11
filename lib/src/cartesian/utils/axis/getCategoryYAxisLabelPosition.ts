import type { ChartBounds } from "../../../types";
import { getYAxisLabelX, type YAxisGeometry } from "./getCartesianAxisLayout";
import { placeEdgeLabel } from "./placeEdgeLabel";

/**
 * A built-in category label on the y axis follows the x axis's edge rule:
 * it shows while its tick is inside the plot, and its lines, as one box,
 * stay inside the plot. Unlike an x label longer than the plot, a label
 * taller than the plot does not show.
 */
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
  const height = lineCount * lineHeight;
  const { start, visible, isTickInside } = placeEdgeLabel({
    tickPosition,
    size: height,
    min: chartBounds.top,
    max: chartBounds.bottom,
  });
  const fitsPlot = height <= chartBounds.bottom - chartBounds.top;
  const y =
    tickPosition +
    fontSize / 3 -
    Math.max(0, height - fontSize) / 2 +
    (start - (tickPosition - height / 2));
  const x = getYAxisLabelX({ geometry, chartBounds, labelWidth });

  return {
    x,
    /** The first line's baseline. */
    y,
    /** The top of the label's box, after the clamp. */
    top: start,
    height,
    /** The tick positions at which the label shows. */
    visible,
    fitsPlot,
    canFitContent: fitsPlot && isTickInside,
  };
};
