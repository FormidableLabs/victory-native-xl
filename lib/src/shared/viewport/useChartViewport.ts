import * as React from "react";
import {
  makeMutable,
  runOnUI,
  type SharedValue,
  useAnimatedReaction,
  useDerivedValue,
  useSharedValue,
} from "react-native-reanimated";
import type { Matrix4 } from "react-native-skia";
import type { ChartTransformState } from "./useChartTransformState";
import { identity4 } from "../../utils/transform";
import {
  DEFAULT_VIEWPORT_SETTINGS,
  type ViewportEvent,
  type ViewportSettings,
} from "./reduceChartViewport";
import { sameViewportSettings } from "./viewportSettings";
import {
  applyViewportGroup,
  sameViewportLimits,
  type ViewportLimits,
  createViewportGroup,
  stepViewportGroup,
  type ViewportGroup,
} from "./viewportGroup";
import {
  isViewportLayoutMeasured,
  matrixOnPlot,
  sameConstraints,
  sameLayout,
  UNCONSTRAINED,
  type ViewportConstraints,
  type ViewportLayout,
} from "./viewportMath";
import type { ViewportDispatch } from "./transformGestures";

/**
 * The one viewport of a transformState and its settle loop, shared by every
 * chart on it. Keyed by the state's matrix (the value the charts share) and
 * kept beside the state, so that ChartTransformState, a public type users
 * may build by hand, has no field for it.
 */
type ViewportRecord = {
  group: SharedValue<ViewportGroup>;
  /** Which settle loop is current; a loop whose id is stale stops. */
  loop: SharedValue<number>;
  /**
   * The plot the state's matrix is made for (the reference chart's), or null
   * while no chart is on the state or none has had a plot yet. Written on the
   * UI thread only, by the step, together with the matrix.
   */
  plot: SharedValue<ViewportLayout | null>;
};
const records = new WeakMap<object, ViewportRecord>();
const viewportRecordFor = (matrix: SharedValue<Matrix4>) => {
  let record = records.get(matrix);
  if (!record) {
    record = {
      group: makeMutable<ViewportGroup>(createViewportGroup()),
      loop: makeMutable(0),
      plot: makeMutable<ViewportLayout | null>(null),
    };
    records.set(matrix, record);
  }
  return record;
};

/**
 * The three values a chart's matrix is made from: the state's matrix, the
 * plot that matrix is made for, and the plot the chart last stepped with.
 */
export type ChartPlotMatrixSources = {
  state: SharedValue<Matrix4> | undefined;
  plot: SharedValue<ViewportLayout | null> | undefined;
  applied: SharedValue<ViewportLayout | null>;
};

/**
 * The matrix a chart draws, read from its sources now: the state's matrix
 * shown on the chart's own plot. For a chart on the plot the matrix is made
 * for (a lone chart always is) it is the state's matrix object itself.
 * Call it where a mapper's value can be one pass old, as in a gesture
 * callback.
 */
export const readChartMatrix = (sources: ChartPlotMatrixSources): Matrix4 => {
  "worklet";
  const { state, plot, applied } = sources;
  if (!state) return identity4;
  return matrixOnPlot(state.value, plot ? plot.value : null, applied.value);
};

/** A chart's matrix: `live` for mappers, `sources` for a read at once. */
export type ChartPlotMatrix = {
  live: SharedValue<Matrix4>;
  sources: ChartPlotMatrixSources;
};

/**
 * The matrix a chart on a transformState draws. Charts that share a state
 * share its window; the state's matrix shows that window on one chart's
 * plot, so every other chart draws it through a matrix for its own plot.
 * `appliedLayout` is the value the chart passes to useChartViewport.
 *
 * `live` is a derived value, so mappers that read it (Skia props, axes,
 * reactions) run after it in the pass in which the step writes its sources.
 */
export const useChartPlotMatrix = (
  matrix: SharedValue<Matrix4> | undefined,
  appliedLayout: SharedValue<ViewportLayout | null>,
): ChartPlotMatrix => {
  const plot = React.useMemo(
    () => (matrix ? viewportRecordFor(matrix).plot : undefined),
    [matrix],
  );
  const sources = React.useMemo(
    () => ({ state: matrix, plot, applied: appliedLayout }),
    [matrix, plot, appliedLayout],
  );
  // Reanimated takes a mapper's inputs from the shared values its closure
  // holds. Without a matrix the closure holds none, so the mapper runs once
  // and never again.
  const mapperSources = matrix ? sources : null;
  const live = useDerivedValue(() =>
    mapperSources ? readChartMatrix(mapperSources) : identity4,
  );
  return React.useMemo(() => ({ live, sources }), [live, sources]);
};

