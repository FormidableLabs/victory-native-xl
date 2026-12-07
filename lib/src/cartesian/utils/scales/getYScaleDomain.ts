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
  const singleValueYScaleDomain: [number, number] =
    yAxisScale === "log" ? [yMax * 10, yMin / 10] : [yMax + 1, yMin - 1];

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
