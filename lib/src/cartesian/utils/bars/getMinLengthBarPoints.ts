import type { PointsArray } from "../../../types";
import { getRangeBarBasePx } from "./getRangeBarBasePx";
import { getPointDatum, tagPointDatum } from "../data/pointDatum";

type ValueScale = {
  (value: number): number;
  domain: () => unknown[];
};

/**
 * Which way larger values go along the value axis, in pixels: -1 when
 * they go toward smaller pixels (up on a vertical chart), 1 otherwise.
 * `fallback` is used when the scale cannot tell.
 */
export const getLargerValueDirection = (
  scale: ValueScale,
  fallback: 1 | -1,
): 1 | -1 => {
  const domain = scale.domain().map(Number).filter(Number.isFinite);
  if (domain.length < 2) return fallback;
  const delta = scale(Math.max(...domain)) - scale(Math.min(...domain));
  if (!Number.isFinite(delta) || delta === 0) return fallback;
  return delta < 0 ? -1 : 1;
};

/**
 * The value-end pixel of a bar drawn at least `minLength` px long: the
 * value's own pixel when the bar is long enough, otherwise `minLength`
 * from the base toward the value's side of it, in pixels (at the base's
 * own pixel, by the data: a value equal to the base goes toward larger
 * values).
 */
export const getMinLengthValuePx = ({
  value,
  valuePx,
  base,
  basePx,
  minLength,
  largerDirection,
}: {
  value: number;
  valuePx: number;
  base: number;
  basePx: number;
  minLength: number;
  largerDirection: 1 | -1;
}) => {
  if (!Number.isFinite(valuePx) || !Number.isFinite(basePx)) return valuePx;
  if (Math.abs(valuePx - basePx) >= minLength) return valuePx;
  const side =
    valuePx === basePx
      ? (value < base ? -1 : 1) * largerDirection
      : Math.sign(valuePx - basePx);
  return basePx + side * minLength;
};

/**
 * `points` with each value pixel moved so the bar is at least `minLength`
 * px long from its base (`lowerPoints[i]` on range bars, else the
 * baseline). The same array when `minLength` is not positive, so bars
 * without the prop draw exactly as before. The value pixel is `y` on
 * vertical charts and `x` on horizontal ones. A moved point keeps its
 * source point's datum.
 */
export const getMinLengthBarPoints = ({
  points,
  lowerPoints,
  baseline,
  baselinePx,
  valueAxis,
  minLength,
  largerDirection,
}: {
  points: PointsArray;
  lowerPoints?: PointsArray;
  /** The base's data value (`getBarBaseValue`). */
  baseline: number;
  baselinePx: number;
  valueAxis: "x" | "y";
  minLength: number;
  largerDirection: 1 | -1;
}): PointsArray => {
  if (!(minLength > 0)) return points;
  return points.map((point, i) => {
    const valuePx = valueAxis === "y" ? point.y : point.x;
    if (typeof point.yValue !== "number" || typeof valuePx !== "number") {
      return point;
    }
    let base = baseline;
    let basePx = baselinePx;
    if (lowerPoints) {
      const lower = lowerPoints[i];
      const lowerPx = getRangeBarBasePx(lower, valueAxis);
      if (lower === undefined || lowerPx === null) return point;
      base = Number(lower.yValue);
      basePx = lowerPx;
    }
    const drawnPx = getMinLengthValuePx({
      value: point.yValue,
      valuePx,
      base,
      basePx,
      minLength,
      largerDirection,
    });
    if (drawnPx === valuePx) return point;
    const drawn =
      valueAxis === "y" ? { ...point, y: drawnPx } : { ...point, x: drawnPx };
    const datum = getPointDatum(point);
    return datum === undefined ? drawn : tagPointDatum(drawn, datum);
  });
};