/**
 * The limits each measured chart on a transformState asks for, by chart id,
 * and whether the development warning about a difference has been given.
 * Read and written on the JS thread only.
 */
type AskedLimits = { byChart: Map<string, ViewportLimits>; warned: boolean };
const askedLimits = new WeakMap<object, AskedLimits>();
const askedLimitsFor = (matrix: SharedValue<Matrix4>) => {
  let asked = askedLimits.get(matrix);
  if (!asked) {
    asked = { byChart: new Map(), warned: false };
    askedLimits.set(matrix, asked);
  }
  return asked;
};

/**
 * Connects the chart to its transformState's pan/zoom viewport: one model on
 * the UI thread (viewportGroup.ts) that the gestures of every chart on the
 * state, their layouts and constraints, and external writes to
 * `transformState.matrix` all go through. The JS thread only publishes the
 * chart's layout, constraints and settings; the model's step is the only
 * writer of the transform state.
 *
 * While the model settles, one requestAnimationFrame loop on the UI thread
 * feeds it SETTLE_FRAME; it runs only then. (useFrameCallback would do, but
 * starting it goes through the JS thread, so a settle could wait on a busy
 * JS thread to begin.) The chart whose step starts the settle starts the
 * loop. The loop holds only the state's shared values, so it runs on when
 * that chart unmounts and another chart still shows the state.
 *
 * On unmount the chart dispatches UNMOUNT: its gestures end, and when it was
 * the last chart on the state, so does the settle. A gesture callback that
 * arrives later does nothing. The effect's setup dispatches MOUNT, so a chart
 * whose effect runs again (a new transformState, Strict Mode) joins again.
 *
 * Returns the dispatch the pan and pinch gestures call, and whether this
 * chart's own pan or pinch is active (a worklet; the phase is shared by
 * every chart on the state).
 */
