import type * as React from "react";
import type { CanvasRef } from "react-native-skia";
import type { SharedValue } from "react-native-reanimated";
import type {
  AxisProps,
  BoundaryValue,
  CartesianChartOrientation,
  CartesianChartRenderArg,
  ChartBounds,
  ChartHitMode,
  ChartPressPanConfig,
  ChartScale,
  ChartTapTarget,
  ComposedGesture,
  FrameInputProps,
  GestureHandlerConfig,
  InputFields,
  InputFieldType,
  NumericalFields,
  SidedNumber,
  ViewportInput,
  XAxisInputProps,
  YAxisInputProps,
} from "../types";
import type { BridgedContext } from "../shared/useContextBridge";
import type { ChartLayoutModeProps } from "../shared/ChartLayoutModeProps";
import type { ChartPressState } from "./hooks/useChartPressState";
import type { ChartTransformState } from "../shared/viewport/useChartTransformState";
import type {
  PanTransformGestureConfig,
  PinchTransformGestureConfig,
} from "../shared/viewport/transformGestures";

/**
 * The press actions, for a chart with a press state of type `T`. `x` and
 * `y` are inferred separately: inferring the whole init falls back to
 * the init constraint, and the invariant `SharedValue<Init["x"]>` then
 * fails to match a state whose `x` is a string.
 */
type CartesianPressActions<T> =
  T extends ChartPressState<{
    x: infer _X extends InputFieldType;
    y: infer _Y extends Record<string, number>;
  }>
    ? {
        /**
         * Select what a press finds at a canvas point (pre-transform) on
         * one of the chart's press states. For any other press state,
         * write the hit into it without selecting.
         */
        selectAt: (v: T, x: number, y: number) => void;
        /** @deprecated Use `selectAt`, which does the same. Warns once in development. */
        handleTouch: (v: T, x: number, y: number) => void;
        /** Select the datum at `index` in `data` on one of the chart's press states. */
        select: (v: T, index: number) => void;
        /** Clear one of the chart's press states' selection. */
        clearSelection: (v: T) => void;
      }
    : never;

/** How setViewport and resetViewport move the view. */
export type ViewportMoveOptions = {
  /** Ease there: `true` is 300 ms, ease-out cubic. Default: at once. */
  animate?: boolean | { duration?: number };
};

/** Actions every chart has, with or without a press state. */
type CartesianChartActions = {
  /**
   * Show `window`, in data units through the chart's base scales as
   * `transformConfig.panBounds` are (a `Date` on `x` is its epoch ms; `y` is in
   * the first y axis's units). An omitted axis keeps its window; bounds and
   * zoom limits still apply. Needs a `transformState`.
   */
  setViewport: (window: ViewportInput, options?: ViewportMoveOptions) => void;
  /** Show the unzoomed chart (the `viewport` prop's window, when set). */
  resetViewport: (options?: ViewportMoveOptions) => void;
};

/**
 * The chart's actions: the press actions when `T` is a press state, and
 * the chart actions always. Without a press state it is an object with no
 * press methods.
 */
export type CartesianActionsHandle<T = undefined> = [
  CartesianPressActions<T>,
] extends [never]
  ? CartesianChartActions
  : CartesianChartActions & CartesianPressActions<T>;

export type CartesianActionsRef<T = undefined> =
  | React.MutableRefObject<CartesianActionsHandle<T> | null>
  | SharedValue<CartesianActionsHandle<T> | null>;

export type CartesianChartRef<T = undefined> = {
  /**
   * The Skia canvas ref for imperative drawing. This is `null` in headless mode
   * because no `Canvas` is mounted; the host must supply an offscreen surface.
   */
  canvas: CanvasRef | null;
  actions: CartesianActionsHandle<T>;
};

type CartesianChartAxisProps<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
  XLabel,
  YLabel,
> = {
  axisOptions?: Partial<
    Omit<AxisProps<RawData, XK, YK, XLabel, YLabel>, "xScale" | "yScale">
  >;
  xAxis?: XAxisInputProps<RawData, XK, XLabel>;
  yAxis?: readonly YAxisInputProps<RawData, YK, YLabel>[];
};

/**
 * `CartesianChart`'s `transformConfig`: pan, pinch and their limits.
 * Cartesian only: `PolarChart`'s `transformConfig` has its own shape.
 */
