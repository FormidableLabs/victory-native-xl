import type { ChartScale } from "../types";

/**
 * A secondary y scale's values at the primary y scale's ticks, so that the
 * ticks on both sides of the chart are drawn on the same lines. `invert`
 * adds float noise (5.6 → 5.6000000000000005) that a formatter prints, so
 * each value keeps 12 significant digits, and a value within 1e-12 of the
 * domain span from 0 is 0.
 */
export const normalizeYAxisTicks = (
  primaryTicks: readonly number[],
  primaryYScale: ChartScale,
  yScale: ChartScale,
) => {
  const [start = 0, end = 0] = yScale.domain();
  const zero = Math.abs(end - start) * 1e-12;
  return primaryTicks.map((tick) => {
    const value = yScale.invert(primaryYScale(tick));
    return Math.abs(value) <= zero ? 0 : Number(value.toPrecision(12));
  });
};
