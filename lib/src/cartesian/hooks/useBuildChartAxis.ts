import React from "react";
import type { Color } from "react-native-skia";
import type {
  AxisLabelRenderer,
  AxisLabelValue,
  AxisPropWithDefaults,
  AxisProps,
  CartesianChartOrientation,
  FrameInputProps,
  FramePropsWithDefaults,
  InputFields,
  NonEmptyArray,
  NumericalFields,
  OptionalAxisProps,
  XAxisInputProps,
  XAxisPropsWithDefaults,
  YAxisInputProps,
  YAxisPropsWithDefaults,
} from "../../types";
import { useStablePlainValue } from "../../hooks/useStableValue";
import { isNonEmpty, mapNonEmpty } from "../../utils/tuples";
import {
  CartesianAxisDefaultProps,
  FrameDefaults,
  XAxisDefaults,
  YAxisDefaults,
} from "../utils/axis/axisDefaults";
import {
  formatTimeLabel,
  formatUtcLabel,
  isTimeScaleType,
} from "../utils/scales/timeScale";

const isNumber = (value: number | Date): value is number =>
  typeof value === "number";

/** `Date` tick values as epoch ms; a number-only array is kept as is. */
const toTickValuesMs = (
  tickValues: readonly (number | Date)[] | undefined,
): readonly number[] | undefined =>
  !tickValues || tickValues.every(isNumber)
    ? tickValues
    : tickValues.map((value) =>
        value instanceof Date ? value.getTime() : value,
      );

type AxisLineColor =
  | Color
  | { grid: Color | { x: Color; y: Color }; frame: Color };

// Skia's Color includes Float32Array and number[], which are objects, so
// typeof alone does not tell a colour from a { grid, frame } config.
const isColor = <T>(value: Color | T): value is Color =>
  typeof value !== "object" ||
  value instanceof Float32Array ||
  Array.isArray(value);

/** The grid line colour for one axis. */
const pickGridLineColor = (
  lineColor: AxisLineColor,
  axis: "x" | "y",
): Color => {
  if (isColor(lineColor) || !("grid" in lineColor)) return lineColor;
  const { grid } = lineColor;
  return isColor(grid) ? grid : grid[axis];
};

/**
 * An unset `tickCount` draws every explicit tick value; with no tick values
 * it falls back to the default.
 */
const resolveTickCount = (
  tickCount: number | undefined,
  tickValues: readonly unknown[] | undefined,
  fallback: number,
) => tickCount ?? (tickValues?.length ? tickValues.length : fallback);

const resolveYAxisTickCount = (axis: {
  tickCount?: number;
  tickValues?: readonly number[];
}) =>
  resolveTickCount(axis.tickCount, axis.tickValues, YAxisDefaults.tickCount);

const isTickList = (
  tickValues:
    | readonly number[]
    | { x: readonly number[]; y: readonly number[] },
): tickValues is readonly number[] => Array.isArray(tickValues);

/** One axis's values from `axisOptions.tickValues`, shared or per axis. */
const pickAxisTickValues = (
  tickValues:
    | readonly number[]
    | { x: readonly number[]; y: readonly number[] }
    | undefined,
  axis: "x" | "y",
): readonly number[] | undefined =>
  tickValues && !isTickList(tickValues) ? tickValues[axis] : tickValues;

// A formatter or label renderer is typed with the user's label type: the x
// column's type on a vertical chart, `number` for its value axis, and so on.
// The chart calls it with the value it has at run time, an `AxisLabelValue`
// (a data value, a generated tick in the column's unit, or a `Date` for a
// `Date` column). TypeScript cannot tie a generated tick to the user's type,
// so these two casts mark that edge; past them every axis uses
// `AxisLabelValue`.
const toLabelFormatter = (format: ((label: never) => string) | undefined) =>
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- the label type edge, as above.
  format as ((label: AxisLabelValue) => string) | undefined;
const toLabelRenderer = (renderer: AxisLabelRenderer<never> | undefined) =>
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- the label type edge, as above.
  renderer as AxisLabelRenderer<AxisLabelValue> | undefined;

/**
 * This hook builds the chart axes + the surrounding frame based on either the new x, y, frame props, or via backwards compatibility for the older axisOptions props and the associated default values it had. The defaults for the former are the new XAxisDefaults, YAxisDefaults, and FrameDefaults, while the defaults for the latter come from the older CartesianAxisDefaultProps.
 *
 * The hook returns a normalized object of `xAxis, yAxes, and frame` objects that are used to determine the axes to render and in the transformInputData function.
 */
