import {
  type Color,
  type DashPathEffect,
  type PathProps,
  type SkFont,
  type SkPoint,
} from "react-native-skia";
import type { Gesture } from "react-native-gesture-handler";
import type {
  UserSelect,
  TouchAction,
} from "react-native-gesture-handler/lib/typescript/handlers/gestureHandlerCommon";

export type PrimitiveViewWindow = {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
};

export type MaybeNumber = number | null | undefined;

export type InputDatum = Record<string, unknown>;

/**
 * The paint props of a mark's path (`color`, `blendMode`, `opacity`,
 * `antiAlias`): on marks such as `Area` and `Bar`, in what `areaOptions` or
 * `barOptions` returns, and on the paths a path hook returns.
 */
export type CustomizablePathProps = Partial<
  Pick<PathProps, "color" | "blendMode" | "opacity" | "antiAlias">
>;

export type XAxisSide = "top" | "bottom";
export type YAxisSide = "left" | "right";
export type AxisLabelPosition = "inset" | "outset";
export type AxisTickPosition = "outset" | "inset" | "cross";
export type AxisTitlePosition = "start" | "center" | "end";

export type AxisLabelMeasurement = {
  width: number;
  height: number;
  fontSize?: number;
  lineHeight?: number;
};

export type AxisLabelMeasureArgs<Label = unknown> = {
  axis: "x" | "y";
  orientation: CartesianChartOrientation;
  value: Label;
  text: string;
  index: number;
};

export type AxisLabelRenderArgs<Label = unknown> = AxisLabelMeasureArgs<Label> &
  Required<AxisLabelMeasurement> & {
    x: number;
    y: number;
    color: string;
    /**
     * Whether the label fits where it is rendered: an x label's tick is
     * inside the plot, a y label's box is. Computed when the axis renders,
     * not every frame: while the chart pans or zooms, labels follow the view
     * on the UI thread and a label hides once it leaves the range where it
     * fits, as built-in labels do. A y label that did not fit (and that you
     * drew anyway) shows while its tick is inside the plot.
     */
    canFitContent: boolean;
    chartBounds: ChartBounds;
    rotation?: number;
    origin?: SkPoint;
  };

export type AxisLabelRenderer<Label = unknown> = {
  measure: (args: AxisLabelMeasureArgs<Label>) => AxisLabelMeasurement;
  render: (args: AxisLabelRenderArgs<Label>) => React.ReactNode;
};

export type AxisTitle = {
  text: string;
  font?: SkFont | null;
  color?: string;
  position?: AxisTitlePosition;
  offset?: number;
};

export type AxisScaleType = "linear" | "log";

/**
 * How x values are positioned. `"time"` and `"utc"` place `Date` or epoch-ms
 * values linearly in time, with calendar ticks and date labels (`"time"` in
 * the device's time zone, `"utc"` in UTC).
 */
export type XAxisScaleType = AxisScaleType | "time" | "utc";

export type CartesianChartOrientation = "vertical" | "horizontal";

/**
 * @deprecated Use `xAxis.scale` and `yAxis[i].scale` instead. A per-axis
 * `scale` takes precedence; `yAxisScale` still applies to every y axis that
 * sets no `scale`.
 */
export type AxisScales = {
  xAxisScale?: AxisScaleType;
  yAxisScale?: AxisScaleType;
};

export type ValueOf<T> = T[keyof T];

/** One y key's values in data order: `i` as input, `o` canvas positions. */
export type TransformedSeries = { i: MaybeNumber[]; o: MaybeNumber[] };

/**
 * The chart's data by field: `i` holds input values and `o` canvas positions.
 * `ix`/`ox` are the x key and `y[key].i`/`y[key].o` each y key. In a
 * horizontal chart the x key is the category axis, so `ox` is a vertical
 * position and `y[key].o` a horizontal one. A `Date` x value is in `ix` as
 * its epoch ms.
 */
export type TransformedData<YK extends PropertyKey = string> = {
  ix: InputFieldType[];
  ox: number[];
  y: Record<YK, TransformedSeries>;
};

/**
 * Used for e.g. padding where you can pass a single value or a sided object
 */
export type SidedNumber =
  | number
  | { left?: number; right?: number; top?: number; bottom?: number };

export type Viewport = {
  x?: [number, number];
  y?: [number, number];
};

/**
 * The `viewport` prop and the window `setViewport` takes: as `Viewport`, and
 * x may give `Date`s (taken as their epoch ms). `Viewport` itself stays
 * numeric, since it is also read back.
 */