export const useChartViewport = ({
  transformState,
  layout,
  constraints = UNCONSTRAINED,
  settings = DEFAULT_VIEWPORT_SETTINGS,
  appliedLayout,
  canFollow = false,
}: {
  transformState: ChartTransformState | undefined;
  /** The base plot bounds in canvas pixels. */
  layout: ViewportLayout;
  /** Pan bounds and span limits in base-plot fractions. */
  constraints?: ViewportConstraints;
  /** Momentum, snap and overscroll (getViewportSettings). */
  settings?: ViewportSettings;
  /** Receives the layout the viewport applies, together with the matrix. */
  appliedLayout?: SharedValue<ViewportLayout | null>;
  /**
   * Whether the chart can follow its data (a vertical Cartesian chart whose
   * x axis places values by number). Only then does it read and write the
   * state's `follow.following`; a chart that cannot follow any more stops
   * being the group's follow source, so another chart's data moves the view.
   */
  canFollow?: boolean;
}): {
  dispatch: ViewportDispatch;
  isTransforming: () => boolean;
  /** Render it in the chart: it joins the viewport and keeps it current. */
  sync: React.ReactElement | null;
} => {
  const publishedLayout = useSharedValue<ViewportLayout>(layout);
  const publishedConstraints = useSharedValue<ViewportConstraints>(constraints);
  const publishedSettings = useSharedValue<ViewportSettings>(settings);
  const chartId = React.useId();
  // The shared values, not the object that wraps them: a hand-built
  // transformState can be a new object on every render, and a new `run`
  // would unmount and mount the viewport each time.
  const sharedMatrix = transformState?.matrix;
  const sharedWindow = transformState?.window;
  const sharedPhase = transformState?.phase;
  const panActive = transformState?.panActive;
  const zoomActive = transformState?.zoomActive;
  const following = canFollow ? transformState?.follow?.following : undefined;
  const record = React.useMemo(
    () => (sharedMatrix ? viewportRecordFor(sharedMatrix) : null),
    [sharedMatrix],
  );
  const group = record?.group;
  const loop = record?.loop;
  const plot = record?.plot;

  // Synced charts run with the first chart's limits, so another chart's
  // own limits do nothing: say so once per transformState.
  const measured = isViewportLayoutMeasured(layout);
  const { overscroll } = settings;
  React.useEffect(() => {
    if (process.env.NODE_ENV === "production" || !sharedMatrix || !measured) {
      return;
    }
    const asked = askedLimitsFor(sharedMatrix);
    const own = { constraints, overscroll };
    asked.byChart.set(chartId, own);
    // React runs a commit's effect cleanups before its effects, so charts
    // that change together are not compared with each other's old limits.
    if (!asked.warned) {
      for (const other of asked.byChart.values()) {
        if (sameViewportLimits(own, other)) continue;
        asked.warned = true;
        console.warn(
          "victory-native: charts that share a transformState use the pan bounds, zoom limits and overscroll of the chart that mounted first, but their transformConfig gives other limits on another chart. Give every synced chart the same transformConfig (and the same data range, for bounds in data units).",
        );
        break;
      }
    }
    return () => {
      asked.byChart.delete(chartId);
    };
  }, [sharedMatrix, chartId, measured, constraints, overscroll]);

  /**
   * One step of the state's viewport (stepViewportGroup) on the shared
   * values, and the settle loop when the step starts a settle.
   */
  const run = React.useCallback(
    (event: ViewportEvent | null) => {
      "worklet";
      if (
        !group ||
        !loop ||
        !plot ||
        !sharedMatrix ||
        !sharedWindow ||
        !sharedPhase ||
        !panActive ||
        !zoomActive
      ) {
        return;
      }
      const state = {
        matrix: sharedMatrix,
        window: sharedWindow,
        phase: sharedPhase,
        panActive,
        zoomActive,
      };

      // `id` is this chart, or null for a settle frame, which belongs to no
      // chart: the loop may outlive the chart that started it.
      const step = (id: string | null, e: ViewportEvent | null) => {
        const before = group.get();
        const follow = following ? following.get() : undefined;
        const result =
          id === null
            ? stepViewportGroup(
                {
                  group: before,
                  id,
                  matrix: state.matrix.get(),
                  following: follow,
                },
                e,
              )
            : stepViewportGroup(
                {
                  group: before,
                  id,
                  layout: publishedLayout.get(),
                  constraints: publishedConstraints.get(),
                  settings: publishedSettings.get(),
                  matrix: state.matrix.get(),
                  following: follow,
                },
                e,
              );
        const next = result.group;
        // A chart that is not on the state (it unmounted) writes nothing.
        if (next === before && id !== null && (next.charts[id]?.gone ?? true)) {
          return;
        }
        if (next !== before) group.set(next);
        applyViewportGroup(next, state, plot);
        if (id !== null && appliedLayout) {
          const own = next.charts[id]?.layout;
          const current = appliedLayout.get();
          // Without a plot the chart shows nothing, so the provider has
          // no window to send to React.
          if (own !== undefined && !isViewportLayoutMeasured(own)) {
            if (current !== null) appliedLayout.set(null);
          } else if (
            own !== undefined &&
            (current === null || !sameLayout(current, own))
          ) {
            appliedLayout.set(own);
          }
        }
        if (result.write) state.matrix.set(result.write);
        if (
          following &&
          result.following !== undefined &&
          following.get() !== result.following
        ) {
          following.set(result.following);
        }
      };

      // A step and, when it starts a settle, the settle's loop.
      const go = (chart: string | null, e: ViewportEvent | null) => {
        const wasSettling = group.get().model.phase === "settling";
        step(chart, e);
        if (wasSettling || group.get().model.phase !== "settling") return;
        // Without frames (a headless or server render), the settle ends on
        // the next task, so what waits for idle still sees it settle first.
        if (typeof requestAnimationFrame !== "function") {
          setTimeout(() => step(null, { type: "SETTLE_END" }), 0);
          return;
        }

        // A frame's callbacks run before its reactions, so SETTLE_FRAME for
        // a frame goes out at the start of the next one: every reaction sees
        // "settling" for at least one frame, whatever order it runs in. Each
        // step also adopts a matrix written since the last (an animation's
        // step runs before this callback), so the settle lasts while the
        // writes go on.
        const id = loop.get() + 1;
        loop.set(id);
        let last = -1;
        const frame = (timestamp: number) => {
          if (loop.get() !== id || group.get().model.phase !== "settling") {
            return;
          }
          if (last >= 0) {
            step(null, {
              type: "SETTLE_FRAME",
              dt: Math.max(0, timestamp - last),
            });
          }
          last = timestamp;
          if (group.get().model.phase === "settling") {
            requestAnimationFrame(frame);
          }
        };
        requestAnimationFrame(frame);
      };

      go(chartId, event);
      // The charts left take over on the next frame. A chart whose effect
      // runs again (Strict Mode) has mounted again by then and keeps its
      // place.
      if (event?.type === "UNMOUNT" && group.get().ids.length > 0) {
        const handOver = () => go(null, null);
        if (typeof requestAnimationFrame === "function") {
          requestAnimationFrame(handOver);
        } else {
          setTimeout(handOver, 0);
        }
      }
    },
    [
      sharedMatrix,
      sharedWindow,
      sharedPhase,
      panActive,
      zoomActive,
      group,
      loop,
      plot,
      publishedLayout,
      publishedConstraints,
      publishedSettings,
      appliedLayout,
      chartId,
      following,
    ],
  );

  const sync = React.useMemo(
    () =>
      sharedMatrix
        ? React.createElement(ViewportSync, {
            run,
            layout,
            constraints,
            settings,
            publishedLayout,
            publishedConstraints,
            publishedSettings,
            sharedMatrix,
            following,
          })
        : null,
    [
      run,
      layout,
      constraints,
      settings,
      publishedLayout,
      publishedConstraints,
      publishedSettings,
      sharedMatrix,
      following,
    ],
  );

  const dispatch = React.useCallback(
    (event: ViewportEvent) => {
      "worklet";
      run(event);
    },
    [run],
  );
  const isTransforming = React.useCallback(() => {
    "worklet";
    const chart = group?.get().charts[chartId];
    return chart !== undefined && (chart.pan || chart.pinch);
  }, [group, chartId]);
  return React.useMemo(
    () => ({ dispatch, isTransforming, sync }),
    [dispatch, isTransforming, sync],
  );
};

