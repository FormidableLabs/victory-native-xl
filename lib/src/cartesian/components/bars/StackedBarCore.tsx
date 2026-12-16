import * as React from "react";
import { type Color } from "react-native-skia";
import type { ChartBounds, PointsArray } from "../../../types";
import { MarkPath } from "../MarkPath";
import { type PathAnimationConfig } from "../../../shared/animation/useAnimatedPath";
import {
  type StackedBarPathsCoreOptions,
  useStackedBarPathsCore,
} from "../../hooks/bars/useStackedBarPathsCore";
import { useMarkHitShapeRegistry } from "../../hooks/useMarkHitShapeRegistry";
import { useCartesianChartContext } from "../../contexts/CartesianChartContext";
import { useCartesianHitShapes } from "../../contexts/CartesianHitShapeContext";
import { getStackedBarHitShapes } from "../../utils/press/getMarkHitShapes";
import { isSameElements, useStableValue } from "../../../hooks/useStableValue";

/** The props `StackedBar` and `HorizontalStackedBar` share. */
export type StackedBarProps<BarOptionsFn> = {
  points: PointsArray[];
  chartBounds: ChartBounds;
  innerPadding?: number;
  animate?: PathAnimationConfig;
  barWidth?: number;
  barCount?: number;
  colors?: Color[];
  barOptions?: BarOptionsFn;
};

/**
 * `StackedBar` (value axis `"y"`) or `HorizontalStackedBar` (value axis
 * `"x"`). A horizontal stack outside a horizontal chart warns and draws
 * nothing.
 */
export const StackedBarCore = <Context,>({
  valueAxis,
  getOptionsContext,
  points,
  chartBounds,
  animate,
  innerPadding = 0.25,
  barWidth,
  barCount,
  barOptions,
  colors,
}: StackedBarProps<StackedBarPathsCoreOptions<Context>["barOptions"]> &
  Pick<
    StackedBarPathsCoreOptions<Context>,
    "valueAxis" | "getOptionsContext"
  >) => {
  const orientation = valueAxis === "y" ? "vertical" : "horizontal";
  const chart = useCartesianChartContext();
  // Usually an inline list of the chart's series: compared series by series
  // so the paths are not rebuilt on every render. React retries a render
  // with the same props, so a changed list is stored in one retry.
  const stablePoints = useStableValue(points, isSameElements);
  const {
    paths,
    barWidth: bw,
    valueScale,
  } = useStackedBarPathsCore({
    valueAxis,
    getOptionsContext,
    points: stablePoints,
    chartBounds,
    innerPadding,
    barWidth,
    barCount,
    barOptions,
    colors,
  });

  const hitShapeRegistry = useMarkHitShapeRegistry(orientation);
  const hitShapes = React.useMemo(
    () =>
      hitShapeRegistry
        ? getStackedBarHitShapes({
            points: stablePoints,
            scale: valueScale,
            barWidth: bw,
            orientation,
          })
        : null,
    [bw, hitShapeRegistry, orientation, stablePoints, valueScale],
  );
  useCartesianHitShapes(hitShapeRegistry, hitShapes);

  if (valueAxis === "x" && chart.orientation !== "horizontal") {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        'HorizontalStackedBar must be rendered inside a CartesianChart with orientation="horizontal".',
      );
    }
    return null;
  }

  return (
    <>
      {paths.map((p) => {
        return React.createElement(MarkPath, {
          ...p,
          style: "fill",
          animate,
        });
      })}
    </>
  );
};
