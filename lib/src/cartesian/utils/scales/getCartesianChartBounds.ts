import type { ChartBounds } from "../../../types";

/**
 * The plot rectangle: the x and y ranges the scales were built on, before
 * domain padding (padding lies inside the bounds).
 */
export const getCartesianChartBounds = ({
  xRange,
  yRange,
}: {
  xRange: [number, number];
  yRange: [number, number];
}): ChartBounds => ({
  left: xRange[0],
  right: xRange[1],
  top: yRange[0],
  bottom: yRange[1],
});
