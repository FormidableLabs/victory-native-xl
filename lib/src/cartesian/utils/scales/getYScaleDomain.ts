import type { AxisScaleType } from "../../../types";

export const getYScaleDomain = ({
  yMin,
  yMax,
  yAxisScale = "linear",
}: {
  yMin: number;
  yMax: number;
  yAxisScale?: AxisScaleType;
}): [number, number] => {
  const fallbackYScaleDomain: [number, number] =
    yAxisScale === "log" ? [10, 1] : [1, -1];
  // Larger value first, as canvas y grows downward; a log axis spans a
  // decade either side of the value, with its sign.
  const singleValueYScaleDomain: [number, number] =
    yAxisScale === "log"
      ? [Math.max(yMax * 10, yMax / 10), Math.min(yMin * 10, yMin / 10)]
      : [yMax + 1, yMin - 1];

  if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) {
    return fallbackYScaleDomain;
  }

  // A log scale places a domain whose bounds share a sign.
  const isLogPlaceable = (yMin > 0 && yMax > 0) || (yMin < 0 && yMax < 0);
  if (yAxisScale === "log" && !isLogPlaceable) {
    return fallbackYScaleDomain;
  }

  if (yMax === yMin) {
    return singleValueYScaleDomain;
  }

  return [yMax, yMin];
};
