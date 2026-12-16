import * as React from "react";
import { runOnJS, runOnUI } from "react-native-reanimated";
import type { InputFields, NumericalFields, ViewportInput } from "../../types";
import type {
  CartesianChartProps,
  ViewportMoveOptions,
} from "../CartesianChart.types";
import { isSamePlainValue, useStableValue } from "../../hooks/useStableValue";
import { toBoundsMs } from "../utils/data/chartInputMs";
import { dataPositions } from "../utils/data/dataPositions";
import type { ViewportEvent } from "../../shared/viewport/reduceChartViewport";
import {
  getViewportConstraints,
  getViewportDuration,
  getViewportWindow,
} from "../../shared/viewport/viewportConstraints";
import {
  getSnapLattice,
  getViewportSettings,
} from "../../shared/viewport/viewportSettings";
import type { useCartesianChartData } from "./useCartesianChartData";
import type { CartesianFollow } from "./useCartesianFollow";
import { useChartViewport } from "../../shared/viewport/useChartViewport";
import { getTransformConfigInput } from "../../shared/getTransformConfigInput";

type ChartData<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
> = ReturnType<typeof useCartesianChartData<RawData, XK, YK>>;

/**
 * A Cartesian chart's viewport: the plot layout, constraints and settings
 * it publishes to the viewport reducer, and the `setViewport` and
 * `resetViewport` actions for the chart's handle, as worklets and from JS.
 */