export type ViewportInput = {
  x?: readonly [number | Date, number | Date];
  y?: readonly [number, number];
};

/**
 * Render arg for our line chart.
 */
export type ChartBounds = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};
export type CartesianChartRenderArg<
  RawData extends Record<string, unknown>,
  YK extends keyof NumericalFields<RawData>,
> = {
  xScale: ChartScale;
  xTicks: number[];
  yScale: ChartScale;
  yTicks: number[];
  chartBounds: ChartBounds;
  canvasSize: { width: number; height: number };
  points: {
    [K in YK]: PointsArray;
  };
};

type NumberValue = number | { valueOf(): number };

/**
 * A continuous, invertible scale: what the chart needs from a scale. Every
 * d3 continuous scale (`scaleLinear`, `scaleLog`, `scalePow`, `scaleSqrt`,
 * `scaleSymlog`, `scaleRadial`) satisfies it. For a d3-only member such as
 * `tickFormat`, build a d3 scale of the same kind with this scale's
 * `domain()` and `range()`; on a factory axis, call the factory, which keeps
 * its base, exponent or constant.
 */
export interface ChartScale {
  (value: NumberValue): number;
  domain(): number[];
  domain(domain: Iterable<NumberValue>): this;
  range(): number[];
  range(range: Iterable<number>): this;
  invert(value: NumberValue): number;
  ticks(count?: number): number[];
  copy(): this;
}

/** Returns the scale an axis uses (`scale: () => scaleSqrt()`). */
export type ChartScaleFactory = () => ChartScale;

/** @deprecated Use `ChartScale`. */
export type Scale = ChartScale;

export type YAxisDomain = readonly [number] | readonly [number, number] | null;

export type PointsArray = {
  x: number;
  xValue: InputFieldType;
  y: MaybeNumber;
  yValue: MaybeNumber;
}[];

export type InputFieldType = number | string;
/**
 * A label value as the chart passes it to an axis formatter or label
 * renderer: a data value or a tick in the column's unit, a `Date` for a
 * `Date` column, or `undefined` for a category tick with no datum.
 */
export type AxisLabelValue = InputFieldType | Date | undefined;
/** Fields an x column may name: numbers, strings or `Date`s. */
export type InputFields<T> = {
  [K in keyof T as T[K] extends InputFieldType | Date
    ? K
    : never]: T[K] extends InputFieldType | Date ? T[K] : never;
};
/** Fields holding numbers or strings (pie and donut labels). */
export type LabelFields<T> = {
  [K in keyof T as T[K] extends InputFieldType
    ? K
    : never]: T[K] extends InputFieldType ? T[K] : never;
};
/**
 * An x value past the UI-thread boundary (shared values, worklets, press
 * state, points): a `Date` is held as its epoch ms.
 */
export type BoundaryValue<T> = T extends Date
  ? number
  : T extends InputFieldType
    ? T
    : never;
export type NumericalFields<T> = {
  [K in keyof T as T[K] extends MaybeNumber ? K : never]: T[K];
};

export type ColorFields<T> = {
  [K in keyof T as T[K] extends Color ? K : never]: T[K];
};

export type StringKeyOf<T> = Extract<keyof T, string>;

/**
 * @deprecated This prop will eventually be replaced by the new, separate x/y/frame props below. For now it's being kept around for backwards compatibility sake.
 */
export type AxisProps<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
  XLabel = InputFields<RawData>[XK],
  YLabel = RawData[YK],
> = {
  xTicksNormalized: readonly number[];
  yTicksNormalized: readonly number[];
  xScale: ChartScale;
  yScale: ChartScale;
  axisScales?: AxisScales;
  font?: SkFont | null;
  lineColor?: Color | { grid: Color | { x: Color; y: Color }; frame: Color };
  lineWidth?:
    | number
    | { grid: number | { x: number; y: number }; frame: number };
  labelColor?: string | { x: string; y: string };
  tickCount?: number | { x: number; y: number };
  tickValues?:
    | readonly number[]
    | { x: readonly number[]; y: readonly number[] };
  labelOffset?: number | { x: number; y: number };
  labelPosition?:
    | AxisLabelPosition
    | { x: AxisLabelPosition; y: AxisLabelPosition };
  axisSide?: { x: XAxisSide; y: YAxisSide };
  formatXLabel?: (label: XLabel) => string;
  formatYLabel?: (label: YLabel) => string;
  domain?: YAxisDomain;
  isNumericalData?: boolean;
  ix?: InputFields<RawData>[XK][];
};

// The default prop options we pass in
export type AxisPropWithDefaults<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
  XLabel = InputFields<RawData>[XK],
  YLabel = RawData[YK],