export type ChartTransformConfig = {
  pan?: PanTransformGestureConfig;
  pinch?: PinchTransformGestureConfig;
  /**
   * How far the chart can be panned, per axis: a range in that axis's data
   * units (through the chart's x and y scales; `y` uses the first y axis),
   * or `"data"` for the extent
   * of the plotted points. A view larger than its bounds is centred on
   * them. Applies to gestures and to writes to `transformState.matrix`.
   * Default: unbounded.
   */
  panBounds?: {
    /** `Date`s are taken as their epoch ms. */
    x?: readonly [number | Date, number | Date] | "data";
    y?: readonly [number, number] | "data";
  };
  /**
   * Zoom limits per axis, as scale factors relative to the unzoomed chart:
   * `max: 4` allows zooming in to 4x, `min: 1` stops zooming out past the
   * full chart. Default: unlimited.
   */
  zoomLimits?: {
    x?: { min?: number; max?: number };
    y?: { min?: number; max?: number };
  };
  /**
   * What happens at a pan bound. `"clamp"` (the default) stops there;
   * `"rubberBand"` lets the pan go past it, resisted, and springs back
   * over 300 ms when the gesture ends. Zoom limits stay hard either way.
   */
  overscroll?: "clamp" | "rubberBand";
  /**
   * A pan keeps moving after the finger lifts, slowing down, and stops at
   * a pan bound. `deceleration` is the share of the speed kept per ms
   * (default 0.998). A finger landing stops it. Default: off.
   */
  momentum?: boolean | { deceleration?: number };
  /**
   * After a pan or a pinch (and after momentum), the view's left (x) or
   * top (y) edge eases onto the nearest category (`"category"`: a band's
   * start in band layout, else the category's position) or the nearest
   * multiple of a step in data units from the domain's start (ms for
   * dates). Spans never change, and a pan bound wins. Needs the pan on
   * that axis. Default: off.
   */
  snap?: { x?: "category" | number; y?: "category" | number };
  /**
   * How the library's marks draw under pan and zoom. `"scale"` (the
   * default) draws them under the transform, so stroke widths, point
   * sizes, corner radii and bar labels grow with the zoom. `"fixed"` maps
   * their geometry through the transform instead, so those stay in screen
   * pixels while positions and bar extents follow. Covers `Line`, `Area`,
   * `StackedArea`, `AreaRange`, `Scatter`, `Candlestick` and every bar
   * mark. Custom children stay under the transform.
   */
  geometry?: "scale" | "fixed";
};

