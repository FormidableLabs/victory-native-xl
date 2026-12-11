import * as React from "react";
import { Group, type CanvasRef } from "react-native-skia";
import {
  type ViewStyle,
  type StyleProp,
  type LayoutChangeEvent,
} from "react-native";
import type { MutableRefObject } from "react";
import {
  runOnJS,
  runOnUI,
  type SharedValue,
  useSharedValue,
} from "react-native-reanimated";
import { PolarChartProvider } from "./contexts/PolarChartContext";
import {
  PolarHitLayerProvider,
  type PolarHitLayerRegistry,
  usePolarHitLayerRegistry,
  withPolarDrawSlots,
} from "./contexts/PolarHitLayerContext";
import { type PolarActionsHandle, usePolarPress } from "./hooks/usePolarPress";
import type { PolarPressState } from "./utils/polarPressState";
import { getPolarViewportConstraints } from "./utils/getPolarViewportConstraints";
import type {
  ChartPressPanConfig,
  ColorFields,
  ComposedGesture,
  GestureHandlerConfig,
  LabelFields,
  NumericalFields,
  StringKeyOf,
} from "../types";
import { type ChartTransformState } from "../shared/viewport/useChartTransformState";
import type {
  PanTransformGestureConfig,
  PinchTransformGestureConfig,
} from "../shared/viewport/transformGestures";
import {
  useChartPlotMatrix,
  useChartViewport,
} from "../shared/viewport/useChartViewport";
import type { ViewportLayout } from "../shared/viewport/viewportMath";
import { getViewportSettings } from "../shared/viewport/viewportSettings";
import { isSameChartPressPanConfig } from "../shared/press/applyChartPressPanConfig";
import { getViewportDuration } from "../shared/viewport/viewportConstraints";
import { GestureHandler } from "../shared/GestureHandler";
import { isSamePlainValue, useStableValue } from "../hooks/useStableValue";
import { type ChartExplicitSize } from "../shared/ChartExplicitSize";
import { type ChartLayoutModeProps } from "../shared/ChartLayoutModeProps";
import { ChartWrapper } from "../shared/ChartWrapper";
import { useChartCanvasSize } from "../shared/useChartCanvasSize";
import { useChartActionsHandle } from "../shared/useChartActionsHandle";
import { getTransformConfigInput } from "../shared/getTransformConfigInput";
import { composeChartGestures } from "../shared/composeChartGestures";
import { isHoverEnabled } from "../shared/press/isHoverEnabled";
import {
  type BridgedContext,
  useContextBridge,
} from "../shared/useContextBridge";

export type { PolarActionsHandle } from "./hooks/usePolarPress";

/**
 * Where `PolarChart` puts its actions: a ref for calls from JS, or a shared
 * value for calls from worklets.
 */
export type PolarActionsRef =
  | MutableRefObject<PolarActionsHandle | null>
  | SharedValue<PolarActionsHandle | null>;

/** What a `PolarChart` `ref` receives. */
export type PolarChartRef = {
  /**
   * The Skia canvas ref, for snapshots. `null` in headless mode, where no
   * `Canvas` is mounted.
   */
  canvas: CanvasRef | null;
  actions: PolarActionsHandle;
};