> = Omit<
  Required<AxisProps<RawData, XK, YK, XLabel, YLabel>>,
  | "xScale"
  | "yScale"
  | "yTicksNormalized"
  | "xTicksNormalized"
  | "font"
  | "tickValues"
  | "isNumericalData"
>;
// The optional remaining props afterwards
export type OptionalAxisProps<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
  XLabel = InputFields<RawData>[XK],
  YLabel = RawData[YK],
> = {
  tickValues?:
    | readonly number[]
    | { x: readonly number[]; y: readonly number[] };
  font?: SkFont | null;
  formatXLabel?: (label: XLabel) => string;
  formatYLabel?: (label: YLabel) => string;
};

type DashPathEffectProps = React.ComponentProps<typeof DashPathEffect>;
type DashPathEffectComponent = React.ReactElement<DashPathEffectProps>;

export type XAxisInputProps<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  Label = InputFields<RawData>[XK],
> = {
  axisSide?: XAxisSide;
  font?: SkFont | null;
  formatXLabel?: (label: Label) => string;
  labelRenderer?: AxisLabelRenderer<Label>;
  title?: AxisTitle;
  labelColor?: string;
  labelOffset?: number;
  labelPosition?: AxisLabelPosition;
  labelRotate?: number;
  lineColor?: Color;
  lineWidth?: number;
  tickCount?: number;
  /** Ticks to draw, in x data units; `Date`s are taken as their epoch ms. */
  tickValues?: readonly (number | Date)[];
  yAxisSide?: YAxisSide;
  linePathEffect?: DashPathEffectComponent;
  enableRescaling?: boolean;
  /** Length of the tick marks across the axis; 0 (the default) draws none. */
  tickLength?: number;
  /**
   * Where tick marks sit relative to the plot edge: `"outset"` (the
   * default) points away from the plot, `"inset"` into it, `"cross"`
   * straddles the edge.
   */
  tickPosition?: AxisTickPosition;
  /** Stroke width of the tick marks; defaults to 1. */
  tickWidth?: number;
  /** Color of the tick marks; defaults to the axis's `lineColor`. */
  tickColor?: Color;
  /**
   * How x values are positioned: `"linear"` (the default), `"log"`, or
   * `"time"` / `"utc"` for `Date` or epoch-ms columns. Takes precedence over
   * `axisOptions.axisScales.xAxisScale`. On a horizontal chart this is the
   * value axis, and `"time"` / `"utc"` are ignored.
   *
   * Or a factory that returns a continuous scale, such as
   * `() => scaleSqrt()`: the chart sets its domain and range and uses its
   * transform and ticks. A factory is ignored over a non-numeric x column.
   */
  scale?: XAxisScaleType | ChartScaleFactory;
};

export type XAxisPropsWithDefaults<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  Label = AxisLabelValue,
> = Required<
  Omit<
    XAxisInputProps<RawData, XK, Label>,
    | "font"
    | "formatXLabel"
    | "tickValues"
    | "linePathEffect"
    | "enableRescaling"
    | "labelRotate"
    | "labelRenderer"
    | "title"
    | "tickLength"
    | "tickPosition"
    | "tickWidth"
    | "tickColor"
    | "scale"
  >
> &
  Partial<
    Pick<
      XAxisInputProps<RawData, XK, Label>,
      | "font"
      | "formatXLabel"
      | "linePathEffect"
      | "enableRescaling"
      | "labelRotate"
      | "labelRenderer"
      | "title"
      | "tickLength"
      | "tickPosition"
      | "tickWidth"
      | "tickColor"
      | "scale"
    >
  > & {
    /** Converted to epoch ms when the chart builds its axes. */
    tickValues?: readonly number[];
  };

/** How a category axis that fits its labels picks and places them. */
export type CategoryLabelFit = {
  /** Label the categories whose index is a multiple of this. */
  stride: number;
  /** The widest label, unrotated: the axis keeps labels inside the plot by it. */
  labelWidth: number;
  /** The room one label needs along the axis (`getLabelFootprint`). */
  footprint: number;
};

/** The parts of a d3 continuous scale a tick generator may use. */
export type TickSourceScale = {
  copy: () => {
    domain: (domain: number[]) => { ticks: (count?: number) => number[] };
  };
};

/**
 * Makes an axis's generated ticks for a domain. Every place x ticks are made
 * (the transform's label measuring, `XAxis`, covered ticks under a live
 * transform) takes the same generator, so the measured ticks are the drawn
 * ones.
 */