export const useCartesianViewport = <
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
>({
  yKeys,
  orientation,
  transformState,
  transformConfig,
  appliedViewportLayout,
  chartBounds,
  xScale,
  primaryYScale,
  isNumericalData,
  bandStep,
  _tData,
  warnPressAction,
  follow,
  canFollow,
}: {
  yKeys: readonly YK[];
  orientation: "vertical" | "horizontal";
  transformState: CartesianChartProps<RawData, XK, YK>["transformState"];
  transformConfig: CartesianChartProps<RawData, XK, YK>["transformConfig"];
  /** The plot layout the transformState's viewport last applied. */
  appliedViewportLayout: Parameters<
    typeof useChartViewport
  >[0]["appliedLayout"];
  chartBounds: ChartData<RawData, XK, YK>["chartBounds"];
  xScale: ChartData<RawData, XK, YK>["xScale"];
  primaryYScale: ChartData<RawData, XK, YK>["yAxes"][number]["yScale"];
  isNumericalData: boolean;
  bandStep: number | undefined;
  _tData: ChartData<RawData, XK, YK>["_tData"];
  warnPressAction: (message: string) => void;
  /** Follow mode's data, or null without it. */
  follow: CartesianFollow | null;
  /** Whether the chart can follow its data (useCartesianFollow). */
  canFollow: boolean;
}) => {
  /**
   * Pan and zoom: one reducer on the UI thread owns the viewport, a window
   * onto the plot in fractions of chartBounds. The gestures dispatch into it;
   * this thread only publishes the plot layout.
   */
  const viewportLayout = React.useMemo(
    () => ({
      left: chartBounds.left,
      top: chartBounds.top,
      width: chartBounds.right - chartBounds.left,
      height: chartBounds.bottom - chartBounds.top,
    }),
    [chartBounds],
  );
  // transformConfig is usually an inline literal, so its pan bounds and
  // zoom limits are compared by value.
  const bounds = useStableValue(transformConfig?.panBounds, isSamePlainValue);
  const zoomLimits = useStableValue(
    transformConfig?.zoomLimits,
    isSamePlainValue,
  );
  const viewportConstraints = React.useMemo(() => {
    // In band mode "data" reaches the outer edges of the end bands.
    const categoryPad = bandStep === undefined ? 0 : bandStep / 2;
    const { valuePositions, categoryPositions } = dataPositions(_tData, yKeys);

    return getViewportConstraints({
      config: {
        bounds: {
          x: toBoundsMs(bounds?.x),
          y: toBoundsMs(bounds?.y),
        },
        zoom: { x: zoomLimits?.x, y: zoomLimits?.y },
      },
      layout: viewportLayout,
      xScale,
      yScale: primaryYScale,
      xPositions:
        orientation === "horizontal" ? valuePositions : categoryPositions,
      yPositions:
        orientation === "horizontal" ? categoryPositions : valuePositions,
      xDataPad: orientation === "horizontal" ? 0 : categoryPad,
      yDataPad: orientation === "horizontal" ? categoryPad : 0,
    });
  }, [
    bounds,
    zoomLimits,
    viewportLayout,
    xScale,
    primaryYScale,
    orientation,
    yKeys,
    _tData,
    bandStep,
  ]);
  // The snap lattices, as base-plot fractions; settings compare them by
  // value, so inline data that rebuilds them republishes nothing.
  const snapX = transformConfig?.snap?.x;
  const snapY = transformConfig?.snap?.y;
  // Pan, momentum and overscroll as primitives, compared by value for the
  // same reason.
  const { overscroll, momentumOn, deceleration, panOn, panX, panY } =
    getTransformConfigInput(transformConfig);
  const snapLattices = React.useMemo(() => {
    if (snapX === undefined && snapY === undefined) return null;
    const { valuePositions, categoryPositions } = dataPositions(_tData, yKeys);
    const categoryAxis = orientation === "horizontal" ? "y" : "x";
    // A horizontal chart places its rows by index, whatever their labels;
    // a vertical one by value when the x values are numeric.
    const indexed = orientation === "horizontal" || !isNumericalData;
    const axis = (key: "x" | "y") =>
      getSnapLattice({
        axis: key,
        snap: key === "x" ? snapX : snapY,
        panned: panOn && (key === "x" ? panX : panY),
        categorical: key === categoryAxis && indexed,
        categoryPositions,
        bandStep,
        scale: key === "x" ? xScale : primaryYScale,
        positions: key === categoryAxis ? categoryPositions : valuePositions,
        bounds: viewportConstraints[key].bounds,
        start: key === "x" ? viewportLayout.left : viewportLayout.top,
        size: key === "x" ? viewportLayout.width : viewportLayout.height,
      });
    return { x: axis("x"), y: axis("y") };
  }, [
    snapX,
    snapY,
    panOn,
    panX,
    panY,
    orientation,
    isNumericalData,
    bandStep,
    xScale,
    primaryYScale,
    yKeys,
    _tData,
    viewportConstraints,
    viewportLayout,
  ]);
  React.useEffect(() => {
    if (!snapLattices) return;
    for (const { warning } of [snapLattices.x, snapLattices.y]) {
      if (warning) {
        warnPressAction(`CartesianChart: transformConfig.${warning}`);
      }
    }
  }, [snapLattices, warnPressAction]);
  const latticeX = snapLattices?.x.lattice ?? null;
  const latticeY = snapLattices?.y.lattice ?? null;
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
        snap: { x: latticeX, y: latticeY },
        overscroll,
      }),
    [
      momentumOn,
      deceleration,
      panOn,
      panX,
      panY,
      latticeX,
      latticeY,
      overscroll,
    ],
  );
  React.useEffect(() => {
    for (const warning of viewportSettings.warnings) {
      warnPressAction(`CartesianChart: transformConfig.${warning}`);
    }
  }, [viewportSettings, warnPressAction]);
  // The transform provider regenerates the React transform when the layout
  // the viewport applied changes.
  const {
    dispatch: dispatchViewport,
    isTransforming,
    sync: viewportSync,
  } = useChartViewport({
    transformState,
    layout: viewportLayout,
    constraints: viewportConstraints,
    settings: viewportSettings.settings,
    appliedLayout: appliedViewportLayout,
    canFollow,
  });

  // Follow mode: the newest x and the map from x to the window, sent to the
  // viewport on the UI thread once per commit. It moves the view there on
  // every frame; a commit never moves it.
  const followData = React.useMemo(() => {
    if (!follow || !transformState) return null;
    const { left, width } = viewportLayout;
    if (!(width > 0)) return null;
    const end = xScale(follow.anchor);
    const start = xScale(follow.anchor - follow.span);
    return {
      newest: follow.newest,
      target: follow.target,
      anchor: follow.anchor,
      perX: (end - start) / (follow.span * width),
      anchorAt: (end - left) / width,
    };
  }, [follow, transformState, viewportLayout, xScale]);
  React.useEffect(() => {
    if (followData) {
      runOnUI(dispatchViewport)({ type: "FOLLOW_DATA", ...followData });
    }
  }, [followData, dispatchViewport]);

  /**
   * The viewport actions. setViewport converts data units on the JS thread,
   * where the scales are, reading the latest ones when called; from a
   * worklet it goes there first.
   */
  const viewportActionsRef = React.useRef({
    transformState,
    xScale,
    yScale: primaryYScale,
    layout: viewportLayout,
    dispatch: dispatchViewport,
  });
  React.useEffect(() => {
    viewportActionsRef.current = {
      transformState,
      xScale,
      yScale: primaryYScale,
      layout: viewportLayout,
      dispatch: dispatchViewport,
    };
  }, [transformState, xScale, primaryYScale, viewportLayout, dispatchViewport]);
  const dispatchViewportAction = React.useCallback(
    (event: ViewportEvent) => {
      const latest = viewportActionsRef.current;
      if (!latest.transformState) {
        warnPressAction(
          "CartesianChart: setViewport and resetViewport need a transformState; without one they do nothing.",
        );
        return;
      }
      runOnUI(latest.dispatch)(event);
    },
    [warnPressAction],
  );
  const setViewportFromJS = React.useCallback(
    (window: ViewportInput, duration: number) => {
      const { xScale: x, yScale: y, layout } = viewportActionsRef.current;
      const converted = getViewportWindow({
        window,
        layout,
        xScale: x,
        yScale: y,
      });
      if (!converted) {
        warnPressAction(
          "CartesianChart: setViewport was called with a reversed or non-finite window, or before the chart was laid out; it does nothing.",
        );
        return;
      }
      dispatchViewportAction({
        type: "SET_WINDOW",
        window: converted,
        duration,
      });
    },
    [warnPressAction, dispatchViewportAction],
  );
  const hasTransformState = transformState !== undefined;
  const viewportActions = React.useMemo(
    () => ({
      setViewport: (window: ViewportInput, options?: ViewportMoveOptions) => {
        "worklet";
        const { x, y } = window;
        runOnJS(setViewportFromJS)(
          {
            // A Date made on the UI runtime does not cross to JS as one.
            x: x ? [Number(x[0]), Number(x[1])] : undefined,
            y: y ? [Number(y[0]), Number(y[1])] : undefined,
          },
          getViewportDuration(options),
        );
      },
      resetViewport: (options?: ViewportMoveOptions) => {
        "worklet";
        const event = {
          type: "RESET" as const,
          duration: getViewportDuration(options),
        };
        if (!hasTransformState) {
          runOnJS(dispatchViewportAction)(event);
        } else if (globalThis._WORKLET) {
          dispatchViewport(event);
        } else {
          // JS can call these worklets too (actionsRef.value); the viewport
          // still steps on the UI runtime.
          runOnUI(dispatchViewport)(event);
        }
      },
    }),
    [
      setViewportFromJS,
      dispatchViewportAction,
      hasTransformState,
      dispatchViewport,
    ],
  );
  const jsViewportActions = React.useMemo(
    () => ({
      setViewport: (window: ViewportInput, options?: ViewportMoveOptions) => {
        setViewportFromJS(window, getViewportDuration(options));
      },
      resetViewport: (options?: ViewportMoveOptions) => {
        dispatchViewportAction({
          type: "RESET",
          duration: getViewportDuration(options),
        });
      },
    }),
    [setViewportFromJS, dispatchViewportAction],
  );

  return {
    dispatchViewport,
    isTransforming,
    viewportActions,
    jsViewportActions,
    viewportSync,
  };
};
