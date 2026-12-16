import * as React from "react";
import type {
  ChartBounds,
  CustomizablePathProps,
  PointsArray,
} from "../../../types";
import { MarkPath } from "../MarkPath";
import { type PathAnimationConfig } from "../../../shared/animation/useAnimatedPath";
import {
  type BarValueAxis,
  useBarPathCore,
} from "../../hooks/bars/useBarPathCore";
import { useMarkHitShapeRegistry } from "../../hooks/useMarkHitShapeRegistry";
import { useCartesianChartContext } from "../../contexts/CartesianChartContext";
import { useCartesianHitShapes } from "../../contexts/CartesianHitShapeContext";
import { getBarHitShapes } from "../../utils/press/getMarkHitShapes";
import type { RoundedCorners } from "../../../utils/createRoundedRectPath";
import { BarGraphLabels, type BarLabelConfig } from "../BarGraphLabels";

/** The props `Bar` and `HorizontalBar` share. */
export type BarProps = {
  points: PointsArray;
  chartBounds: ChartBounds;
  innerPadding?: number;
  animate?: PathAnimationConfig;
  roundedCorners?: RoundedCorners;
  barWidth?: number;
  barCount?: number;
  labels?: BarLabelConfig;
  /**
   * Where bars start along the value axis, in data units. Defaults to 0.
   * A baseline the value scale cannot place (0 on a log axis) starts the
   * bars at the plot edge on the domain-minimum side.
   */
  baseline?: number;
  /**
   * Range bars: each bar's lower end, paired with `points` by index (for
   * example `points.low`). Each bar spans its two values, in either order,
   * and `baseline` is ignored. A null on either side draws no bar.
   */
  lowerPoints?: PointsArray;
  /**
   * The shortest a bar is drawn, in pixels (default 0). A shorter bar,
   * including a zero, is drawn this long from its base toward its value's
   * side; a zero goes toward larger values. Null values draw nothing.
   */
  minBarLength?: number;
} & CustomizablePathProps;

/**
 * `Bar` (value axis `"y"`) or `HorizontalBar` (value axis `"x"`). A
 * horizontal bar outside a horizontal chart warns and draws nothing.
 */
export const BarCore = ({
  valueAxis,
  points,
  chartBounds,
  animate,
  innerPadding = 0.25,
  roundedCorners,
  barWidth,
  barCount,
  labels,
  baseline,
  lowerPoints,
  minBarLength,
  ...ops
}: BarProps & { valueAxis: BarValueAxis }) => {
  const orientation = valueAxis === "y" ? "vertical" : "horizontal";
  const chart = useCartesianChartContext();
  const {
    path,
    barWidth: bw,
    baselinePx,
    drawnPoints,
  } = useBarPathCore({
    valueAxis,
    points,
    chartBounds,
    innerPadding,
    roundedCorners,
    customBarWidth: barWidth,
    barCount,
    baseline,
    lowerPoints,
    minBarLength,
  });

  const hitShapeRegistry = useMarkHitShapeRegistry(orientation);
  const hitShapes = React.useMemo(
    () =>
      hitShapeRegistry
        ? getBarHitShapes({
            points: drawnPoints,
            lowerPoints,
            basePx: baselinePx,
            barWidth: bw,
            orientation,
          })
        : null,
    [baselinePx, bw, drawnPoints, hitShapeRegistry, lowerPoints, orientation],
  );
  useCartesianHitShapes(hitShapeRegistry, hitShapes);

  if (valueAxis === "x" && chart.orientation !== "horizontal") {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        'HorizontalBar must be rendered inside a CartesianChart with orientation="horizontal".',
      );
    }
    return null;
  }

  return (
    <>
      <MarkPath style="fill" path={path} animate={animate} {...ops} />
      {labels && (
        <BarGraphLabels
          points={drawnPoints}
          chartBounds={chartBounds}
          barWidth={barWidth ?? bw}
          options={labels}
          lowerPoints={lowerPoints}
          baselinePx={baselinePx}
        />
      )}
    </>
  );
};