type CartesianChartBaseProps<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
> = {
  data: readonly RawData[];
  xKey: XK;
  yKeys: readonly YK[];
  padding?: SidedNumber;
  domainPadding?: SidedNumber;
  /** x may give `Date`s, taken as their epoch ms. */
  domain?: {
    x?: readonly [number | Date] | readonly [number | Date, number | Date];
    y?: readonly [number] | readonly [number, number];
  };
  viewport?: ViewportInput;
  /**
   * How marks lay out along the `xKey` axis (the category axis on screen y
   * for a horizontal chart). `"point"` (the default) puts the first and
   * last values on the plot edges. `"band"` gives each value a band one
   * step wide, so bars at the ends are whole: the domain widens by half a
   * step at each end it derives, and bar-like marks size to the band.
   * Ignored, with a development warning, on a log or factory x axis.
   */
  categoryLayout?: "point" | "band";
  chartPressState?:
    | ChartPressState<{
        x: BoundaryValue<InputFields<RawData>[XK]>;
        y: Record<YK, number>;
      }>
    | ChartPressState<{
        x: BoundaryValue<InputFields<RawData>[XK]>;
        y: Record<YK, number>;
      }>[];
  chartPressConfig?: {
    pan?: ChartPressPanConfig;
    /**
     * A quick tap selects on the first press state, and a tap on the
     * selected datum, or outside the plot, clears it. Off by default.
     *
     * - `target`: what a tap must hit. Unset, a tap finds its datum by
     *   `hitMode`. `"lane"`: the drawn bar, candlestick or scatter point
     *   whose extent along the category axis holds the tap, so a tap above
     *   a short bar selects it; between marks, a tap misses. `"mark"`:
     *   inside a drawn bar, candlestick or scatter point only. Only `Bar`,
     *   `StackedBar`, `BarGroup`, their horizontal variants, `Candlestick`
     *   and `Scatter` are tap targets.
     * - `maxDistance`: in screen px, from the tap to what it finds (the
     *   category along the category axis, the nearest point, the lane edge
     *   or the mark's outline); farther is a miss. Default: no limit, or 0
     *   with a `target`.
     */
    tap?: boolean | { maxDistance?: number; target?: ChartTapTarget };
    /**
     * A press ends by selecting the last category it showed, instead of
     * returning to the previous selection. Off by default.
     */
    selectOnRelease?: boolean;
    /**
     * A mouse or trackpad pointer over the chart drives the first press
     * state as a press would, without selecting; after a press ends, it
     * drives it again. On by default on the web when the primary pointer
     * can hover (a mouse or trackpad); off in phone browsers and on native.
     */
    hover?: boolean;
    /**
     * How a press, hover or tap finds its datum. Default `"category"`.
     *
     * - `"category"`: the nearest category along the category axis.
     * - `"nearest"`: the nearest point of any y key, where `points` places
     *   it, by screen distance; `yIndex` is the series hit, as its index in
     *   `yKeys`.
     *
     * A press and hover never miss. `tap.target` changes what a tap must
     * hit.
     */
    hitMode?: ChartHitMode;
  };
  gestureHandlerConfig?: GestureHandlerConfig;
  children: (args: CartesianChartRenderArg<RawData, YK>) => React.ReactNode;
  renderOutside?: (
    args: CartesianChartRenderArg<RawData, YK>,
  ) => React.ReactNode;
  onChartBoundsChange?: (bounds: ChartBounds) => void;
  onScaleChange?: (xScale: ChartScale, yScale: ChartScale) => void;
  /**
   * @deprecated This prop will eventually be replaced by the new `chartPressConfig`. For now it's being kept around for backwards compatibility sake.
   */
  gestureLongPressDelay?: number;
  frame?: FrameInputProps;
  transformState?: ChartTransformState;
  transformConfig?: ChartTransformConfig;
  customGestures?: ComposedGesture;
  /**
   * React contexts to make available to the components rendered inside the
   * chart. The canvas is rendered by a separate React renderer, so the
   * contexts of your app are not visible inside the chart unless they are
   * listed here.
   */
  contexts?: readonly BridgedContext[];
  /**
   * Receives the chart's actions. Without a `chartPressState` it can be a
   * ref to the chart actions alone (`CartesianActionsHandle`). From JS,
   * prefer `ref.actions`; a shared-value `actionsRef` is the way to call the
   * actions from a worklet.
   */
  actionsRef?:
    | CartesianActionsRef<
        | ChartPressState<{
            x: BoundaryValue<InputFields<RawData>[XK]>;
            y: Record<YK, number>;
          }>
        | undefined
      >
    | CartesianActionsRef;
  ref?:
    | React.Ref<
        CartesianChartRef<
          ChartPressState<{
            x: BoundaryValue<InputFields<RawData>[XK]>;
            y: Record<YK, number>;
          }>
        >
      >
    | React.Ref<CartesianChartRef>;
} & ChartLayoutModeProps;

export type CartesianChartVerticalProps<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
> = CartesianChartBaseProps<RawData, XK, YK> &
  CartesianChartAxisProps<
    RawData,
    XK,
    YK,
    InputFields<RawData>[XK],
    RawData[YK]
  > & {
    orientation?: "vertical";
  };

export type CartesianChartHorizontalProps<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
> = CartesianChartBaseProps<RawData, XK, YK> &
  CartesianChartAxisProps<RawData, XK, YK, number, InputFields<RawData>[XK]> & {
    orientation: "horizontal";
  };

export type CartesianChartDynamicOrientationProps<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
> = CartesianChartBaseProps<RawData, XK, YK> &
  CartesianChartAxisProps<
    RawData,
    XK,
    YK,
    InputFields<RawData>[XK] | number,
    RawData[YK] | InputFields<RawData>[XK]
  > & {
    orientation: CartesianChartOrientation;
  };

export type CartesianChartProps<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
> =
  | CartesianChartVerticalProps<RawData, XK, YK>
  | CartesianChartHorizontalProps<RawData, XK, YK>
  | CartesianChartDynamicOrientationProps<RawData, XK, YK>;