export type TickGenerator = (
  scale: TickSourceScale,
  domain: number[],
  count: number,
) => number[];

/**
 * The scale and translation that pan and zoom apply to the chart, and how
 * they change what a scale shows.
 */
export type ZoomTransform = {
  /** The scale factor. */
  readonly k: number;
  /** The translation along the x axis. */
  readonly x: number;
  /** The translation along the y axis. */
  readonly y: number;
  /**
   * Returns a copy of `scale`, a scale for the x axis, whose domain is the
   * part of the domain of `scale` that is visible once the chart is
   * transformed.
   */
  rescaleX: <Scale extends ChartScale>(scale: Scale) => Scale;
  /** The same as `rescaleX`, for a scale for the y axis. */
  rescaleY: <Scale extends ChartScale>(scale: Scale) => Scale;
};

export type XAxisProps<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  Label = AxisLabelValue,
> = XAxisPropsWithDefaults<RawData, XK, Label> & {
  xScale: ChartScale;
  isNumericalData: boolean;
  ix: InputFieldType[];
  /** `ix` holds the epoch ms of a `Date` column; labels get `Date`s back. */
  isDateColumn?: boolean;
  /** Makes the generated ticks; time scales pass a calendar generator. */
  tickGenerator?: TickGenerator;
  /** A static viewport is on this axis: ticks come from the plot window. */
  windowTicks?: boolean;
  /**
   * A category axis that fits its labels draws the categories whose index
   * is a multiple of its stride, in place of `tickCount`.
   */
  labelFit?: CategoryLabelFit;
  chartBounds: ChartBounds;
  orientation: CartesianChartOrientation;
  zoom?: ZoomTransform;
};

export type YAxisInputProps<
  RawData extends Record<string, unknown>,
  YK extends keyof NumericalFields<RawData>,
  Label = RawData[YK],
> = {
  axisSide?: YAxisSide;
  font?: SkFont | null;
  formatYLabel?: (label: Label) => string;
  labelRenderer?: AxisLabelRenderer<Label>;
  title?: AxisTitle;
  labelColor?: string;
  labelOffset?: number;
  labelPosition?: AxisLabelPosition;
  lineColor?: Color;
  lineWidth?: number;
  tickCount?: number;
  tickValues?: readonly number[];
  yKeys?: readonly YK[];
  domain?: YAxisDomain;
  linePathEffect?: DashPathEffectComponent;
  enableRescaling?: boolean;
  /** Length of the tick marks across the axis; 0 (the default) draws none. */
  tickLength?: number;
  /**
   * Where tick marks sit relative to the plot edge: `"outset"` (the
   * default) points away from the plot, `"inset"` into it, `"cross"`
   * straddles the edge.
   */
  tickPosition?: AxisTickPosition;
  /** Stroke width of the tick marks; defaults to 1. */
  tickWidth?: number;
  /** Color of the tick marks; defaults to the axis's `lineColor`. */
  tickColor?: Color;
  /**
   * Fixed width of the outset label column. The axis reserves it even with no
   * labels, so charts with the same `labelWidth` line up; wider labels
   * overflow away from the plot. No effect on inset labels.
   */
  labelWidth?: number;
  /**
   * How this axis positions values: `"linear"` (the default) or `"log"`, or
   * a factory that returns a continuous scale, such as `() => scaleSqrt()`.
   * Takes precedence over `axisOptions.axisScales.yAxisScale` for this axis.
   * Ignored on a horizontal chart, where the y axis holds the categories.
   */
  scale?: AxisScaleType | ChartScaleFactory;
};

export type YAxisPropsWithDefaults<
  RawData extends Record<string, unknown>,
  YK extends keyof NumericalFields<RawData>,
  Label = AxisLabelValue,
> = Required<
  Omit<
    YAxisInputProps<RawData, YK, Label>,
    | "font"
    | "formatYLabel"
    | "tickValues"
    | "linePathEffect"
    | "enableRescaling"
    | "labelRenderer"
    | "title"
    | "tickLength"
    | "tickPosition"
    | "tickWidth"
    | "tickColor"
    | "labelWidth"
    | "scale"
  >
> &
  Partial<
    Pick<
      YAxisInputProps<RawData, YK, Label>,
      | "font"
      | "formatYLabel"
      | "tickValues"
      | "linePathEffect"
      | "enableRescaling"
      | "labelRenderer"
      | "title"
      | "tickLength"
      | "tickPosition"
      | "tickWidth"
      | "tickColor"
      | "labelWidth"
      | "scale"
    >
  >;

