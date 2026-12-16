import * as React from "react";
import { Group, type CanvasRef } from "react-native-skia";
import { useDerivedValue } from "react-native-reanimated";
import type {
  BoundaryValue,
  CartesianChartRenderArg,
  InputFields,
  NumericalFields,
  ChartBounds,
  ChartScale,
} from "../types";
import type {
  CartesianActionsHandle,
  CartesianActionsRef,
  CartesianChartDynamicOrientationProps,
  CartesianChartHorizontalProps,
  CartesianChartProps,
  CartesianChartRef,
  CartesianChartVerticalProps,
} from "./CartesianChart.types";
import { isSameScale } from "./utils/scales/isSameScale";
import { asNumber } from "../utils/asNumber";
import { createLazyRecord } from "../utils/createLazyRecord";
import { mapNonEmpty } from "../utils/tuples";
import { tagPointDatum } from "./utils/data/pointDatum";
import { getKeyYAxis, tagPointYAxis } from "./utils/data/pointYAxis";
import { toDataIndex } from "./utils/data/dataOrder";
import { useFunctionRef } from "../hooks/useFunctionRef";
import {
  isSameElements,
  isSamePlainValue,
  useStableValue,
} from "../hooks/useStableValue";
import { CartesianChartProvider } from "./contexts/CartesianChartContext";
import { CategoryBandProvider } from "./contexts/CategoryBandContext";
import { CartesianAxes } from "./components/CartesianAxes";
import { useBuildChartAxis } from "./hooks/useBuildChartAxis";
import { useCartesianChartData } from "./hooks/useCartesianChartData";
import { useCartesianPress } from "./hooks/useCartesianPress";
import type { ChartPressState } from "./hooks/useChartPressState";
import { useCartesianViewport } from "./hooks/useCartesianViewport";
import { useCartesianFollow } from "./hooks/useCartesianFollow";
import { CartesianAxisTransformContext } from "./contexts/CartesianAxisTransformContext";
import { useCartesianAxisTransformValue } from "./hooks/useCartesianAxisTransformValue";
import {
  CartesianTransformValueProvider,
  useCartesianTransform,
} from "./contexts/CartesianTransformContext";
import { CartesianGeometryContext } from "./contexts/CartesianGeometryContext";
import { CartesianHitShapeProvider } from "./contexts/CartesianHitShapeContext";
import { inverseForFixedGeometry } from "./utils/marks/fixedGeometry";
import { GestureHandler } from "../shared/GestureHandler";
import { ChartWrapper } from "../shared/ChartWrapper";
import { useChartCanvasSize } from "../shared/useChartCanvasSize";
import { useChartActionsHandle } from "../shared/useChartActionsHandle";
import { composeChartGestures } from "../shared/composeChartGestures";
import {
  type BridgedContext,
  useContextBridge,
} from "../shared/useContextBridge";
import { boundsToClip } from "../utils/boundsToClip";
import { isDeepEqual } from "../utils/isDeepEqual";
import { useWarnOnce } from "../shared/press/usePressMachine";
import { identity4 } from "../utils/transform";
import { createSafeZoomTransform } from "./utils/scales/createSafeZoomTransform";

export type {
  CartesianActionsHandle,
  CartesianActionsRef,
  CartesianChartProps,
  CartesianChartRef,
  ChartTransformConfig,
  ViewportMoveOptions,
} from "./CartesianChart.types";

export function CartesianChart<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
>(props: CartesianChartHorizontalProps<RawData, XK, YK>): React.ReactElement;
export function CartesianChart<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
>(props: CartesianChartVerticalProps<RawData, XK, YK>): React.ReactElement;
export function CartesianChart<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
>(
  props: CartesianChartDynamicOrientationProps<RawData, XK, YK>,
): React.ReactElement;
export function CartesianChart<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
>(props: CartesianChartProps<RawData, XK, YK>) {
  return <CartesianChartContent {...props} />;
}

/**
 * Only this component subscribes to the bridged contexts: when one of them
 * changes, the canvas gets the new value without the chart itself having to
 * render again.
 */
function CartesianCanvas({
  children,
  contexts,
  ...props
}: React.PropsWithChildren<
  Pick<
    React.ComponentProps<typeof ChartWrapper>,
    | "isHeadless"
    | "explicitSize"
    | "onLayout"
    | "hasMeasuredLayoutSize"
    | "canvasSize"
    | "canvasRef"
    | "gestureOverlay"
  > & { contexts?: readonly BridgedContext[] }
>) {
  const bridge = useContextBridge(contexts);

  return <ChartWrapper {...props} chartContent={bridge(children)} />;
}

