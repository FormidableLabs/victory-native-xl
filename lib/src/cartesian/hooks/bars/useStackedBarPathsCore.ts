import * as React from "react";
import { Skia, type Color, type SkPath } from "react-native-skia";
import { type RoundedCorners } from "../../../utils/createRoundedRectPath";
import {
  addBarShape,
  recordFixedShapes,
} from "../../utils/marks/fixedGeometry";
import type {
  ChartBounds,
  CustomizablePathProps,
  PointsArray,
} from "../../../types";
import {
  useCartesianChartContext,
  useCartesianYScales,
} from "../../contexts/CartesianChartContext";
import { getYScaleOfLayers } from "../../utils/data/pointYAxis";
import { useCategoryBandStep } from "../../contexts/CategoryBandContext";
import { useStableValue } from "../../../hooks/useStableValue";
import {
  getStackedBarSegments,
  type StackedBarSegment,
} from "../../utils/bars/getStackedBarSegments";
import { getVerticalStackedBarRect } from "../../utils/bars/getVerticalStackedBarRect";
import { getHorizontalStackedBarRect } from "../../utils/bars/getHorizontalStackedBarRect";
import { getBarValueEndSign } from "../../utils/bars/getBarValueEnd";
import { getBarThickness } from "../../utils/bars/getBarThickness";
import type { BarValueAxis } from "./useBarPathCore";

/** What `barOptions` returns, in either orientation. */
type StackedBarCoreOptions = CustomizablePathProps & {
  roundedCorners?: RoundedCorners;
  children?: React.ReactNode;
};

/** One segment's path, in either orientation. */
type StackedBarCorePath = {
  path: SkPath;
  key: string;
  color?: Color;
} & CustomizablePathProps & {
    children?: React.ReactNode;
  };

const DEFAULT_COLORS = ["red", "orange", "blue", "green", "blue", "purple"];

const DEFAULT_BAR_OPTIONS = () => ({});

export type StackedBarPathsCoreOptions<Context> = {
  valueAxis: BarValueAxis;
  /**
   * The `barOptions` argument for a segment; a module-level function, so
   * the paths memo keeps its inputs.
   */
  getOptionsContext: (segment: StackedBarSegment) => Context;
  points: PointsArray[];
  chartBounds: ChartBounds;
  innerPadding?: number;
  barWidth?: number;
  barCount?: number;
  colors?: Color[];
  barOptions?: (options: Context) => StackedBarCoreOptions;
};

/**
 * The stacked paths of `StackedBar` or `HorizontalStackedBar`, with the bar
 * width and the value scale, for the component's hit shapes.
 * `useStackedBarPaths` and `useHorizontalStackedBarPaths` are the public
 * forms.
 */
export const useStackedBarPathsCore = <Context>({
  valueAxis,
  getOptionsContext,
  points,
  chartBounds,
  innerPadding = 0.25,
  barWidth: customBarWidth,
  barCount,
  barOptions = DEFAULT_BAR_OPTIONS,
  colors: colorsProp = DEFAULT_COLORS,
}: StackedBarPathsCoreOptions<Context>) => {
  const vertical = valueAxis === "y";
  // `points` is used as given: a caller that slices its series while
  // rendering passes new ones on every render, React's retry included, so
  // no state can hold them. `StackedBarCore` keeps their identity. The
  // colors, usually an inline literal, are compared by value.
  const colors = useStableValue(colorsProp);
  const { xScale } = useCartesianChartContext();
  // A vertical stack measures from the y axis of its first series with points.
  const yScales = useCartesianYScales();
  const valueScale = vertical ? getYScaleOfLayers(points, yScales) : xScale;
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

  const paths = React.useMemo(() => {
    const bars: StackedBarCorePath[] = [];
    const segments = getStackedBarSegments(points);

    segments.forEach((segment) => {
      const rect =
        valueAxis === "y"
          ? getVerticalStackedBarRect({
              segment,
              yScale: valueScale,
              barWidth,
            })
          : getHorizontalStackedBarRect({
              segment,
              xScale: valueScale,
              barWidth,
            });
      if (!rect) return;

      const options = barOptions(getOptionsContext(segment));
      const { roundedCorners, color, ...ops } = options;

      const builder = Skia.PathBuilder.Make();
      const data: number[] = [];
      // The end away from the segment's stack start is the rounded one,
      // in pixels, so an inverted value axis rounds it too.
      const sign = roundedCorners
        ? getBarValueEndSign({
            value: segment.endValue,
            valuePx: valueScale(segment.endValue),
            base: segment.startValue,
            basePx: valueScale(segment.startValue),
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

      bars.push({
        path: recordFixedShapes(builder.build(), {
          kind: "bar",
          orientation: valueAxis === "y" ? "vertical" : "horizontal",
          data,
        }),
        key: `${segment.seriesIndex}-${segment.datumIndex}`,
        color: color ?? colors[segment.seriesIndex],
        ...ops,
      });
    });

    return bars;
  }, [
    barOptions,
    barWidth,
    colors,
    getOptionsContext,
    points,
    valueAxis,
    valueScale,
  ]);

  return { paths, barWidth, valueScale };
};
