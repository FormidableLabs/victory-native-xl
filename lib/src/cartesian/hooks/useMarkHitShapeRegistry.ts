import type { CartesianChartOrientation } from "../../types";
import { useOptionalCartesianChartContext } from "../contexts/CartesianChartContext";
import { useCartesianHitShapeRegistryContext } from "../contexts/CartesianHitShapeContext";

/**
 * The registry a mark drawn for charts of `orientation` registers its
 * shapes with: `undefined` unless the chart's taps read shapes and the
 * chart has that orientation, since the anchors lie on the category axis.
 * Outside a chart it is `undefined` too: the mark registers nothing.
 */
export const useMarkHitShapeRegistry = (
  orientation: CartesianChartOrientation,
) => {
  const registry = useCartesianHitShapeRegistryContext();
  const chart = useOptionalCartesianChartContext();
  return chart?.orientation === orientation ? registry : undefined;
};