/**
 * A chart's place in its transformState's viewport. Only a chart with a
 * transformState renders it, so a chart without one sets up no reaction.
 */
const ViewportSync = ({
  run,
  layout,
  constraints,
  settings,
  publishedLayout,
  publishedConstraints,
  publishedSettings,
  sharedMatrix,
  following,
}: {
  run: (event: ViewportEvent | null) => void;
  layout: ViewportLayout;
  constraints: ViewportConstraints;
  settings: ViewportSettings;
  publishedLayout: SharedValue<ViewportLayout>;
  publishedConstraints: SharedValue<ViewportConstraints>;
  publishedSettings: SharedValue<ViewportSettings>;
  sharedMatrix: SharedValue<Matrix4>;
  following: SharedValue<boolean> | undefined;
}) => {
  // Published before MOUNT, so a chart that joins reads its current plot.
  const { left, top, width, height } = layout;
  React.useEffect(() => {
    publishedLayout.set({ left, top, width, height });
  }, [publishedLayout, left, top, width, height]);

  // Constraints often come from inline config; publish only a new value.
  React.useEffect(() => {
    if (!sameConstraints(publishedConstraints.get(), constraints)) {
      publishedConstraints.set(constraints);
    }
  }, [publishedConstraints, constraints]);
  React.useEffect(() => {
    if (!sameViewportSettings(publishedSettings.get(), settings)) {
      publishedSettings.set(settings);
    }
  }, [publishedSettings, settings]);

  // A chart that unmounts (or moves to another transformState) leaves the
  // state's viewport; the last one to leave hands the phase and the flags
  // back.
  React.useEffect(() => {
    runOnUI(run)({ type: "MOUNT" });
    return () => {
      runOnUI(run)({ type: "UNMOUNT" });
    };
  }, [run]);

  // The chart's new layout, constraints or settings, an external write to
  // the matrix, and a pause or resume of follow mode. The model's own writes
  // equal what it holds, so they are not read as requests. Settings too:
  // synced charts run with the first chart's, which reach the group only
  // when that chart steps.
  useAnimatedReaction(
    () => ({
      layout: publishedLayout.get(),
      constraints: publishedConstraints.get(),
      settings: publishedSettings.get(),
      matrix: sharedMatrix.get(),
      following: following ? following.get() : undefined,
    }),
    () => {
      run(null);
    },
  );
  return null;
};
