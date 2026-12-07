import type { PointsArray } from "../../../types";

/**
 * The value-axis pixel of a range bar's lower end, or null when the datum
 * draws no bar (no lower point, or a null or unplaceable lower value). The
 * value pixel is `y` on vertical charts and `x` on horizontal ones.
 */
export const getRangeBarBasePx = (
  lower: PointsArray[number] | undefined,
  valueAxis: "x" | "y",
): number | null => {
  if (!lower || typeof lower.yValue !== "number") return null;
  const px = valueAxis === "y" ? lower.y : lower.x;
  return typeof px === "number" && Number.isFinite(px) ? px : null;
};