type PolarChartBaseProps = {
  onLayout: ({ nativeEvent: { layout } }: LayoutChangeEvent) => void;
  hasMeasuredLayoutSize: boolean;
  canvasSize: { width: number; height: number };
  containerStyle?: StyleProp<ViewStyle>;
  canvasStyle?: StyleProp<ViewStyle>;
  transformState?: ChartTransformState;
  /** Configures the pan and pinch gestures of `transformState`. */
  transformConfig?: {
    pan?: PanTransformGestureConfig;
    pinch?: PinchTransformGestureConfig;
    /**
     * Zoom limits per screen axis, as scale factors relative to the
     * unzoomed chart: `max: 4` allows zooming in to 4x, `min: 1` stops
     * zooming out past the full chart. Default: unlimited.
     */
    zoomLimits?: {
      x?: { min?: number; max?: number };
      y?: { min?: number; max?: number };
    };
    /**
     * `"canvas"`: the view cannot be panned past the canvas edges, and a
     * view zoomed out past the canvas is centred. Applies to gestures and
     * to writes to `transformState.matrix`. Default: unbounded.
     */
    panBounds?: "canvas";
    /**
     * What happens at a canvas bound. `"clamp"` (the default) stops there;
     * `"rubberBand"` lets the pan go past it, resisted, and springs back
     * over 300 ms when the gesture ends. Zoom limits stay hard either way.
     */
    overscroll?: "clamp" | "rubberBand";
    /**
     * A pan keeps moving after the finger lifts, slowing down, and stops at
     * a bound. `deceleration` is the share of the speed kept per ms
     * (default 0.998). A finger landing stops it. Default: off.
     */
    momentum?: boolean | { deceleration?: number };
  };
  /**
   * React contexts to make available to the components rendered inside the
   * chart. The canvas is rendered by a separate React renderer, so the
   * contexts of your app are not visible inside the chart unless they are
   * listed here.
   */
  contexts?: readonly BridgedContext[];
  isHeadless: boolean;
  explicitSize?: ChartExplicitSize;
  /**
   * One or more `usePolarPressState()` states. A press scrubs by angle:
   * each finger selects the slice under its angle from the centre.
   */
  chartPressState?: PolarPressState | PolarPressState[];
  /** The press: its gesture, taps, release and hover. */
  chartPressConfig?: {
    /** The press gesture's configuration; by default it activates after a 100 ms long press. */
    pan?: ChartPressPanConfig;
    /**
     * A quick tap on a slice selects it on the first press state, and a
     * tap on the selected slice, or off every slice (the hole, a pad gap,
     * outside the pie), clears it. Off by default.
     */
    tap?: boolean;
    /**
     * A press ends by selecting the last slice it showed, instead of
     * returning to the previous selection. Off by default.
     */
    selectOnRelease?: boolean;
    /**
     * A mouse or trackpad pointer over the chart drives the first press
     * state as a press would, without selecting; after a press ends, it
     * drives it again. On by default on the web when the primary pointer
     * can hover (a mouse or trackpad); off in phone browsers and on native.
     * Hover misses where a tap would: in the hole, on a pad gap or outside
     * the slices.
     */
    hover?: boolean;
  };
  /**
   * Receives the chart's actions: `select` and `clearSelection` change a
   * press state's selection, and `resetViewport`. From JS, prefer `ref.actions`; a
   * shared-value `actionsRef` is the way to call the actions from a worklet.
   */
  actionsRef?: PolarActionsRef;
  /** Receives the Skia canvas and the chart's actions. */
  ref?: React.Ref<PolarChartRef>;
  /** Gestures raced with the chart's transform and press gestures. */
  customGestures?: ComposedGesture;
  gestureHandlerConfig?: GestureHandlerConfig;
};

type PolarChartPressProps = {
  data: readonly Record<string, unknown>[];
  labelKey: string;
  valueKey: string;
  colorKey: string;
  hitLayerRegistry: PolarHitLayerRegistry;
};

