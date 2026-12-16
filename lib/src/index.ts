/**
 * Cartesian chart exports (including useful types)
 */
export {
  CartesianChart,
  type CartesianActionsHandle,
  type CartesianActionsRef,
  type CartesianChartProps,
  type ChartTransformConfig,
  type CartesianChartRef,
  type ViewportMoveOptions,
} from "./cartesian/CartesianChart";
export { type ChartExplicitSize } from "./shared/ChartExplicitSize";
export { type ChartLayoutModeProps } from "./shared/ChartLayoutModeProps";

export {
  type InputDatum,
  type CartesianChartRenderArg,
  type Viewport,
  type ViewportInput,
  type ChartBounds,
  type ChartPressPanConfig,
  type ChartHitMode,
  type ChartTapTarget,
  type CartesianChartOrientation,
  type YAxisSide,
  type XAxisSide,
  type AxisTitle,
  type AxisTitlePosition,
  type AxisLabelPosition,
  type AxisTickPosition,
  type AxisLabelMeasureArgs,
  type AxisLabelMeasurement,
  type AxisLabelRenderer,
  type AxisLabelRenderArgs,
  type PointsArray,
  type Scale,
  type ChartScale,
  type ChartScaleFactory,
  type AxisScaleType,
  type XAxisScaleType,
  type XAxisConfig,
  type YAxisConfig,
  type FrameConfig,
  type MaybeNumber,
  type InputFieldType,
  type GestureHandlerConfig,
  type CustomizablePathProps,
} from "./types";
export { type CurveType } from "./cartesian/utils/marks/curves";
export {
  buildLinePath,
  buildAreaPath,
  type PathPoint,
  type LinePathOptions,
  type AreaPathOptions,
} from "./cartesian/utils/marks/chartPaths";
export {
  createRoundedRectPath,
  type RoundedCorners,
} from "./utils/createRoundedRectPath";

export {
  useAnimatedPath,
  type PathAnimationConfig,
} from "./shared/animation/useAnimatedPath";
export { AnimatedPath } from "./shared/animation/AnimatedPath";
export { usePrevious } from "./utils/usePrevious";
export {
  binData,
  type BinDataOptions,
  type HistogramBin,
} from "./utils/binData";
export {
  useChartPressState,
  type ChartPressState,
  type ChartPressStateInit,
  type ChartPressX,
} from "./cartesian/hooks/useChartPressState";
export { type ChartPressStateOptions } from "./shared/press/usePressSelection";

export {
  useChartTransformState,
  type ChartTransformState,
  type ChartTransformStateConfig,
} from "./shared/viewport/useChartTransformState";
export {
  useChartFollowState,
  type ChartFollow,
  type ChartFollowConfig,
} from "./shared/viewport/useChartFollowState";
export type {
  PanTransformGestureConfig,
  PinchTransformGestureConfig,
} from "./shared/viewport/transformGestures";
export {
  useCartesianChartContext,
  type CartesianChartContextValue,
} from "./cartesian/contexts/CartesianChartContext";
export {
  useCartesianTransformContext,
  type CartesianTransformContextValue,
} from "./cartesian/contexts/CartesianTransformContext";
export {
  getTransformComponents,
  setScale,
  setTranslate,
  invert4,
} from "./utils/transform";

// Line
export { useLinePath } from "./cartesian/hooks/useLinePath";
export { Line } from "./cartesian/components/Line";

// Bar
export { useBarPath } from "./cartesian/hooks/useBarPath";
export { useHorizontalBarPath } from "./cartesian/hooks/useHorizontalBarPath";
export {
  useBarWidth,
  type UseBarWidthOptions,
} from "./cartesian/hooks/useBarWidth";
export {
  getBarWidth,
  type GetBarWidthArgs,
} from "./cartesian/utils/bars/getBarWidth";
export { Bar } from "./cartesian/components/Bar";
export type {
  BarLabelConfig,
  BarLabelContext,
} from "./cartesian/components/BarGraphLabels";
export { HorizontalBar } from "./cartesian/components/HorizontalBar";

// StackedBar
export {
  useStackedBarPaths,
  type StackedBarOptions,
  type StackedBarOptionsContext,
  type StackedBarOptionsFn,
  type StackedBarPath,
} from "./cartesian/hooks/useStackedBarPaths";
export { StackedBar } from "./cartesian/components/StackedBar";
export {
  useHorizontalStackedBarPaths,
  type HorizontalStackedBarOptions,
  type HorizontalStackedBarOptionsContext,
  type HorizontalStackedBarOptionsFn,
  type HorizontalStackedBarPath,
} from "./cartesian/hooks/useHorizontalStackedBarPaths";
export { HorizontalStackedBar } from "./cartesian/components/HorizontalStackedBar";

// Bar group
export { useBarGroupPaths } from "./cartesian/hooks/useBarGroupPaths";
export { useHorizontalBarGroupPaths } from "./cartesian/hooks/useHorizontalBarGroupPaths";
export { BarGroup } from "./cartesian/components/BarGroup";
export { HorizontalBarGroup } from "./cartesian/components/HorizontalBarGroup";

// Area
export { useAreaPath } from "./cartesian/hooks/useAreaPath";
export { Area } from "./cartesian/components/Area";
export { StackedArea } from "./cartesian/components/StackedArea";
export {
  AreaRange,
  type AreaRangePointsArray,
} from "./cartesian/components/AreaRange";
export {
  useStackedAreaPaths,
  type StackedAreaPath,
  type UseStackedAreaPathsArgs,
} from "./cartesian/hooks/useStackedAreaPaths";

// Scatter
export { Scatter, type ScatterShape } from "./cartesian/components/Scatter";

// Candlestick
export {
  Candlestick,
  type CandlestickProps,
} from "./cartesian/components/Candlestick";
export {
  useCandlestickPaths,
  type CandlestickBodyPathOptions,
  type CandlestickColors,
  type CandlestickOptions,
  type CandlestickOptionsContext,
  type CandlestickOptionsFn,
  type CandlestickPathGroup,
  type CandlestickWickPathOptions,
  type CustomCandlestickPath,
  type UseCandlestickPathsArgs,
  type UseCandlestickPathsResult,
} from "./cartesian/hooks/useCandlestickPaths";
export {
  getCandlestickGeometry,
  type CandlestickGeometry,
  type CandlestickLine,
  type CandlestickRect,
  type CandlestickStatus,
  type GetCandlestickGeometryArgs,
} from "./cartesian/utils/marks/getCandlestickGeometry";

// Axis labels
export {
  createParagraphLabelRenderer,
  type CreateParagraphLabelRendererOptions,
} from "./cartesian/utils/axis/createParagraphLabelRenderer";

/**
 * Polar chart exports
 */
export {
  PolarChart,
  type PolarActionsHandle,
  type PolarActionsRef,
  type PolarChartProps,
  type PolarChartRef,
} from "./polar/PolarChart";
export {
  usePolarChartContext,
  type PolarChartContextValue,
} from "./polar/contexts/PolarChartContext";
export {
  usePolarPressState,
  type PolarPressState,
} from "./polar/hooks/usePolarPressState";

/**
 * Pie chart exports (including useful types)
 */
export { Pie, type PieSliceData } from "./pie";
export { type PieLabelRenderArgs } from "./pie/PieLabel";

export { useSlicePath } from "./pie/hooks/useSlicePath";
export { useSliceAngularInsetPath } from "./pie/hooks/useSliceAngularInsetPath";
export { type PieSliceAngularInsetData } from "./pie/PieSliceAngularInset";
