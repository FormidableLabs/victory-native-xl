import React, {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  runOnJS,
  type SharedValue,
  useAnimatedReaction,
  useSharedValue,
} from "react-native-reanimated";
import { getTransformComponents } from "../../utils/transform";
import {
  nextTransformGeneration,
  type TransformGeneration,
} from "../../shared/viewport/transformGeneration";
import type { ViewportLayout } from "../../shared/viewport/viewportMath";
import type { ChartTransformState } from "../../shared/viewport/useChartTransformState";
import {
  type ChartPlotMatrix,
  readChartMatrix,
  useChartPlotMatrix,
} from "../../shared/viewport/useChartViewport";

export type CartesianTransformContextValue = {
  k: number;
  kx: number;
  ky: number;
  tx: number;
  ty: number;
};

const CartesianTransformContext = createContext<
  CartesianTransformContextValue | undefined
>(undefined);

type CartesianTransformValueProviderProps = PropsWithChildren<{
  value: CartesianTransformContextValue;
}>;

export const CartesianTransformValueProvider = ({
  value,
  children,
}: CartesianTransformValueProviderProps) => {
  return (
    <CartesianTransformContext.Provider value={value}>
      {children}
    </CartesianTransformContext.Provider>
  );
};

type TransformComponents = ReturnType<typeof getTransformComponents>;

const toContextValue = ({
  scaleX,
  scaleY,
  translateX,
  translateY,
}: TransformComponents): CartesianTransformContextValue => ({
  k: scaleX,
  kx: scaleX,
  ky: scaleY,
  tx: translateX,
  ty: translateY,
});

// What a chart without a transform state, or one that was not panned or
// zoomed yet, is transformed by.
const IDENTITY = toContextValue(getTransformComponents(undefined));

const isSameTransform = (
  a: CartesianTransformContextValue,
  b: CartesianTransformContextValue,
) =>
  a.k === b.k &&
  a.kx === b.kx &&
  a.ky === b.ky &&
  a.tx === b.tx &&
  a.ty === b.ty;

/**
 * `layout`: the plot layout the chart's viewport last applied, written on the
 * UI thread together with the matrix. `chart`: the matrix the chart draws,
 * made from that layout.
 */
export type CartesianViewportLayout = {
  layout: SharedValue<ViewportLayout | null>;
  chart: ChartPlotMatrix;
};

type CartesianTransformSyncProps = {
  transformState: ChartTransformState;
  viewport: CartesianViewportLayout;
  onChange: (transform: CartesianTransformContextValue) => void;
};

/**
 * Reports the chart's transform to the JS thread as it changes. It renders
 * nothing: it is a component so that a chart without a transform state does
 * not set up an animated reaction at all.
 *
 * The transform reaches React at the axes' tick cadence, not every frame:
 * only when the visible window leaves the range the rendered ticks cover,
 * its span changes by more than SPAN_TOLERANCE, or the plot layout changes,
 * and whenever the window moved and the phase is "idle" (axisTransform.ts),
 * so it is exact at rest. The transform sent is this chart's own:
 * transformState.matrix is made for one chart's plot (the first synced chart
 * with a layout), and the gate makes the matrix that shows the same window
 * on this chart's plot. Frame-accurate readers use transformState.window.
 */
const CartesianTransformSync = ({
  transformState,
  viewport,
  onChange,
}: CartesianTransformSyncProps) => {
  const { matrix, phase } = transformState;
  const { layout } = viewport;
  const { sources } = viewport.chart;

  // Reanimated warns about a shared value read during render, so the first
  // read of the matrix is in an effect. The read is the chart's own matrix:
  // at mount that is the state's (no layout is applied yet), and for a chart
  // that moves to another state it is that state's window on the chart's
  // plot, which the gate below would not send again at rest.
  useEffect(() => {
    onChange(toContextValue(getTransformComponents(readChartMatrix(sources))));
  }, [sources, onChange]);
  // Without a transform state, the chart is not transformed anymore.
  useEffect(() => () => onChange(IDENTITY), [onChange]);

  const plot = sources.plot;
  const generation = useSharedValue<TransformGeneration | null>(null);
  useAnimatedReaction(
    () => ({
      matrix: matrix.value,
      plot: plot ? plot.value : null,
      layout: layout.value,
      phase: phase.value,
    }),
    (current) => {
      const next = nextTransformGeneration(generation.value, current);
      if (next === null) return;
      generation.value = next;
      const { kx, ky, tx, ty } = next.transform;
      runOnJS(onChange)({ k: kx, kx, ky, tx, ty });
    },
  );

  return null;
};

/**
 * Tracks the chart's transform on the JS thread. `transform` is what
 * `CartesianTransformValueProvider` provides to the content of the chart,
 * and `transformSync` is the element that keeps it up to date, to render
 * next to the chart. It is `null` for a chart without a transform state,
 * which then does no work for pan and zoom. `viewport` connects the chart's
 * viewport to the matrix it draws.
 */
export const useCartesianTransform = (transformState?: ChartTransformState) => {
  const [transform, setTransform] = useState(IDENTITY);

  // Keeping the current value when nothing changed avoids rendering the
  // chart a second time on mount.
  const onChange = useCallback((next: CartesianTransformContextValue) => {
    setTransform((current) =>
      isSameTransform(current, next) ? current : next,
    );
  }, []);

  // A transformState object can be new on every render; its matrix is the
  // stable part.
  const matrix = transformState?.matrix;
  const viewportLayout = useSharedValue<ViewportLayout | null>(null);
  const chart = useChartPlotMatrix(matrix, viewportLayout);
  const viewport = useMemo(
    () => ({ layout: viewportLayout, chart }),
    [viewportLayout, chart],
  );

  const transformSync = transformState ? (
    <CartesianTransformSync
      transformState={transformState}
      viewport={viewport}
      onChange={onChange}
    />
  ) : null;

  return { transform, transformSync, viewport };
};

export const useCartesianTransformContext = () => {
  const context = useContext(CartesianTransformContext);

  if (context === undefined) {
    throw new Error(
      "useCartesianTransformContext must be used inside a CartesianChart",
    );
  }

  return context;
};
