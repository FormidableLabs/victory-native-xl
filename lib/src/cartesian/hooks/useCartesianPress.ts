import * as React from "react";
import { runOnJS, runOnUI, useSharedValue } from "react-native-reanimated";
import type {
  BoundaryValue,
  InputFields,
  NumericalFields,
  TransformedData,
} from "../../types";
import type { CartesianChartProps } from "../CartesianChart.types";
import { isSameChartPressPanConfig } from "../../shared/press/applyChartPressPanConfig";
import {
  type ChartPressLayout,
  createChartPressTouchHandler,
} from "../utils/press/applyChartPressTouch";
import { createCartesianPressAdapter } from "../utils/press/cartesianPressAdapter";
import {
  type ChartPressOptions,
  DEFAULT_CHART_PRESS_OPTIONS,
  getChartHitMode,
  getChartPressConfigWarnings,
  getChartTapOptions,
} from "../utils/press/chartPressSelection";
import { getValueAxisInverse } from "../utils/press/getTouchDomainValue";
import { getKeyYAxis } from "../utils/data/pointYAxis";
import { makeEmptySeries } from "../../utils/readField";
import {
  hasPressDataChanged,
  type PressDataContent,
} from "../../shared/press/hasPressDataChanged";
import { useStableValue } from "../../hooks/useStableValue";
import { isHoverEnabled } from "../../shared/press/isHoverEnabled";
import { getPressStateIndex } from "../../shared/press/pressStates";
import { usePressMachine } from "../../shared/press/usePressMachine";
import { useCartesianHitShapeRegistry } from "../contexts/CartesianHitShapeContext";
import type { ChartPressState } from "./useChartPressState";
import {
  type ChartPlotMatrix,
  readChartMatrix,
} from "../../shared/viewport/useChartViewport";
import type { useCartesianChartData } from "./useCartesianChartData";

const HANDLE_TOUCH_DEPRECATED =
  "CartesianChart: actions.handleTouch is deprecated; use selectAt, which does the same.";
const NO_HIT_SHAPES =
  "CartesianChart: a chartPressConfig.tap.target tap found no shape to hit. Only Bar, StackedBar, BarGroup, their horizontal variants, Candlestick and Scatter are tap targets.";

type ChartProps<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
> = CartesianChartProps<RawData, XK, YK>;
type ChartData<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
> = ReturnType<typeof useCartesianChartData<RawData, XK, YK>>;

/**
 * A Cartesian chart's presses: it publishes the transformed data and the
 * hit layout to the UI thread, runs the chart's press states on the shared
 * press machine, and builds the press actions for the chart's handle, as
 * worklets and from JS.
 */