export const useBuildChartAxis = <
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
>(
  args: BuildChartAxisArgs<RawData, XK, YK>,
) => {
  // Axis props are often written inline; compare them by value.
  const axisOptions = useStablePlainValue(args.axisOptions);
  const xAxis = useStablePlainValue(args.xAxis);
  const yAxis = useStablePlainValue(args.yAxis);
  const frame = useStablePlainValue(args.frame);
  const yKeys = useStablePlainValue(args.yKeys);
  const { orientation } = args;
  return React.useMemo(
    () =>
      buildChartAxis({ axisOptions, xAxis, yAxis, frame, yKeys, orientation }),
    [axisOptions, xAxis, yAxis, frame, yKeys, orientation],
  );
};

/**
 * The axis props as the chart receives them. A label callback takes
 * `never` here, so every orientation's callbacks fit; the builder converts
 * them to `AxisLabelValue` once.
 */
type BuildChartAxisArgs<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
> = {
  axisOptions?: Partial<
    Omit<AxisProps<RawData, XK, YK, never, never>, "xScale" | "yScale">
  >;
  xAxis?: XAxisInputProps<RawData, XK, never>;
  yAxis?: readonly YAxisInputProps<RawData, YK, never>[];
  frame?: FrameInputProps;
  yKeys: readonly YK[];
  /** Time scales apply to vertical charts only. Default `"vertical"`. */
  orientation?: CartesianChartOrientation;
};

