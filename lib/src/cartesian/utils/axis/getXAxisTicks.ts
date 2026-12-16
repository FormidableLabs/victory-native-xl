import type {
  CategoryLabelFit,
  ChartScale,
  TickGenerator,
} from "../../../types";
import { downsampleTicks } from "../../../utils/tickHelpers";
import { dropCollidingEdgeTicks } from "./fitCategoryTicks";
import { getCategoryStrideIndexes, getCategoryWindowTicks } from "./plotWindow";
import { scaleTicks } from "./tickGenerator";

export const getXAxisTicks = ({
  isNumericalData,
  ix,
  tickCount,
  labelFit,
  tickValues,
  xScale,
  generateTicks = scaleTicks,
  window,
  plot,
}: {
  isNumericalData: boolean;
  ix: unknown[];
  tickCount: number;
  /**
   * A category axis that fits its labels: the category indexes (in
   * `window` when set) that are multiples of its stride, in place of
   * `tickCount`.
   */
  labelFit?: CategoryLabelFit;
  tickValues?: readonly number[];
  xScale: Pick<ChartScale, "copy" | "domain"> & ((value: number) => number);
  generateTicks?: TickGenerator;
  /**
   * The visible window under a static viewport (`getPlotWindow`): ticks are
   * generated over it instead of the full domain. `tickValues` ignore it.
   */
  window?: readonly [number, number];
  /** The plot's x extent; with `window` and `labelFit`, end labels that the
   * axis pushes inside it onto a neighbour are dropped. */
  plot?: readonly [number, number];
}) => {
  if (tickValues) {
    return downsampleTicks(tickValues, tickCount);
  }

  if (!isNumericalData) {
    if (window) {
      const ticks = getCategoryWindowTicks(
        ix.length,
        tickCount,
        window,
        labelFit?.stride,
      );
      if (!labelFit || !plot) return ticks;
      return dropCollidingEdgeTicks(ticks, {
        position: (index) => xScale(index),
        plot,
        labelWidth: labelFit.labelWidth,
        footprint: labelFit.footprint,
      });
    }
    const indexes = ix.map((_, index) => index);
    if (labelFit) return getCategoryStrideIndexes(indexes, labelFit.stride);
    return downsampleTicks(indexes, tickCount);
  }

  return generateTicks(
    xScale,
    window ? [...window] : xScale.domain(),
    tickCount,
  );
};
