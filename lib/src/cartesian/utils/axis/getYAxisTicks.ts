import type { ChartScale } from "../../../types";
import { normalizeYAxisTicks } from "../../../utils/normalizeYAxisTicks";
import { downsampleTicks } from "../../../utils/tickHelpers";
import { getCoveredTicks } from "./axisTransform";
import { getPlotWindow } from "./plotWindow";
import { scaleTicks } from "./tickGenerator";

/**
 * A y axis's generated ticks, thinned as `scaleTicks` does: over the window
 * the plot shows when `plot` (the plot's pixel range) is given, which a
 * static viewport on y does, else over the scale's domain.
 */
export const getYScaleTicks = (
  scale: ChartScale,
  tickCount: number,
  plot?: readonly [number, number],
): number[] => {
  const window = plot && getPlotWindow(scale, plot);
  return scaleTicks(scale, window ?? scale.domain(), tickCount);
};

/**
 * The ticks a y axis would draw by itself: its `tickValues`, thinned to
 * `tickCount`, or ticks generated from its scale. With rescaling on they
 * come from the scale rescaled by the transform; under a transformState
 * they also cover the plot past the visible domain, so the axis can follow
 * a pan on the UI thread. `plot` is the plot's pixel range under a static
 * viewport on y: ticks come from the window the plot shows.
 */
export const getOwnYTicks = ({
  tickValues,
  tickCount,
  enableRescaling,
  transformed,
  scale,
  rescaled,
  plot,
}: {
  tickValues?: readonly number[];
  tickCount: number;
  enableRescaling?: boolean;
  /** The chart has a transformState. */
  transformed: boolean;
  scale: ChartScale;
  rescaled: ChartScale;
  plot?: readonly [number, number];
}): readonly number[] =>
  tickValues
    ? downsampleTicks(tickValues, tickCount)
    : enableRescaling
      ? transformed
        ? getCoveredTicks(rescaled, tickCount, undefined, plot)
        : getYScaleTicks(rescaled, tickCount, plot)
      : getYScaleTicks(scale, tickCount, plot);

/**
 * The ticks a y axis draws, used both to reserve its label column and to
 * draw it. The first axis, and any axis with `tickValues`, draws its own
 * ticks (`ownTicks`). Any other axis draws the first axis's ticks moved onto
 * its own scale, so both axes share grid lines. `tickCount: 0` draws none on
 * any axis.
 */
export const getYAxisTicks = ({
  index,
  tickValues,
  tickCount,
  ownTicks,
  scale,
  primary,
}: {
  index: number;
  tickValues?: readonly number[];
  tickCount: number;
  ownTicks: readonly number[];
  scale: ChartScale;
  primary?: { ticks: readonly number[]; scale: ChartScale };
}): readonly number[] => {
  if (index === 0 || tickValues || !primary) return ownTicks;
  if (!(tickCount > 0)) return [];
  return normalizeYAxisTicks(primary.ticks, primary.scale, scale);
};