export const buildChartAxis = <
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
>({
  axisOptions,
  xAxis,
  yAxis,
  frame,
  yKeys,
  orientation = "vertical",
}: BuildChartAxisArgs<RawData, XK, YK>) => {
  // Helper functions to pick only the relevant properties for each prop type
  const pickXAxisProps = (
    axisProp: AxisPropWithDefaults<RawData, XK, YK, never, never> &
      OptionalAxisProps<RawData, XK, YK, never, never>,
  ): XAxisPropsWithDefaults<RawData, XK> => ({
    axisSide: axisProp.axisSide.x,
    yAxisSide: axisProp.axisSide.y,
    tickCount: resolveTickCount(
      typeof axisOptions?.tickCount === "object"
        ? axisOptions.tickCount.x
        : axisOptions?.tickCount,
      pickAxisTickValues(axisProp.tickValues, "x"),
      CartesianAxisDefaultProps.tickCount,
    ),
    tickValues: pickAxisTickValues(axisProp.tickValues, "x"),
    formatXLabel: toLabelFormatter(axisProp.formatXLabel),
    labelPosition:
      typeof axisProp.labelPosition === "string"
        ? axisProp.labelPosition
        : axisProp.labelPosition.x,
    labelOffset:
      typeof axisProp.labelOffset === "number"
        ? axisProp.labelOffset
        : axisProp.labelOffset.x,
    labelColor:
      typeof axisProp.labelColor === "string"
        ? axisProp.labelColor
        : axisProp.labelColor.x,
    lineWidth:
      typeof axisProp.lineWidth === "object" && "grid" in axisProp.lineWidth
        ? typeof axisProp.lineWidth.grid === "object" &&
          "x" in axisProp.lineWidth.grid
          ? axisProp.lineWidth.grid.x
          : axisProp.lineWidth.grid
        : axisProp.lineWidth,
    lineColor: pickGridLineColor(axisProp.lineColor, "x"),
    font: axisProp.font,
  });

  const pickYAxisProps = (
    axisProp: AxisPropWithDefaults<RawData, XK, YK, never, never> &
      OptionalAxisProps<RawData, XK, YK, never, never>,
  ): YAxisPropsWithDefaults<RawData, YK> => {
    return {
      axisSide: axisProp.axisSide.y,
      formatYLabel: toLabelFormatter(axisProp.formatYLabel),
      tickValues: pickAxisTickValues(axisProp.tickValues, "y"),
      tickCount: resolveTickCount(
        typeof axisOptions?.tickCount === "object"
          ? axisOptions.tickCount.y
          : axisOptions?.tickCount,
        pickAxisTickValues(axisProp.tickValues, "y"),
        CartesianAxisDefaultProps.tickCount,
      ),
      labelPosition:
        typeof axisProp.labelPosition === "string"
          ? axisProp.labelPosition
          : axisProp.labelPosition.y,
      labelOffset:
        typeof axisProp.labelOffset === "number"
          ? axisProp.labelOffset
          : axisProp.labelOffset.y,
      labelColor:
        typeof axisProp.labelColor === "string"
          ? axisProp.labelColor
          : axisProp.labelColor.y,
      lineWidth:
        typeof axisProp.lineWidth === "object" && "grid" in axisProp.lineWidth
          ? typeof axisProp.lineWidth.grid === "object" &&
            "y" in axisProp.lineWidth.grid
            ? axisProp.lineWidth.grid.y
            : axisProp.lineWidth.grid
          : axisProp.lineWidth,
      lineColor: pickGridLineColor(axisProp.lineColor, "y"),
      font: axisProp.font,
      yKeys: yKeys,
      domain: axisProp.domain,
    };
  };

  const pickFrameProps = (
    axisProp: AxisPropWithDefaults<RawData, XK, YK, never, never> &
      OptionalAxisProps<RawData, XK, YK, never, never>,
  ): FramePropsWithDefaults => ({
    lineColor:
      typeof axisProp.lineColor === "object" && "frame" in axisProp.lineColor
        ? axisProp.lineColor.frame
        : axisProp.lineColor,
    lineWidth:
      typeof axisProp.lineWidth === "object" && "frame" in axisProp.lineWidth
        ? axisProp.lineWidth.frame
        : axisProp.lineWidth,
  });

  const defaultAxisOptions: AxisPropWithDefaults<
    RawData,
    XK,
    YK,
    never,
    never
  > &
    OptionalAxisProps<RawData, XK, YK, never, never> = {
    ...CartesianAxisDefaultProps,
    ...axisOptions,
  };
  // Under a time scale the default label is d3's multi-scale date format;
  // the transform measures and XAxis draws with this same function.
  const timeScale =
    orientation === "vertical" && isTimeScaleType(xAxis?.scale)
      ? xAxis.scale
      : null;
  // The merged props keep the user's label callbacks; these convert them.
  const withXLabelValues = (
    axis: XAxisPropsWithDefaults<RawData, XK, never>,
  ): XAxisPropsWithDefaults<RawData, XK> => ({
    ...axis,
    formatXLabel: toLabelFormatter(axis.formatXLabel),
    labelRenderer: toLabelRenderer(axis.labelRenderer),
  });
  const withYLabelValues = (
    axis: YAxisPropsWithDefaults<RawData, YK, never>,
  ): YAxisPropsWithDefaults<RawData, YK> => ({
    ...axis,
    formatYLabel: toLabelFormatter(axis.formatYLabel),
    labelRenderer: toLabelRenderer(axis.labelRenderer),
  });
  const xAxisWithDefaults = withXLabelValues({
    ...XAxisDefaults,
    ...xAxis,
    tickValues: toTickValuesMs(xAxis?.tickValues),
    tickCount: resolveTickCount(
      xAxis?.tickCount,
      xAxis?.tickValues,
      XAxisDefaults.tickCount,
    ),
    ...(timeScale && !xAxis?.formatXLabel
      ? {
          formatXLabel: timeScale === "utc" ? formatUtcLabel : formatTimeLabel,
        }
      : {}),
  });
  // An empty list draws what no list draws: the default y axis.
  const yAxisList = yAxis && isNonEmpty(yAxis) ? yAxis : undefined;
  const yAxes: NonEmptyArray<YAxisPropsWithDefaults<RawData, YK>> = !yAxisList
    ? [pickYAxisProps(defaultAxisOptions)]
    : yAxisList.length === 1
      ? mapNonEmpty(yAxisList, (axis) =>
          withYLabelValues({
            ...YAxisDefaults,
            yKeys: axis.yKeys ?? yKeys,
            ...axis,
            tickCount: resolveYAxisTickCount(axis),
          }),
        )
      : mapNonEmpty(yAxisList, (axis) =>
          withYLabelValues({
            ...YAxisDefaults,
            ...axis,
            tickCount: resolveYAxisTickCount(axis),
          }),
        );
  const frameWithDefaults = frame
    ? { ...FrameDefaults, ...frame }
    : pickFrameProps(defaultAxisOptions);

  const xTickCountInput = xAxis
    ? xAxis.tickCount
    : typeof axisOptions?.tickCount === "object"
      ? axisOptions.tickCount.x
      : axisOptions?.tickCount;
  const xTickValuesInput = xAxis
    ? xAxis.tickValues
    : pickAxisTickValues(axisOptions?.tickValues, "x");

  return {
    /** Neither the x `tickCount` nor `tickValues` was set. */
    fitXTickCount: xTickCountInput === undefined && !xTickValuesInput?.length,
    xAxis: xAxis ? xAxisWithDefaults : pickXAxisProps(defaultAxisOptions),
    yAxes,
    frame: frameWithDefaults,
  };
};