export type YAxisProps<
  RawData extends Record<string, unknown>,
  YK extends keyof NumericalFields<RawData>,
  Label = AxisLabelValue,
> = YAxisPropsWithDefaults<RawData, YK, Label> & {
  yScale: ChartScale;
  yTicksNormalized: readonly number[];
  yKeys: readonly YK[];
  chartBounds: ChartBounds;
  orientation: CartesianChartOrientation;
};

/** An `xAxis` config, for one built outside JSX. */
export type XAxisConfig<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  Label = InputFields<RawData>[XK],
> = XAxisInputProps<RawData, XK, Label>;

/** One entry of a `yAxis` config, for one built outside JSX. */
export type YAxisConfig<
  RawData extends Record<string, unknown>,
  YK extends keyof NumericalFields<RawData>,
  Label = RawData[YK],
> = YAxisInputProps<RawData, YK, Label>;

/** A `frame` config, for one built outside JSX. */
export type FrameConfig = FrameInputProps;

export type FrameInputProps = {
  lineWidth?: SidedNumber;
  lineColor?: Color;
  linePathEffect?: DashPathEffectComponent;
};
export type FramePropsWithDefaults = Required<
  Omit<FrameInputProps, "linePathEffect">
> & { linePathEffect?: DashPathEffectComponent };
export type FrameProps = FramePropsWithDefaults & {
  chartBounds: ChartBounds;
};

// RNGH 3 renames the builder types to Legacy*. Derive them from the stable
// Gesture API so our declarations work with both RNGH 2 and 3.
export type PanGesture = ReturnType<typeof Gesture.Pan>;
export type PinchGesture = ReturnType<typeof Gesture.Pinch>;
export type ComposedGesture = ReturnType<typeof Gesture.Race>;

type ExtractParams<
  T extends (...args: never[]) => unknown,
  P extends Parameters<T> = Parameters<T>,
> = P["length"] extends 1 ? P[0] : P;

/** A gesture option that takes a range, with the range readonly. */
export type ReadonlyRange<T> = T extends readonly unknown[] ? Readonly<T> : T;

type ExternalGesture = Parameters<
  PanGesture["simultaneousWithExternalGesture"]
>[number];

export type ChartPressPanConfig = {
  activateAfterLongPress?: ExtractParams<PanGesture["activateAfterLongPress"]>;
  activeOffsetX?: ReadonlyRange<ExtractParams<PanGesture["activeOffsetX"]>>;
  activeOffsetY?: ReadonlyRange<ExtractParams<PanGesture["activeOffsetY"]>>;
  failOffsetX?: ReadonlyRange<ExtractParams<PanGesture["failOffsetX"]>>;
  failOffsetY?: ReadonlyRange<ExtractParams<PanGesture["failOffsetY"]>>;
  simultaneousWithExternalGesture?:
    | ExternalGesture
    | readonly ExternalGesture[];
};

/**
 * How a press, hover or tap finds its datum on a Cartesian chart:
 * `"category"`, the nearest category along the category axis, or
 * `"nearest"`, the nearest point of any y key on screen, where `points`
 * places it.
 */
export type ChartHitMode = "category" | "nearest";

/**
 * What a tap must hit to select: `"lane"`, a drawn mark's extent along the
 * category axis, or `"mark"`, inside the drawn mark.
 */
export type ChartTapTarget = "lane" | "mark";

export type NonEmptyArray<T> = [T, ...T[]];

/**
 * Configuration options for the underlying Gesture Handler.
 * These properties correspond directly to the properties available on the
 * [`GestureDetector` component](https://docs.swmansion.com/react-native-gesture-handler/docs/api/gestures/gesture-detector#properties)
 * from React Native Gesture Handler.
 */
export interface GestureHandlerConfig {
  /**
   * Controls how text selection behaves when gestures are active.
   * Primarily affects web platforms.
   * @see https://docs.swmansion.com/react-native-gesture-handler/docs/api/gestures/gesture-detector#userselectuserselect
   */
  userSelect?: UserSelect;
  /**
   * Determines whether the context menu should be enabled.
   * Primarily affects web platforms.
   * @see https://docs.swmansion.com/react-native-gesture-handler/docs/api/gestures/gesture-detector#enablecontextmenuenablecontextmenu
   */
  enableContextMenu?: boolean;
  /**
   * Manages the touch behavior for the element, such as preventing default browser actions like scrolling.
   * Primarily affects web platforms.
   * @see https://docs.swmansion.com/react-native-gesture-handler/docs/api/gestures/gesture-detector#touchactiontouchaction
   */
  touchAction?: TouchAction;
}
