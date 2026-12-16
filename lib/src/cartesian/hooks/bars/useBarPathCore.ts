import * as React from "react";
import { Skia } from "react-native-skia";
import { type RoundedCorners } from "../../../utils/createRoundedRectPath";
import {
  addBarShape,
  recordFixedShapes,
} from "../../utils/marks/fixedGeometry";
import type { ChartBounds, PointsArray } from "../../../types";
import {
  useCartesianChartContext,
  useCartesianYScales,
} from "../../contexts/CartesianChartContext";
import { getYScaleOfPoints } from "../../utils/data/pointYAxis";
import { useCategoryBandStep } from "../../contexts/CategoryBandContext";
import { useStableValue } from "../../../hooks/useStableValue";
import { getBarThickness } from "../../utils/bars/getBarThickness";
import { getVerticalBarRect } from "../../utils/bars/getVerticalBarRect";
import { getHorizontalBarRect } from "../../utils/bars/getHorizontalBarRect";
import { getBarBaselinePx } from "../../utils/bars/getBarBaselinePx";
import {
  getBarBaseValue,
  getBarValueEndSign,
} from "../../utils/bars/getBarValueEnd";
import {
  getLargerValueDirection,
  getMinLengthBarPoints,
} from "../../utils/bars/getMinLengthBarPoints";
import { getRangeBarBasePx } from "../../utils/bars/getRangeBarBasePx";
import { useLowerPointsCheck } from "../useLowerPointsCheck";

/**
 * The axis a bar's value runs along: `"y"` for `Bar` in a vertical chart,
 * `"x"` for `HorizontalBar` in a horizontal one. The bars' thickness runs
 * along the other axis.
 */
export type BarValueAxis = "x" | "y";

type BarPathCoreOptions = {
  valueAxis: BarValueAxis;
  points: PointsArray;
  chartBounds: ChartBounds;
  innerPadding: number;
  roundedCorners?: RoundedCorners;
  customBarWidth?: number;
  barCount?: number;
  /** Value-axis data units; 0 when unset. */
  baseline?: number;
  /** Range bars: each bar's lower end, paired by index; replaces `baseline`. */
  lowerPoints?: PointsArray;
  /** Pixels; bars shorter than this are drawn this long. 0 when unset. */
  minBarLength?: number;
};

/**
 * The path of `Bar` or `HorizontalBar`, with the baseline pixel its labels
 * need. `useBarPath` and `useHorizontalBarPath` are the public forms.
 */
export const useBarPathCore = ({
  valueAxis,
  points,
  chartBounds,
  innerPadding,
  roundedCorners: roundedCornersProp,
  customBarWidth,
  barCount,
  baseline = 0,
  lowerPoints,
  minBarLength = 0,
}: BarPathCoreOptions) => {
  const vertical = valueAxis === "y";
  const { xScale } = useCartesianChartContext();
  // A vertical bar measures from the y axis its points are on.
  const yScales = useCartesianYScales();
  const valueScale = vertical ? getYScaleOfPoints(points, yScales) : xScale;
  // Usually an inline literal: compared by value so the path is not rebuilt
  // on every render.
  const roundedCorners = useStableValue(roundedCornersProp);
  // In band mode the bar takes the band's thickness.
  const bandStep = useCategoryBandStep();
  const barWidth = getBarThickness({
    axisStart: vertical ? chartBounds.left : chartBounds.top,
    axisEnd: vertical ? chartBounds.right : chartBounds.bottom,
    points,
    innerPadding,
    customBarThickness: customBarWidth,
    barCount,
    bandStep,
  });
  const baselinePx = getBarBaselinePx(
    valueScale,
    vertical
      ? [chartBounds.top, chartBounds.bottom]
      : [chartBounds.left, chartBounds.right],
    vertical ? "end" : "start",
    baseline,
  );
  const baseValue = getBarBaseValue(valueScale, baseline);

  useLowerPointsCheck(points, lowerPoints);

  // The points as drawn: the same array unless `minBarLength` moves a value
  // end. Labels read it, so they sit on the drawn end. Larger values lie up
  // (fewer pixels) or right (more pixels) unless the scale is inverted.
  const defaultDirection = vertical ? -1 : 1;
  const largerDirection =
    minBarLength > 0
      ? getLargerValueDirection(valueScale, defaultDirection)
      : defaultDirection;
  const drawnPoints = React.useMemo(
    () =>
      getMinLengthBarPoints({
        points,
        lowerPoints,
        baseline: baseValue,
        baselinePx,
        valueAxis,
        minLength: minBarLength,
        largerDirection,
      }),
    [
      baselinePx,
      baseValue,
      largerDirection,
      lowerPoints,
      minBarLength,
      points,
      valueAxis,
    ],
  );

  const path = React.useMemo(() => {
    const builder = Skia.PathBuilder.Make();
    const data: number[] = [];

    drawnPoints.forEach((point, i) => {
      let basePx = baselinePx;
      let base = baseValue;
      if (lowerPoints) {
        const lower = lowerPoints[i];
        const lowerPx = getRangeBarBasePx(lower, valueAxis);
        if (lower === undefined || lowerPx === null) return;
        basePx = lowerPx;
        base = Number(lower.yValue);
      }
      const rect =
        valueAxis === "y"
          ? getVerticalBarRect(point, basePx, barWidth)
          : getHorizontalBarRect(point, basePx, barWidth);
      if (!rect) return;

      // The end away from the baseline is the rounded one.
      const sign = roundedCorners
        ? getBarValueEndSign({
            value: Number(point.yValue),
            valuePx: valueAxis === "y" ? Number(point.y) : point.x,
            base,
            basePx,
            valueAxis,
          })
        : 0;
      addBarShape(
        builder,
        data,
        rect.x,
        rect.y,
        rect.width,
        rect.height,
        roundedCorners,
        sign,
        valueAxis === "y" ? undefined : "horizontal",
      );
    });

    return recordFixedShapes(builder.build(), {
      kind: "bar",
      orientation: valueAxis === "y" ? "vertical" : "horizontal",
      data,
    });
  }, [
    barWidth,
    baseValue,
    baselinePx,
    drawnPoints,
    lowerPoints,
    roundedCorners,
    valueAxis,
  ]);

  return { path, barWidth, baselinePx, drawnPoints };
};
