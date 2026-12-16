import * as React from "react";
import type {
  CategoryLabelFit,
  ChartBounds,
  ChartScale,
  InputFields,
  NumericalFields,
} from "../../types";
import type { useBuildChartAxis } from "../hooks/useBuildChartAxis";
import type { useCartesianChartData } from "../hooks/useCartesianChartData";
import type { createSafeZoomTransform } from "../utils/scales/createSafeZoomTransform";
import { getOwnYTicks, getYAxisTicks } from "../utils/axis/getYAxisTicks";
import { getPlotWindow } from "../utils/axis/plotWindow";
import { getXTickGenerator } from "../utils/axis/tickGenerator";
import { CategoryYAxis } from "./CategoryYAxis";
import { Frame } from "./Frame";
import { XAxis } from "./XAxis";
import { YAxis } from "./YAxis";

type ChartData<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
> = ReturnType<typeof useCartesianChartData<RawData, XK, YK>>;

/**
 * A Cartesian chart's y axes, x axis and frame, drawn with the scales
 * rescaled by the transform the chart rendered for.
 */
export function CartesianAxes<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
>({
  hasMeasuredLayoutSize,
  hasAxisOptions,
  hasXAxis,
  xTickCount,
  xLabelFit,
  hasYAxis,
  hasFrame,
  normalizedAxisProps,
  yAxes,
  orientation,
  transformed,
  xScale,
  primaryYScale,
  rescaledPrimaryYScale,
  zoomX,
  zoomY,
  ix,
  isDateColumn,
  isNumericalData,
  xScaleType,
  viewportMs,
  chartBounds,
}: {
  hasMeasuredLayoutSize: boolean;
  /** The chart has `axisOptions`. */
  hasAxisOptions: boolean;
  /** The chart has an `xAxis` prop. */
  hasXAxis: boolean;
  /** The x tick count to draw with (fitted for category labels). */
  xTickCount: number;
  /** How a category x axis that fits its labels picks them. */
  xLabelFit: CategoryLabelFit | undefined;
  /** The chart has a `yAxis` prop with at least one axis. */
  hasYAxis: boolean;
  /** The chart has a `frame` prop. */
  hasFrame: boolean;
  normalizedAxisProps: ReturnType<typeof useBuildChartAxis<RawData, XK, YK>>;
  yAxes: ChartData<RawData, XK, YK>["yAxes"];
  orientation: "vertical" | "horizontal";
  /** The chart has a transformState. */
  transformed: boolean;
  xScale: ChartScale;
  primaryYScale: ChartScale;
  rescaledPrimaryYScale: ChartScale;
  zoomX: ReturnType<typeof createSafeZoomTransform>;
  zoomY: ReturnType<typeof createSafeZoomTransform>;
  ix: ChartData<RawData, XK, YK>["_tData"]["ix"];
  isDateColumn: boolean;
  isNumericalData: boolean;
  xScaleType: ChartData<RawData, XK, YK>["xScaleType"];
  viewportMs: ChartData<RawData, XK, YK>["viewportMs"];
  chartBounds: ChartBounds;
}) {
  // The plot's y range when a static viewport is on y (vertical only; the
  // horizontal category ticks come from the transform).
  const yViewportPlot =
    viewportMs?.y !== undefined
      ? ([chartBounds.top, chartBounds.bottom] as const)
      : undefined;
  const YAxisComponents =
    hasMeasuredLayoutSize && (hasAxisOptions || hasYAxis)
      ? normalizedAxisProps.yAxes?.map((axis, index) => {
          const yAxis = yAxes[index];

          if (!yAxis) return null;

          if (orientation === "horizontal") {
            return (
              <CategoryYAxis
                key={index}
                {...axis}
                yScale={zoomY.rescaleY(yAxis.yScale)}
                yTicksNormalized={yAxis.yTicksNormalized}
                tickCount={axis.tickCount}
                ix={ix}
                isDateColumn={isDateColumn}
                chartBounds={chartBounds}
                edge={yAxis.edge}
                categoryWindow={
                  yViewportPlot && !axis.tickValues
                    ? getPlotWindow(yAxis.yScale, yViewportPlot)
                    : undefined
                }
              />
            );
          }

          const primaryAxisProps = normalizedAxisProps.yAxes[0];
          if (!primaryAxisProps) return null;
          const rescaled = zoomY.rescaleY(yAxis.yScale);

          const rescaledTicks = getOwnYTicks({
            tickValues: axis.tickValues,
            tickCount: axis.tickCount,
            enableRescaling: axis.enableRescaling,
            transformed,
            scale: yAxis.yScale,
            rescaled,
            plot: yViewportPlot,
          });
          const primaryTicksRescaled = getOwnYTicks({
            tickValues: primaryAxisProps.tickValues,
            tickCount: primaryAxisProps.tickCount,
            enableRescaling: primaryAxisProps.enableRescaling,
            transformed,
            scale: primaryYScale,
            rescaled: rescaledPrimaryYScale,
            plot: yViewportPlot,
          });

          return (
            <YAxis<RawData, YK>
              key={index}
              {...axis}
              yScale={rescaled}
              yTicksNormalized={getYAxisTicks({
                index,
                tickValues: axis.tickValues,
                tickCount: axis.tickCount,
                ownTicks: rescaledTicks,
                scale: rescaled,
                primary: {
                  ticks: primaryTicksRescaled,
                  scale: rescaledPrimaryYScale,
                },
              })}
              chartBounds={chartBounds}
              orientation={orientation}
              edge={yAxis.edge}
              staticViewport={yViewportPlot !== undefined}
            />
          );
        })
      : null;

  const XAxisComponents =
    hasMeasuredLayoutSize && (hasAxisOptions || hasXAxis) ? (
      <XAxis<RawData, XK>
        {...normalizedAxisProps.xAxis}
        tickCount={xTickCount}
        labelFit={xLabelFit}
        xScale={xScale}
        ix={ix}
        isDateColumn={orientation === "horizontal" ? false : isDateColumn}
        isNumericalData={orientation === "horizontal" ? true : isNumericalData}
        tickGenerator={getXTickGenerator(xScaleType)}
        windowTicks={viewportMs?.x !== undefined}
        chartBounds={chartBounds}
        orientation={orientation}
        zoom={zoomX}
      />
    ) : null;

  const FrameComponent =
    hasMeasuredLayoutSize && (hasAxisOptions || hasFrame) ? (
      <Frame {...normalizedAxisProps.frame} chartBounds={chartBounds} />
    ) : null;

  return (
    <>
      {YAxisComponents}
      {XAxisComponents}
      {FrameComponent}
    </>
  );
}
