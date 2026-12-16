import {
  type ComponentProps,
  createElement,
  type PropsWithChildren,
  type ReactElement,
} from "react";
import {
  CartesianChart,
  Pie,
  PolarChart,
  type PolarChartProps,
} from "victory-native";
import type {
  CartesianChartDynamicOrientationProps,
  CartesianChartHorizontalProps,
  CartesianChartVerticalProps,
} from "../../../src/cartesian/CartesianChart.types";
import type {
  ColorFields,
  InputFields,
  LabelFields,
  NumericalFields,
  StringKeyOf,
} from "../../../src/types";

// `createElement` types a component from its last overload, so these name
// the overload a test means.

/** The props a test adds to the chart it builds: all but data and layout. */
export type ChartOverrides<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
> = Partial<
  Omit<
    CartesianChartVerticalProps<RawData, XK, YK>,
    "data" | "xKey" | "yKeys" | "children" | "explicitSize" | "headless"
  >
>;

/** A vertical `CartesianChart` element, typed from its props. */
export const verticalChart = <
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
>(
  props: CartesianChartVerticalProps<RawData, XK, YK>,
): ReactElement => {
  const Chart: (
    chartProps: CartesianChartVerticalProps<RawData, XK, YK>,
  ) => ReactElement = CartesianChart;
  return createElement(Chart, props);
};

/** A horizontal `CartesianChart` element, typed from its props. */
export const horizontalChart = <
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
>(
  props: CartesianChartHorizontalProps<RawData, XK, YK>,
): ReactElement => {
  const Chart: (
    chartProps: CartesianChartHorizontalProps<RawData, XK, YK>,
  ) => ReactElement = CartesianChart;
  return createElement(Chart, props);
};

/** A `CartesianChart` element whose orientation is a value. */
export const orientedChart = <
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
>(
  props: CartesianChartDynamicOrientationProps<RawData, XK, YK>,
): ReactElement => {
  const Chart: (
    chartProps: CartesianChartDynamicOrientationProps<RawData, XK, YK>,
  ) => ReactElement = CartesianChart;
  return createElement(Chart, props);
};

/** A `PolarChart` element, typed from its props. */
export const polarChart = <
  RawData extends Record<string, unknown>,
  LabelKey extends StringKeyOf<LabelFields<RawData>>,
  ValueKey extends StringKeyOf<NumericalFields<RawData>>,
  ColorKey extends StringKeyOf<ColorFields<RawData>>,
>(
  props: PropsWithChildren<
    PolarChartProps<RawData, LabelKey, ValueKey, ColorKey>
  >,
): ReactElement => {
  const Chart: (
    chartProps: PropsWithChildren<
      PolarChartProps<RawData, LabelKey, ValueKey, ColorKey>
    >,
  ) => ReactElement = PolarChart;
  return createElement(Chart, props);
};

/**
 * A `Pie.Chart` element. Its children are a render function, which
 * `createElement` takes only as a prop.
 */
export const pieChart = (
  props: ComponentProps<typeof Pie.Chart>,
): ReactElement => createElement(Pie.Chart, props);
