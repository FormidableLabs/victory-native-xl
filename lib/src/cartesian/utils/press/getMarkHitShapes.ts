import type { CartesianChartOrientation, PointsArray } from "../../../types";
import type { ChartHitShape } from "./getChartShapeTapHit";
import type { CandlestickGeometry } from "../marks/getCandlestickGeometry";
import { getHorizontalBarGroupRect } from "../bars/getHorizontalBarGroupRect";
import { getHorizontalBarRect } from "../bars/getHorizontalBarRect";
import { getHorizontalStackedBarRect } from "../bars/getHorizontalStackedBarRect";
import { getRangeBarBasePx } from "../bars/getRangeBarBasePx";
import { getStackedBarSegments } from "../bars/getStackedBarSegments";
import { getVerticalBarGroupRect } from "../bars/getVerticalBarGroupRect";
import { getVerticalBarRect } from "../bars/getVerticalBarRect";
import { getVerticalStackedBarRect } from "../bars/getVerticalStackedBarRect";
import { getPointDatum } from "../data/pointDatum";

type Point = PointsArray[number];
type BarRect = { x: number; y: number; width: number; height: number };

// The anchor is the source point's category-axis position; the
// rect helpers return null unless it is finite.
const toHitShape = (
  rect: BarRect,
  point: Point,
  orientation: CartesianChartOrientation,
): ChartHitShape => ({
  kind: "rect",
  anchor:
    orientation === "horizontal"
      ? typeof point.y === "number"
        ? point.y
        : NaN
      : point.x,
  datum: getPointDatum(point),
  x: rect.x,
  y: rect.y,
  w: rect.width,
  h: rect.height,
});

/** `Bar` and `HorizontalBar`: one rect per drawn point, as the path. */
export const getBarHitShapes = ({
  points,
  lowerPoints,
  basePx,
  barWidth,
  orientation,
}: {
  /** The drawn points (after `minBarLength`). */
  points: PointsArray;
  lowerPoints?: PointsArray;
  basePx: number;
  barWidth: number;
  orientation: CartesianChartOrientation;
}) => {
  const horizontal = orientation === "horizontal";
  const shapes: ChartHitShape[] = [];
  points.forEach((point, i) => {
    let base = basePx;
    if (lowerPoints) {
      const lower = getRangeBarBasePx(lowerPoints[i], horizontal ? "x" : "y");
      if (lower === null) return;
      base = lower;
    }
    const rect = horizontal
      ? getHorizontalBarRect(point, base, barWidth)
      : getVerticalBarRect(point, base, barWidth);
    if (rect) shapes.push(toHitShape(rect, point, orientation));
  });
  return shapes;
};

/** `BarGroup` and `HorizontalBarGroup`: one rect per member, as the paths. */
export const getBarGroupHitShapes = ({
  points,
  basePx,
  barWidth,
  groupWidth,
  gapWidth,
  orientation,
}: {
  /** The drawn points per member (after `minBarLength`). */
  points: PointsArray[];
  /** Each member's baseline pixel. */
  basePx: readonly number[];
  barWidth: number;
  groupWidth: number;
  gapWidth: number;
  orientation: CartesianChartOrientation;
}) =>
  points.flatMap((pointSet, barIndex) => {
    const base = basePx[barIndex];
    if (base === undefined) return [];
    return pointSet.flatMap((point) => {
      const layout = { point, barWidth, groupWidth, gapWidth, barIndex };
      const rect =
        orientation === "horizontal"
          ? getHorizontalBarGroupRect({ ...layout, baselineX: base })
          : getVerticalBarGroupRect({ ...layout, baselineY: base });
      return rect ? [toHitShape(rect, point, orientation)] : [];
    });
  });

/** `StackedBar` and `HorizontalStackedBar`: one rect per segment. */
export const getStackedBarHitShapes = ({
  points,
  scale,
  barWidth,
  orientation,
}: {
  points: PointsArray[];
  /** The value-axis scale. */
  scale: (value: number) => number;
  barWidth: number;
  orientation: CartesianChartOrientation;
}) =>
  getStackedBarSegments(points).flatMap((segment) => {
    const rect =
      orientation === "horizontal"
        ? getHorizontalStackedBarRect({ segment, xScale: scale, barWidth })
        : getVerticalStackedBarRect({ segment, yScale: scale, barWidth });
    return rect
      ? [{ ...toHitShape(rect, segment.point, orientation), stacked: true }]
      : [];
  });

/**
 * `Scatter`: a circle of the point's radius for every point shape (a tap
 * in a square's corner can miss with `maxDistance` 0).
 */
export const getScatterHitShapes = ({
  points,
  radius,
  orientation,
}: {
  points: PointsArray;
  radius: number | ((point: Point) => number);
  orientation: CartesianChartOrientation;
}) => {
  const shapes: ChartHitShape[] = [];
  points.forEach((point) => {
    const { x, y } = point;
    if (typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) {
      return;
    }
    shapes.push({
      kind: "circle",
      anchor: orientation === "horizontal" ? y : x,
      datum: getPointDatum(point),
      cx: x,
      cy: y,
      r: typeof radius === "function" ? radius(point) : radius,
    });
  });
  return shapes;
};

/** `Candlestick`: one box around each candle's body and wick. */
export const getCandlestickHitShapes = (
  geometry: readonly CandlestickGeometry[],
): ChartHitShape[] =>
  geometry.map(({ x, datumIndex, body, wick }) => {
    const left = Math.min(body.x, wick.x);
    const right = Math.max(body.x + body.width, wick.x);
    const top = Math.min(body.y, wick.y1, wick.y2);
    const bottom = Math.max(body.y + body.height, wick.y1, wick.y2);
    return {
      kind: "rect",
      anchor: x,
      datum: datumIndex,
      x: left,
      y: top,
      w: right - left,
      h: bottom - top,
    };
  });
