import type { AxisScaleType } from "../../../types";
import { getSingleValueLogDomain } from "./makeScale";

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
  if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) {
    return fallbackYScaleDomain;
  }

  // A log scale places a domain whose bounds share a sign.
  const isLogPlaceable = (yMin > 0 && yMax > 0) || (yMin < 0 && yMax < 0);
  if (yAxisScale === "log" && !isLogPlaceable) {
    return fallbackYScaleDomain;
  }

  if (yMax === yMin) {
    // Larger value first, as canvas y grows downward.
    if (yAxisScale !== "log") return [yMax + 1, yMin - 1];
    const domain = getSingleValueLogDomain(yMax);
    return domain ? [domain[1], domain[0]] : fallbackYScaleDomain;
  }

  return [yMax, yMin];
};