const PolarChartBase = (
  props: React.PropsWithChildren<PolarChartBaseProps & PolarChartPressProps>,
) => {
  const {
    containerStyle,
    canvasStyle,
    children,
    onLayout,
    hasMeasuredLayoutSize,
    canvasSize,
    transformState,
    transformConfig,
    contexts,
    isHeadless,
    explicitSize,
    chartPressState,
    chartPressConfig,
    customGestures,
    gestureHandlerConfig,
    actionsRef,
    ref,
    data,
    labelKey,
    valueKey,
    colorKey,
    hitLayerRegistry,
  } = props;
  const bridge = useContextBridge(contexts);

  const hoverEnabled = isHoverEnabled(chartPressConfig?.hover);
  // A second finger before the press activates goes to the pinch.
  const pinchEnabled =
    transformState !== undefined && transformConfig?.pinch?.enabled !== false;
  // The matrix this chart draws: the transformState's window on the chart's
  // own plot (the canvas). Charts that share a state share the window, not
  // the pixels. The viewport writes the layout it applied with the matrix.
  const appliedLayout = useSharedValue<ViewportLayout | null>(null);
  const plotMatrix = useChartPlotMatrix(transformState?.matrix, appliedLayout);
  const chartMatrix = transformState ? plotMatrix : undefined;
  const { dispatchPress, pressModel, pressActions, jsPressActions, pressSync } =
    usePolarPress({
      chartPressState,
      data,
      labelKey,
      valueKey,
      registry: hitLayerRegistry,
      chartMatrix,
      options: {
        tap: chartPressConfig?.tap === true,
        selectOnRelease: chartPressConfig?.selectOnRelease === true,
        hover: hoverEnabled,
        pinchEnabled,
      },
    });

  // The pan config is usually an inline literal, so it is compared by value.
  const pressPanConfig = useStableValue(
    chartPressConfig?.pan,
    isSameChartPressPanConfig,
  );

  // transformConfig is usually an inline literal, so its pan bounds and
  // zoom limits are compared by value.
  const bounds = transformConfig?.panBounds;
  const zoomXMin = transformConfig?.zoomLimits?.x?.min;
  const zoomXMax = transformConfig?.zoomLimits?.x?.max;
  const zoomYMin = transformConfig?.zoomLimits?.y?.min;
  const zoomYMax = transformConfig?.zoomLimits?.y?.max;
  const { width, height } = canvasSize;
  const viewportConstraints = React.useMemo(
    () =>
      getPolarViewportConstraints(
        bounds === undefined &&
          zoomXMin === undefined &&
          zoomXMax === undefined &&
          zoomYMin === undefined &&
          zoomYMax === undefined
          ? undefined
          : {
              bounds,
              zoom: {
                x: { min: zoomXMin, max: zoomXMax },
                y: { min: zoomYMin, max: zoomYMax },
              },
            },
        { left: 0, top: 0, width, height },
      ),
    [bounds, zoomXMin, zoomXMax, zoomYMin, zoomYMax, width, height],
  );

  // Pan, momentum and overscroll as primitives, compared by value for the
  // same reason.
  const { overscroll, momentumOn, deceleration, panOn, panX, panY } =
    getTransformConfigInput(transformConfig);
  const viewportSettings = React.useMemo(
    () =>
      getViewportSettings({
        momentum: momentumOn ? { deceleration } : false,
        pan: {
          enabled: panOn,
          dimensions: [
            ...(panX ? ["x" as const] : []),
            ...(panY ? ["y" as const] : []),
          ],
        },
        overscroll,
      }),
    [momentumOn, deceleration, panOn, panX, panY, overscroll],
  );
  React.useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    for (const warning of viewportSettings.warnings) {
      console.warn(`PolarChart: transformConfig.${warning}`);
    }
  }, [viewportSettings]);

  // The same viewport reducer as CartesianChart, with the canvas as the
  // plot. Pan and pinch run simultaneously.
  const {
    dispatch: dispatchViewport,
    isTransforming,
    sync: viewportSync,
  } = useChartViewport({
    transformState,
    layout: { left: 0, top: 0, width, height },
    constraints: viewportConstraints,
    settings: viewportSettings.settings,
    appliedLayout,
  });

  // resetViewport, next to the press actions.
  const warnedResetRef = React.useRef(false);
  const warnReset = React.useCallback(() => {
    if (process.env.NODE_ENV === "production" || warnedResetRef.current) {
      return;
    }
    warnedResetRef.current = true;
    console.warn(
      "PolarChart: resetViewport needs a transformState; without one it does nothing.",
    );
  }, []);
  const hasTransformState = transformState !== undefined;
  const chartActions = React.useMemo<PolarActionsHandle>(
    () => ({
      ...pressActions,
      resetViewport: (options) => {
        "worklet";
        if (!hasTransformState) {
          runOnJS(warnReset)();
          return;
        }
        const event = {
          type: "RESET" as const,
          duration: getViewportDuration(options),
        };
        if (globalThis._WORKLET) {
          dispatchViewport(event);
        } else {
          // JS can call this worklet too (actionsRef.value); the viewport
          // still steps on the UI runtime.
          runOnUI(dispatchViewport)(event);
        }
      },
    }),
    [pressActions, hasTransformState, dispatchViewport, warnReset],
  );
  const chartActionsRef = React.useRef(chartActions);
  React.useEffect(() => {
    chartActionsRef.current = chartActions;
  }, [chartActions]);
  const jsChartActions = React.useMemo<PolarActionsHandle>(
    () => ({
      ...jsPressActions,
      resetViewport: (options) => {
        runOnUI(chartActionsRef.current.resetViewport)(options);
      },
    }),
    [jsPressActions],
  );

  const canvasRef = React.useRef<CanvasRef | null>(null);
  useChartActionsHandle({
    ref,
    canvasRef,
    actionsRef,
    chartActions,
    jsChartActions,
  });

  // Built once per change of what they read, so the gesture handler keeps
  // them over a render with equal props. The configs are usually inline
  // literals, so they are compared by value.
  const transformPanConfig = useStableValue(
    transformConfig?.pan,
    isSamePlainValue,
  );
  const transformPinchConfig = useStableValue(
    transformConfig?.pinch,
    isSamePlainValue,
  );
  const hasTransform = transformState !== undefined;
  const hasPressState = chartPressState != null;
  // Without gestures to detect, there is no need for a view over the canvas.
  // Hover runs inside the press gesture, so it needs a press state too.
  const hasGestures = customGestures != null || hasTransform || hasPressState;
  const composed = React.useMemo(
    () =>
      hasGestures
        ? composeChartGestures({
            customGestures,
            transform: hasTransform
              ? {
                  dispatch: dispatchViewport,
                  pan: transformPanConfig,
                  pinch: transformPinchConfig,
                }
              : undefined,
            press: hasPressState
              ? {
                  dispatch: dispatchPress,
                  model: pressModel,
                  panConfig: pressPanConfig,
                  gestureLongPressDelay: 100,
                  // Hover runs alongside the press when it is on (by default on
                  // the web). A headless chart mounts no detector.
                  hover: hoverEnabled && !isHeadless,
                  isTransforming,
                }
              : undefined,
          })
        : null,
    [
      hasGestures,
      customGestures,
      hasTransform,
      dispatchViewport,
      transformPanConfig,
      transformPinchConfig,
      hasPressState,
      pressModel,
      pressPanConfig,
      hoverEnabled,
      isHeadless,
      dispatchPress,
      isTransforming,
    ],
  );

  // The chart's own contexts are provided inside the canvas, where they are
  // read: context does not cross from the app's renderer into the canvas.
  const chartContent = (
    <PolarChartProvider
      data={data}
      labelKey={labelKey}
      colorKey={colorKey}
      valueKey={valueKey}
      canvasSize={canvasSize}
    >
      <PolarHitLayerProvider value={hitLayerRegistry}>
        <Group matrix={chartMatrix?.live}>
          {hasMeasuredLayoutSize && withPolarDrawSlots(children)}
        </Group>
      </PolarHitLayerProvider>
    </PolarChartProvider>
  );

  return (
    <>
      {viewportSync}
      {pressSync}
      <ChartWrapper
        isHeadless={isHeadless}
        explicitSize={explicitSize}
        onLayout={onLayout}
        hasMeasuredLayoutSize={hasMeasuredLayoutSize}
        canvasSize={canvasSize}
        canvasRef={canvasRef}
        containerStyle={containerStyle}
        canvasStyle={canvasStyle}
        chartContent={bridge(chartContent)}
        gestureOverlay={
          isHeadless || !composed ? undefined : (
            <GestureHandler config={gestureHandlerConfig} gesture={composed} />
          )
        }
      />
    </>
  );
};