export const useCartesianPress = <
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
>({
  xKey,
  yKeys,
  orientation,
  chartPressState,
  chartPressConfig,
  transformState,
  transformConfig,
  chartMatrix,
  chartBounds,
  xScale,
  xScaleType,
  yAxes,
  _tData,
  warnScaleOnce,
  warnPressAction,
}: {
  xKey: XK;
  yKeys: readonly YK[];
  orientation: "vertical" | "horizontal";
  chartPressState: ChartProps<RawData, XK, YK>["chartPressState"];
  chartPressConfig: ChartProps<RawData, XK, YK>["chartPressConfig"];
  transformState: ChartProps<RawData, XK, YK>["transformState"];
  transformConfig: ChartProps<RawData, XK, YK>["transformConfig"];
  chartMatrix: ChartPlotMatrix | undefined;
  chartBounds: ChartData<RawData, XK, YK>["chartBounds"];
  xScale: ChartData<RawData, XK, YK>["xScale"];
  xScaleType: ChartData<RawData, XK, YK>["xScaleType"];
  yAxes: ChartData<RawData, XK, YK>["yAxes"];
  _tData: ChartData<RawData, XK, YK>["_tData"];
  warnScaleOnce: (warning: string | undefined) => void;
  warnPressAction: (message: string) => void;
}) => {
  const matrixSources = chartMatrix?.sources;

  const tData = useSharedValue<TransformedData<YK>>({
    ix: [],
    ox: [],
    y: makeEmptySeries(yKeys),
  });

  /**
   * Press handling: one reducer on the UI thread owns the press lifecycle
   * (`reduceChartPress`). The gesture callbacks and a reaction on the
   * published data, layout, and transform dispatch events into it; the JS
   * thread only publishes and never writes press state.
   */
  // What the hit test reads besides tData, published with it. The value
  // axis's inverse (endpoints, or a factory's table) is built here so no
  // scale enters a worklet.
  const hitMode = getChartHitMode(chartPressConfig?.hitMode);
  const pressLayout = useSharedValue<ChartPressLayout>({
    orientation,
    hitMode,
    yKeys: [],
    valueAxis: { range: [0, 0], domain: [0, 0], type: "linear" },
  });
  // Bumped when the published data content changes (DATA_CHANGED), and for
  // every other republish of tData (LAYOUT_CHANGED). A new `data` array with
  // the same content is a republish, and the first publish after mount is not
  // a change, so neither resets an idle press state.
  const dataVersion = useSharedValue(0);
  const layoutVersion = useSharedValue(0);
  const publishedRef = React.useRef<{
    content: PressDataContent;
    dataVersion: number;
    layoutVersion: number;
  } | null>(null);

  React.useEffect(() => {
    // A vertical chart reads a stacked press on the y axis that places the
    // first y key, and stacks only the keys that axis places: values on
    // another axis are in other units.
    const stackAxis =
      orientation === "horizontal" ? 0 : getKeyYAxis(yAxes, String(yKeys[0]));
    const stackKeys = yKeys.filter(
      (key) =>
        orientation === "horizontal" ||
        getKeyYAxis(yAxes, String(key)) === stackAxis,
    );
    const stackYAxis = yAxes[stackAxis] ?? yAxes[0];
    const { valueAxis, warning } = getValueAxisInverse({
      orientation,
      chartBounds,
      xScale,
      xScaleType,
      yScale: stackYAxis.yScale,
      yScaleType: stackYAxis.scaleType,
      yAxisIndex: stackAxis,
    });
    warnScaleOnce(warning);
    tData.value = _tData;
    // A hitMode change is a republish (LAYOUT_CHANGED): live slots re-hit
    // with the new rule and selections stay.
    pressLayout.value = {
      orientation,
      hitMode,
      yKeys,
      stackKeys,
      valueAxis,
    };

    const content: PressDataContent = {
      xKey: String(xKey),
      yKeys,
      ix: _tData.ix,
      y: _tData.y,
      order: _tData.dataOrder?.toData,
    };
    const published = publishedRef.current;
    if (!published) {
      publishedRef.current = { content, dataVersion: 0, layoutVersion: 0 };
    } else if (hasPressDataChanged(published.content, content)) {
      published.content = content;
      published.dataVersion += 1;
      dataVersion.value = published.dataVersion;
    } else {
      published.content = content;
      published.layoutVersion += 1;
      layoutVersion.value = published.layoutVersion;
    }
  }, [
    _tData,
    tData,
    pressLayout,
    dataVersion,
    layoutVersion,
    xKey,
    yKeys,
    orientation,
    hitMode,
    chartBounds,
    xScale,
    xScaleType,
    yAxes,
    warnScaleOnce,
  ]);

  // The chartPressConfig options the reducer reads, and the plot rectangle
  // for the tap hit. The config is usually an inline literal, so it is
  // compared by value.
  const tapOptions = getChartTapOptions(chartPressConfig?.tap);
  const tapEnabled = tapOptions.enabled;
  const tapMaxDistance = tapOptions.maxDistance;
  const tapTarget = tapOptions.target;
  const selectOnRelease = chartPressConfig?.selectOnRelease === true;
  const hoverEnabled = isHoverEnabled(chartPressConfig?.hover);
  // A second finger before the press activates goes to the pinch.
  const pinchEnabled =
    transformState !== undefined && transformConfig?.pinch?.enabled !== false;
  const fixedGeometry = transformConfig?.geometry === "fixed";
  const pressOptions = useSharedValue<ChartPressOptions>(
    DEFAULT_CHART_PRESS_OPTIONS,
  );
  // The shapes a tap with a target hits. Marks build and register them only
  // then, on a chart with a press state.
  const hitShapeRegistry = useCartesianHitShapeRegistry();
  const hitShapes = hitShapeRegistry.shapes;
  const registersHitShapes = tapTarget !== undefined && chartPressState != null;
  React.useEffect(() => {
    pressOptions.value = {
      ...DEFAULT_CHART_PRESS_OPTIONS,
      tap: {
        enabled: tapEnabled,
        maxDistance: tapMaxDistance,
        target: tapTarget,
      },
      selectOnRelease,
      hover: hoverEnabled,
      pinchEnabled,
      plotBounds: {
        left: chartBounds.left,
        right: chartBounds.right,
        top: chartBounds.top,
        bottom: chartBounds.bottom,
      },
      fixedGeometry,
    };
  }, [
    pressOptions,
    tapEnabled,
    tapMaxDistance,
    tapTarget,
    selectOnRelease,
    hoverEnabled,
    pinchEnabled,
    fixedGeometry,
    chartBounds.left,
    chartBounds.right,
    chartBounds.top,
    chartBounds.bottom,
  ]);

  // Development warnings about chartPressConfig.
  const pressConfigWarnings = getChartPressConfigWarnings({
    tap: chartPressConfig?.tap,
    hitMode: chartPressConfig?.hitMode,
  }).join("\n");
  React.useEffect(() => {
    if (pressConfigWarnings) {
      for (const message of pressConfigWarnings.split("\n")) {
        warnPressAction(message);
      }
    }
  }, [pressConfigWarnings, warnPressAction]);

  /**
   * The press actions, as worklets. `selectAt` selects at a canvas point
   * for one of the chart's press states through the press machine and
   * writes the hit directly into any other state; `handleTouch` is its
   * deprecated alias. `select` and `clearSelection` change a press state's
   * selection. They read the published data when called, so a handle
   * obtained once keeps driving the current chart.
   */
  type PressStateInit = {
    x: BoundaryValue<InputFields<RawData>[XK]>;
    y: Record<YK, number>;
  };
  type PressState = ChartPressState<PressStateInit>;
  // Built from shared values only, so it keeps its identity.
  const pressAdapter = React.useMemo(
    () =>
      createCartesianPressAdapter<PressStateInit>({
        tData,
        pressLayout,
        pressOptions,
        hitShapes,
      }),
    [tData, pressLayout, pressOptions, hitShapes],
  );
  const {
    dispatchPress,
    pressModel,
    pressStates,
    activePressStates,
    pressActions: machineActions,
    jsPressActions: jsMachineActions,
    pressSync,
  } = usePressMachine({
    chartName: "CartesianChart",
    chartPressState,
    adapter: pressAdapter,
    dataVersion,
    layoutVersion,
    chartMatrix,
    warn: warnPressAction,
    noShapesWarning: NO_HIT_SHAPES,
  });
  const pressActions = React.useMemo(() => {
    // A user's worklet can call selectAt in the callback that moved the
    // viewport, so it reads the matrix from its sources, as dispatchPress
    // does.
    const touch = createChartPressTouchHandler<PressStateInit>(
      tData,
      pressLayout,
      matrixSources
        ? () => {
            "worklet";
            return readChartMatrix(matrixSources);
          }
        : undefined,
    );
    const selectAt = (state: PressState, x: number, y: number) => {
      "worklet";
      const index = getPressStateIndex(pressStates.value, state);
      if (index === -1) touch(state, x, y);
      else dispatchPress({ type: "SELECT_POINT", state: index, x, y });
    };
    return {
      selectAt,
      handleTouch: (state: PressState, x: number, y: number) => {
        "worklet";
        runOnJS(warnPressAction)(HANDLE_TOUCH_DEPRECATED);
        selectAt(state, x, y);
      },
      select: machineActions.select,
      clearSelection: machineActions.clearSelection,
    };
  }, [
    tData,
    pressLayout,
    matrixSources,
    pressStates,
    dispatchPress,
    warnPressAction,
    machineActions,
  ]);

  // From JS the actions run on the UI thread, where the press model lives.
  // A state that is not the chart's keeps selectAt's direct write, on the
  // calling thread.
  const pressActionsRef = React.useRef({ pressActions, activePressStates });
  React.useEffect(() => {
    pressActionsRef.current = { pressActions, activePressStates };
  }, [pressActions, activePressStates]);
  const jsPressActions = React.useMemo(() => {
    const selectAt = (state: PressState, x: number, y: number) => {
      const latest = pressActionsRef.current;
      if (latest.activePressStates.includes(state)) {
        runOnUI(latest.pressActions.selectAt)(state, x, y);
      } else {
        latest.pressActions.selectAt(state, x, y);
      }
    };
    return {
      selectAt,
      handleTouch: (state: PressState, x: number, y: number) => {
        warnPressAction(HANDLE_TOUCH_DEPRECATED);
        selectAt(state, x, y);
      },
      select: jsMachineActions.select,
      clearSelection: jsMachineActions.clearSelection,
    };
  }, [warnPressAction, jsMachineActions]);

  // The pan config is usually an inline literal, so it is compared by value.
  const pressPanConfig = useStableValue(
    chartPressConfig?.pan,
    isSameChartPressPanConfig,
  );

  return {
    dispatchPress,
    pressModel,
    pressActions,
    jsPressActions,
    hitShapeRegistry,
    registersHitShapes,
    hoverEnabled,
    pressPanConfig,
    pressSync,
  };
};
