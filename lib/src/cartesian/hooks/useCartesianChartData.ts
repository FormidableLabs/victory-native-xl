import * as React from "react";
import type {
  AxisScales,
  ChartScaleFactory,
  InputFields,
  NumericalFields,
  SidedNumber,
  ViewportInput,
  XAxisScaleType,
} from "../../types";
import { isSamePlainValue, useStableValue } from "../../hooks/useStableValue";
import { valueFromSidedNumber } from "../../utils/valueFromSidedNumber";
import { toDomainMs, toViewportMs } from "../utils/data/chartInputMs";
import { createFallbackChartState } from "../utils/data/createFallbackChartState";
import type {
  CartesianChartDataState,
  ChartTransformResult,
} from "../utils/data/transformResult";
import { getDateColumnWarning } from "../utils/data/dateColumn";
import { getCartesianChartBounds } from "../utils/scales/getCartesianChartBounds";
import {
  getTimeScaleWarning,
  isTimeScaleType,
} from "../utils/scales/timeScale";
import { transformHorizontalInputData } from "../utils/data/transformHorizontalInputData";
import { transformInputData } from "../utils/data/transformInputData";
import type { useBuildChartAxis } from "./useBuildChartAxis";

/**
 * A Cartesian chart's data, scales and bounds: the input transform for
 * either orientation, run again only when an input changes by value, and
 * the development warnings about the x column and scales, each once per
 * chart. `warnScaleOnce` prints a scale warning found elsewhere under the
 * same once-per-chart rule; it keeps its identity.
 */
export const useCartesianChartData = <
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
>({
  data,
  xKey,
  yKeys,
  orientation,
  padding,
  domainPadding,
  domain,
  viewport,
  size,
  normalizedAxisProps,
  axisScales,
  categoryLayout,
  xScaleProp,
}: {
  data: readonly RawData[];
  xKey: XK;
  yKeys: readonly YK[];
  orientation: "vertical" | "horizontal";
  padding: SidedNumber | undefined;
  domainPadding: SidedNumber | undefined;
  domain:
    | {
        x?: readonly [number | Date] | readonly [number | Date, number | Date];
        y?: readonly [number] | readonly [number, number];
      }
    | undefined;
  viewport: ViewportInput | undefined;
  size: { width: number; height: number };
  normalizedAxisProps: ReturnType<typeof useBuildChartAxis<RawData, XK, YK>>;
  axisScales: AxisScales | undefined;
  categoryLayout: "point" | "band";
  xScaleProp: XAxisScaleType | ChartScaleFactory | undefined;
}) => {
  // padding, domainPadding, domain and viewport are usually inline
  // literals, often with `Date`s on x, so they are compared by value.
  const stablePadding = useStableValue(padding, isSamePlainValue);
  const stableDomainPadding = useStableValue(domainPadding, isSamePlainValue);
  const stableDomain = useStableValue(domain, isSamePlainValue);
  const domainMs = React.useMemo(
    () => toDomainMs(stableDomain),
    [stableDomain],
  );
  const stableViewport = useStableValue(viewport, isSamePlainValue);
  const viewportMs = React.useMemo(
    () => toViewportMs(stableViewport),
    [stableViewport],
  );

  const {
    yAxes,
    xScale,
    chartBounds,
    isNumericalData,
    isDateColumn,
    xScaleType,
    nonTemporalIndex,
    xTicksNormalized,
    xTickCount,
    xLabelFit,
    scaleWarnings,
    bandStep,
    _tData,
  } = React.useMemo((): CartesianChartDataState<YK> => {
    if (!data.length) return createFallbackChartState<RawData, YK>(yKeys);
    const transformArgs = {
      data,
      xKey,
      yKeys,
      outputWindow: {
        xMin: valueFromSidedNumber(stablePadding, "left"),
        xMax: size.width - valueFromSidedNumber(stablePadding, "right"),
        yMin: valueFromSidedNumber(stablePadding, "top"),
        yMax: size.height - valueFromSidedNumber(stablePadding, "bottom"),
      },
      domain: domainMs,
      domainPadding: stableDomainPadding,
      viewport: viewportMs,
      labelRotate: normalizedAxisProps.xAxis.labelRotate,
      axisScales,
      categoryLayout,
    };

    const transformed: ChartTransformResult<YK> =
      orientation === "horizontal"
        ? transformHorizontalInputData({
            ...transformArgs,
            xAxis: normalizedAxisProps.xAxis,
            yAxes: normalizedAxisProps.yAxes,
          })
        : transformInputData({
            ...transformArgs,
            fitXTickCount: normalizedAxisProps.fitXTickCount,
            xAxis: normalizedAxisProps.xAxis,
            yAxes: normalizedAxisProps.yAxes,
          });
    const {
      xScale,
      xRange,
      yRange,
      yAxes,
      isNumericalData,
      isDateColumn,
      xScaleType,
      nonTemporalIndex,
      xTicksNormalized,
      xTickCount,
      xLabelFit,
      scaleWarnings,
      bandStep,
      ..._tData
    } = transformed;

    const chartBounds = getCartesianChartBounds({ xRange, yRange });

    return {
      xTicksNormalized,
      xTickCount,
      xLabelFit,
      yAxes,
      xScale,
      chartBounds,
      isNumericalData,
      isDateColumn,
      xScaleType,
      nonTemporalIndex,
      scaleWarnings,
      bandStep,
      _tData,
    };
  }, [
    data,
    xKey,
    yKeys,
    stablePadding,
    size.width,
    size.height,
    domainMs,
    stableDomainPadding,
    normalizedAxisProps,
    axisScales,
    viewportMs,
    orientation,
    categoryLayout,
  ]);

  // Development warnings about the x column and scales, each once per chart.
  const warnedRef = React.useRef<{
    dateColumn?: true;
    timeScale?: true;
    scales: Set<string>;
  }>({ scales: new Set() });
  React.useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const warned = warnedRef.current;
    const dateColumnWarning = getDateColumnWarning({
      isDateColumn,
      orientation,
      timeScale: isTimeScaleType(xScaleProp),
    });
    if (dateColumnWarning && !warned.dateColumn) {
      warned.dateColumn = true;
      console.warn(dateColumnWarning);
    }
    const timeScaleWarning = getTimeScaleWarning({
      scale: xScaleProp,
      orientation,
      nonTemporalIndex,
    });
    if (timeScaleWarning && !warned.timeScale) {
      warned.timeScale = true;
      console.warn(timeScaleWarning);
    }
    // Each names its axis and reason, so one warning per axis per reason.
    for (const warning of scaleWarnings) {
      if (warned.scales.has(warning)) continue;
      warned.scales.add(warning);
      console.warn(warning);
    }
  }, [isDateColumn, orientation, xScaleProp, nonTemporalIndex, scaleWarnings]);

  const warnScaleOnce = React.useCallback((warning: string | undefined) => {
    const warned = warnedRef.current;
    if (
      warning &&
      process.env.NODE_ENV !== "production" &&
      !warned.scales.has(warning)
    ) {
      warned.scales.add(warning);
      console.warn(warning);
    }
  }, []);

  return {
    yAxes,
    xScale,
    chartBounds,
    isNumericalData,
    isDateColumn,
    xScaleType,
    xTicksNormalized,
    xTickCount: xTickCount ?? normalizedAxisProps.xAxis.tickCount,
    xLabelFit,
    bandStep,
    _tData,
    viewportMs,
    warnScaleOnce,
  };
};
