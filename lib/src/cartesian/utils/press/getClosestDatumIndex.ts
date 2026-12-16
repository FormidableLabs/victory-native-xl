import type { CartesianChartOrientation } from "../../../types";
import type { PositionOrder } from "../data/getPositionOrder";
import { findClosestCategory } from "./getNearestChartPoint";

/**
 * The datum whose category is nearest the touch along the category axis:
 * x on a vertical chart, y on a horizontal one. See `findClosestCategory`.
 */
export const getClosestDatumIndex = ({
  orientation,
  categoryPositions,
  categoryOrder,
  touchX,
  touchY,
}: {
  orientation: CartesianChartOrientation;
  categoryPositions: readonly number[];
  /** Whether the positions are sorted (`tData.categoryOrder`). */
  categoryOrder?: PositionOrder;
  touchX: number;
  touchY: number;
}) => {
  "worklet";
  return findClosestCategory(
    categoryPositions,
    categoryOrder,
    orientation === "horizontal" ? touchY : touchX,
  );
};