export type PolarChartProps<
  RawData extends Record<string, unknown>,
  LabelKey extends StringKeyOf<LabelFields<RawData>>,
  ValueKey extends StringKeyOf<NumericalFields<RawData>>,
  ColorKey extends StringKeyOf<ColorFields<RawData>>,
> = {
  data: readonly RawData[];
  colorKey: ColorKey;
  labelKey: LabelKey;
  valueKey: ValueKey;
} & ChartLayoutModeProps &
  Omit<
    PolarChartBaseProps,
    "canvasSize" | "onLayout" | "hasMeasuredLayoutSize" | "isHeadless"
  >;
export const PolarChart = <
  RawData extends Record<string, unknown>,
  LabelKey extends StringKeyOf<LabelFields<RawData>>,
  ValueKey extends StringKeyOf<NumericalFields<RawData>>,
  ColorKey extends StringKeyOf<ColorFields<RawData>>,
>(
  props: React.PropsWithChildren<
    PolarChartProps<RawData, LabelKey, ValueKey, ColorKey>
  >,
) => {
  const { labelKey, colorKey, valueKey } = props;

  const {
    size: canvasSize,
    hasMeasuredLayoutSize,
    onLayout,
    isHeadless,
  } = useChartCanvasSize({
    explicitSize: props.explicitSize,
    headless: props.headless,
  });
  const hitLayerRegistry = usePolarHitLayerRegistry();

  return (
    <PolarChartBase
      {...props}
      labelKey={labelKey.toString()}
      valueKey={valueKey.toString()}
      colorKey={colorKey.toString()}
      hitLayerRegistry={hitLayerRegistry}
      onLayout={onLayout}
      hasMeasuredLayoutSize={hasMeasuredLayoutSize}
      canvasSize={canvasSize}
      isHeadless={isHeadless}
    />
  );
};
