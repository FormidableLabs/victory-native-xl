import type { CartesianChartOrientation, ChartBounds } from "../../../types";
import { getVerticalBarMiddle } from "./getBarLabelPosition";

/**
 * The point on a bar that `getBarLabelPosition` places its label from: the
 * value end, the base, or a side edge's middle. The label sits at an offset
 * from it in pixels, so under geometry `"fixed"` only the anchor is mapped
 * through the transform and the label keeps its offset and size on screen.
 * Takes the same bar geometry as `getBarLabelPosition`.
 */
export const getBarLabelAnchor = ({
  orientation,
  position,
  x,
  y,
  barWidth,
  chartBounds,
  baselineX = 0,
  baselineY,
  rangeLowerY,
}: {
  orientation: CartesianChartOrientation;
  position: "top" | "bottom" | "left" | "right";
  x: number;
  y: number;
  barWidth: number;
  chartBounds: ChartBounds;
  baselineX?: number;
  baselineY?: number;
  rangeLowerY?: number;
}) => {
  if (orientation === "horizontal") {
    const left = Math.min(baselineX, x);
    const right = Math.max(baselineX, x);
    const middle = left + (right - left) / 2;
    switch (position) {
      case "top":
        return { x: middle, y: y - barWidth / 2 };
      case "bottom":
        return { x: middle, y: y + barWidth / 2 };
      case "left":
        return { x: left, y };
      case "right":
        return { x: right, y };
    }
  }

  const middle = getVerticalBarMiddle({
    y,
    chartBounds,
    baselineY,
    rangeLowerY,
  });
  switch (position) {
    case "top":
      return { x, y };
    case "bottom":
      return {
        x,
        y:
          rangeLowerY === undefined
            ? chartBounds.bottom
            : Math.max(y, rangeLowerY),
      };
    case "left":
      return { x: x - barWidth / 2, y: middle };
    case "right":
      return { x: x + barWidth / 2, y: middle };
  }
};