function CartesianChartContent<
  RawData extends Record<string, unknown>,
  XK extends keyof InputFields<RawData>,
  YK extends keyof NumericalFields<RawData>,
>({
  data,
  xKey,
  yKeys: yKeysProp,
  orientation = "vertical",
  padding,
  domainPadding,
  children,
  renderOutside = () => null,
  axisOptions,
  domain,
  chartPressState,
  chartPressConfig,
  gestureHandlerConfig,
  onChartBoundsChange,
  onScaleChange,
  gestureLongPressDelay = 100,
  xAxis,
  yAxis,
  frame,
  transformState,
  transformConfig,
  customGestures,
  actionsRef,
  viewport,
  categoryLayout = "point",
  ref,
  explicitSize,
  headless,
  contexts,
}: CartesianChartProps<RawData, XK, YK>) {
  // An inline yKeys is a new array each render; every memo that lists it
  // (the transform, the render args, the press state) sees one identity.
  const yKeys = useStableValue(yKeysProp, isSameElements);
  const { size, hasMeasuredLayoutSize, onLayout, isHeadless } =
    useChartCanvasSize({ explicitSize, headless });
  const chartBoundsRef = React.useRef<ChartBounds | undefined>(undefined);
  const xScaleRef = React.useRef<ChartScale | undefined>(undefined);
  const yScaleRef = React.useRef<ChartScale | undefined>(undefined);
  const canvasRef = React.useRef<CanvasRef | null>(null);
  const normalizedAxisProps = useBuildChartAxis<RawData, XK, YK>({
    xAxis,
    yAxis,
    frame,
    yKeys,
    orientation,
    axisOptions,
  });
  const axisScales = axisOptions?.axisScales;

  // create a zoom transform object based on the current transform state. This
  // is used for rescaling the X and Y axes.
  const {
    transform,
    transformSync,
    viewport: viewportLayout,
  } = useCartesianTransform(transformState);
  const zoomX = React.useMemo(
    () => createSafeZoomTransform(transform.k, transform.tx, transform.ty),
    [transform.k, transform.tx, transform.ty],
  );
  const zoomY = React.useMemo(
    () => createSafeZoomTransform(transform.ky, transform.tx, transform.ty),
    [transform.ky, transform.tx, transform.ty],
  );
  // The matrix this chart draws: the transformState's window on the chart's
  // own plot. Charts that share a state share the window, not the pixels.
  const chartMatrix = transformState ? viewportLayout.chart : undefined;
  // The axes are rendered for this transform; on the UI thread they follow
  // the live matrix from it (AxisTickGroup).
  const liveMatrix = chartMatrix?.live;
  const axisTransform = useCartesianAxisTransformValue(liveMatrix, transform);

  // Follow mode fixes the x base, so only the window moves with the data.
  const {
    viewport: baseViewport,
    follow,
    canFollow,
  } = useCartesianFollow({
    follow: transformState?.follow,
    data,
    xKey,
    viewport,
    orientation,
    xScale: xAxis?.scale,
    legacyXScale: axisScales?.xAxisScale,
  });

  const xScaleProp = xAxis?.scale;
  const {
    yAxes,
    xScale,
    chartBounds,
    isNumericalData,
    isDateColumn,
    xScaleType,
    xTicksNormalized,
    xTickCount,
    xLabelFit,
    bandStep,
    _tData,
    viewportMs,
    warnScaleOnce,
  } = useCartesianChartData<RawData, XK, YK>({
    data,
    xKey,
    yKeys,
    orientation,
    padding,
    domainPadding,
    domain,
    viewport: baseViewport,
    size,
    normalizedAxisProps,
    axisScales,
    categoryLayout,
    xScaleProp,
  });

  const primaryYAxis = yAxes[0];
  const primaryYScale = primaryYAxis.yScale;
  const yScales = React.useMemo(
    () => mapNonEmpty(yAxes, ({ yScale }) => yScale),
    [yAxes],
  );

  // Development warnings from the press actions, the selection, the
  // config and the viewport, once per message per chart.
  const warnPressAction = useWarnOnce();
  const {
    dispatchPress,
    pressModel,
    pressActions,
    jsPressActions,
    hitShapeRegistry,
    registersHitShapes,
    hoverEnabled,
    pressPanConfig,
    pressSync,
  } = useCartesianPress<RawData, XK, YK>({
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
  });

  const transformMatrix = chartMatrix?.live;

  // Under geometry "fixed" the marks drawn under the matrix map their
  // geometry through it and draw under its inverse. One
  // inverse per chart, derived on the UI thread; under "scale" it reads no
  // matrix, so it never runs again. The context value is memoized because
  // every mark reads it.
  const fixedMatrix =
    transformConfig?.geometry === "fixed" ? transformMatrix : undefined;
  const inverseMatrix = useDerivedValue(() =>
    inverseForFixedGeometry(fixedMatrix ? fixedMatrix.value : identity4),
  );
  const geometry = React.useMemo(
    () =>
      fixedMatrix ? { matrix: fixedMatrix, inverse: inverseMatrix } : null,
    [fixedMatrix, inverseMatrix],
  );

  const {
    dispatchViewport,
    isTransforming,
    viewportActions,
    jsViewportActions,
    viewportSync,
  } = useCartesianViewport<RawData, XK, YK>({
    yKeys,
    orientation,
    transformState,
    transformConfig,
    appliedViewportLayout: viewportLayout.layout,
    chartBounds,
    xScale,
    primaryYScale,
    isNumericalData,
    bandStep,
    _tData,
    warnPressAction,
    follow,
    canFollow: canFollow && isNumericalData,
  });
  const chartActions = React.useMemo(
    () => ({ ...pressActions, ...viewportActions }),
    [pressActions, viewportActions],
  );
  const jsChartActions = React.useMemo(
    () => ({ ...jsPressActions, ...jsViewportActions }),
    [jsPressActions, jsViewportActions],
  );

  type HandlePressState =
    | ChartPressState<{
        x: BoundaryValue<InputFields<RawData>[XK]>;
        y: Record<YK, number>;
      }>
    | undefined;
  useChartActionsHandle<CartesianActionsHandle<HandlePressState>>({
    // Each `ref` and `actionsRef` spelling gets the same handle; TypeScript
    // cannot match the press-state type argument across the union by itself.
    // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- one handle serves every ref spelling.
    ref: ref as React.Ref<CartesianChartRef<HandlePressState>>,
    canvasRef,
    // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- one handle serves every ref spelling.
    actionsRef: actionsRef as CartesianActionsRef<HandlePressState> | undefined,
    chartActions,
    jsChartActions,
  });

  /**
   * Allow end-user to request "raw-ish" data for a given yKey.
   * Generate this on demand using a proxy.
   */
  type PointsArg = CartesianChartRenderArg<RawData, YK>["points"];
  const points = React.useMemo<PointsArg>(
    () =>
      createLazyRecord(yKeys, (key) => {
        // A key's pixels come from the last y axis that lists it (all keys
        // when an axis lists none); bars take that axis's scale.
        const yAxis =
          orientation === "horizontal" ? 0 : getKeyYAxis(yAxes, String(key));
        return _tData.ix.map((x, i) => {
          const point = {
            x:
              orientation === "horizontal"
                ? asNumber(_tData.y[key].o[i])
                : asNumber(_tData.ox[i]),
            xValue: x,
            y:
              orientation === "horizontal"
                ? asNumber(_tData.ox[i])
                : _tData.y[key].o[i],
            yValue: _tData.y[key].i[i],
          };
          // Marks and hit shapes read the index in `data` a point came
          // from, also from a sliced array.
          tagPointYAxis(point, yAxis);
          return tagPointDatum(point, toDataIndex(_tData.dataOrder, i));
        });
      }),
    [_tData, orientation, yAxes, yKeys],
  );

  // On bounds change, emit
  const onChartBoundsRef = useFunctionRef(onChartBoundsChange);
  React.useEffect(() => {
    if (!isDeepEqual(chartBounds, chartBoundsRef.current)) {
      chartBoundsRef.current = chartBounds;
      onChartBoundsRef.current?.(chartBounds);
    }
  }, [chartBounds, onChartBoundsRef]);

  // Report the rescaled scales when their domain, range, outputs or ticks
  // (by default and at the axis's tick count) change by value. The refs
  // hold the last reported (rescaled) scales, the same thing compared, so
  // an unchanged transform does not report again.
  const onScaleRef = useFunctionRef(onScaleChange);
  const xScaleTickCount = normalizedAxisProps.xAxis.tickCount;
  const yScaleTickCount = normalizedAxisProps.yAxes[0].tickCount;
  React.useEffect(() => {
    const rescaledX = zoomX.rescaleX(xScale);
    const rescaledY = zoomY.rescaleY(primaryYScale);
    if (
      !isSameScale(xScaleRef.current, rescaledX, xScaleTickCount) ||
      !isSameScale(yScaleRef.current, rescaledY, yScaleTickCount)
    ) {
      xScaleRef.current = rescaledX;
      yScaleRef.current = rescaledY;
      onScaleRef.current?.(rescaledX, rescaledY);
    }
  }, [
    onScaleChange,
    onScaleRef,
    xScale,
    zoomX,
    zoomY,
    primaryYScale,
    xScaleTickCount,
    yScaleTickCount,
  ]);

  // The axes draw with the scales rescaled by the transform the chart
  // rendered for. The scales passed to onScaleChange are separate copies,
  // so a caller that changes one does not move the axes.
  const rescaledPrimaryYScale = React.useMemo(
    () => zoomY.rescaleY(primaryYScale),
    [zoomY, primaryYScale],
  );

  // A readonly `tickValues` input can reach the transform's ticks as it is,
  // and the render arg types its ticks as mutable arrays: pass copies.
  const xTicks = React.useMemo(() => [...xTicksNormalized], [xTicksNormalized]);
  const primaryYTicks = primaryYAxis.yTicksNormalized;
  const yTicks = React.useMemo(() => [...primaryYTicks], [primaryYTicks]);

  const renderArg: CartesianChartRenderArg<RawData, YK> = {
    xScale,
    xTicks,
    yScale: primaryYScale,
    yTicks,
    chartBounds,
    canvasSize: size,
    points,
  };

  const clipRect = boundsToClip(chartBounds);

  // The chart's own contexts are provided inside the canvas, where they are
  // read: context does not cross from the app's renderer into the canvas.
  const chartContent = (
    <CartesianTransformValueProvider value={transform}>
      <CartesianAxisTransformContext.Provider value={axisTransform}>
        <CartesianChartProvider
          yScale={primaryYScale}
          yScales={yScales}
          xScale={xScale}
          orientation={orientation}
        >
          <CategoryBandProvider value={bandStep}>
            <CartesianAxes<RawData, XK, YK>
              hasMeasuredLayoutSize={hasMeasuredLayoutSize}
              hasAxisOptions={Boolean(axisOptions)}
              hasXAxis={Boolean(xAxis)}
              xTickCount={xTickCount}
              xLabelFit={xLabelFit}
              hasYAxis={Boolean(yAxis?.length)}
              hasFrame={Boolean(frame)}
              normalizedAxisProps={normalizedAxisProps}
              yAxes={yAxes}
              orientation={orientation}
              transformed={Boolean(transformState)}
              xScale={xScale}
              primaryYScale={primaryYScale}
              rescaledPrimaryYScale={rescaledPrimaryYScale}
              zoomX={zoomX}
              zoomY={zoomY}
              ix={_tData.ix}
              isDateColumn={isDateColumn}
              isNumericalData={isNumericalData}
              xScaleType={xScaleType}
              viewportMs={viewportMs}
              chartBounds={chartBounds}
            />
            <Group clip={clipRect}>
              <Group matrix={transformMatrix}>
                <CartesianGeometryContext.Provider value={geometry}>
                  <CartesianHitShapeProvider
                    value={registersHitShapes ? hitShapeRegistry : undefined}
                  >
                    {hasMeasuredLayoutSize && children(renderArg)}
                  </CartesianHitShapeProvider>
                </CartesianGeometryContext.Provider>
              </Group>
            </Group>
            {hasMeasuredLayoutSize && renderOutside?.(renderArg)}
          </CategoryBandProvider>
        </CartesianChartProvider>
      </CartesianAxisTransformContext.Provider>
    </CartesianTransformValueProvider>
  );

  // The gestures are built once per change of what they read, so the
  // gesture handler keeps them over a render with equal props. The configs
  // are usually inline literals, so they are compared by value.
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
                  gestureLongPressDelay: gestureLongPressDelay,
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
      gestureLongPressDelay,
      hoverEnabled,
      isHeadless,
      dispatchPress,
      isTransforming,
    ],
  );

  // A headless chart builds its gestures, but mounts no detector.
  const gestureOverlay =
    isHeadless || !composed ? undefined : (
      <GestureHandler config={gestureHandlerConfig} gesture={composed} />
    );

  return (
    <>
      {transformSync}
      {viewportSync}
      {pressSync}
      <CartesianCanvas
        isHeadless={isHeadless}
        explicitSize={explicitSize}
        onLayout={onLayout}
        hasMeasuredLayoutSize={hasMeasuredLayoutSize}
        canvasSize={size}
        canvasRef={canvasRef}
        gestureOverlay={gestureOverlay}
        contexts={contexts}
      >
        {chartContent}
      </CartesianCanvas>
    </>
  );
}
