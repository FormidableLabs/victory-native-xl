import * as React from "react";
import { Skia } from "react-native-skia";
import type { ChartBounds, PointsArray } from "../../../types";
import { type RoundedCorners } from "../../../utils/createRoundedRectPath";
import {
  addBarShape,
  recordFixedShapes,
} from "../../utils/marks/fixedGeometry";
import {
  useCartesianChartContext,
  useCartesianYScales,
} from "../../contexts/CartesianChartContext";
import { getYScaleOfPoints } from "../../utils/data/pointYAxis";
import { useCategoryBandStep } from "../../contexts/CategoryBandContext";
import { useStableValue } from "../../../hooks/useStableValue";
import { getBarBaselinePx } from "../../utils/bars/getBarBaselinePx";
import {
  getBarBaseValue,
  getBarValueEndSign,
} from "../../utils/bars/getBarValueEnd";
import {
  getLargerValueDirection,
  getMinLengthBarPoints,
} from "../../utils/bars/getMinLengthBarPoints";
import { getBarGroupDimensionsForAxis } from "../../utils/bars/getBarGroupDimensionsForAxis";
import { getVerticalBarGroupRect } from "../../utils/bars/getVerticalBarGroupRect";
import { getHorizontalBarGroupRect } from "../../utils/bars/getHorizontalBarGroupRect";
import type { BarValueAxis } from "./useBarPathCore";

type BarGroupPathsCoreOptions = {
  valueAxis: BarValueAxis;
  points: PointsArray[];
  chartBounds: ChartBounds;
  betweenGroupPadding?: number;
  withinGroupPadding?: number;
  roundedCorners?: RoundedCorners;
  customBarWidth?: number;
  barCount?: number;
  /** Value-axis data units; 0 when unset. */
  baseline?: number;
  /** Pixels; bars shorter than this are drawn this long. 0 when unset. */
  minBarLength?: number;
};

/**
 * The paths of `BarGroup` or `HorizontalBarGroup`, with each child's
 * baseline pixel, which its labels and hit shapes need. `useBarGroupPaths` and `useHorizontalBarGroupPaths`
 * are the public forms.
 */
export const useBarGroupPathsCore = ({
  valueAxis,
  points,
  chartBounds,
  betweenGroupPadding = 0,
  withinGroupPadding = 0,
  roundedCorners: roundedCornersProp,
  customBarWidth,
  barCount,
  baseline = 0,
  minBarLength = 0,
}: BarGroupPathsCoreOptions) => {
  const vertical = valueAxis === "y";
  // `points` is used as given: a caller that slices its series while
  // rendering passes new ones on every render, React's retry included, so
  // no state can hold them. `BarGroupCore` keeps their identity. The
  // rounded corners, usually an inline literal, are compared by value.
  const roundedCorners = useStableValue(roundedCornersProp);
  const numGroups = points[0]?.length || 0;

  const { xScale } = useCartesianChartContext();
  const yScales = useCartesianYScales();

  const bandStep = useCategoryBandStep();
  const { barWidth, groupWidth, gapWidth } = getBarGroupDimensionsForAxis({
    axisStart: vertical ? chartBounds.left : chartBounds.top,
    axisEnd: vertical ? chartBounds.right : chartBounds.bottom,
    betweenGroupPadding,
    withinGroupPadding,
    groupCount: numGroups,
    barsPerGroup: points.length,
    customBarWidth,
    barCount,
    bandStep,
  });

  // Each child measures from its own value scale: on a vertical chart, the
  // y axis its points are on.
  const plotStart = vertical ? chartBounds.top : chartBounds.left;
  const plotEnd = vertical ? chartBounds.bottom : chartBounds.right;
  const bases = React.useMemo(
    () =>
      points.map((pointSet) => {
        const scale = vertical ? getYScaleOfPoints(pointSet, yScales) : xScale;
        const defaultDirection = vertical ? -1 : 1;
        return {
          px: getBarBaselinePx(
            scale,
            [plotStart, plotEnd],
            vertical ? "end" : "start",
            baseline,
          ),
          value: getBarBaseValue(scale, baseline),
          largerDirection:
            minBarLength > 0
              ? getLargerValueDirection(scale, defaultDirection)
              : defaultDirection,
        };
      }),
    [
      baseline,
      minBarLength,
      plotEnd,
      plotStart,
      points,
      vertical,
      xScale,
      yScales,
    ],
  );
  const baselinePx = React.useMemo(() => bases.map(({ px }) => px), [bases]);

  // The points as drawn: the same arrays unless `minBarLength` moves a
  // value end. Labels read them, so they sit on the drawn end.
  const drawnPoints = React.useMemo(
    () =>
      points.map((pointSet, i) => {
        const base = bases[i];
        if (base === undefined) return pointSet;
        return getMinLengthBarPoints({
          points: pointSet,
          baseline: base.value,
          baselinePx: base.px,
          valueAxis,
          minLength: minBarLength,
          largerDirection: base.largerDirection,
        });
      }),
    [bases, minBarLength, points, valueAxis],
  );

  const paths = React.useMemo(() => {
    return bases.map(({ px: basePx, value: baseValue }, i) => {
      const builder = Skia.PathBuilder.Make();
      const data: number[] = [];
      drawnPoints[i]?.forEach((point) => {
        const rect =
          valueAxis === "y"
            ? getVerticalBarGroupRect({
                point,
                baselineY: basePx,
                barWidth,
                groupWidth,
                gapWidth,
                barIndex: i,
              })
            : getHorizontalBarGroupRect({
                point,
                baselineX: basePx,
                barWidth,
                groupWidth,
                gapWidth,
                barIndex: i,
              });
        if (!rect) return;

        // The end away from the baseline is the rounded one.
        const sign = roundedCorners
          ? getBarValueEndSign({
              value: Number(point.yValue),
              valuePx: valueAxis === "y" ? Number(point.y) : point.x,
              base: baseValue,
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
    });
  }, [
    barWidth,
    bases,
    drawnPoints,
    gapWidth,
    groupWidth,
    roundedCorners,
    valueAxis,
  ]);

  return { barWidth, groupWidth, gapWidth, paths, baselinePx, drawnPoints };
};
