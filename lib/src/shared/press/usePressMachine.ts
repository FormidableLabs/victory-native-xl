import * as React from "react";
import {
  runOnJS,
  runOnUI,
  type SharedValue,
  useAnimatedReaction,
  useSharedValue,
} from "react-native-reanimated";
import {
  clearsWaitingSelection,
  createPressModel,
  type PressEvent,
  type PressModel,
  reduceChartPress,
} from "./reduceChartPress";
import {
  type ChartPlotMatrix,
  readChartMatrix,
} from "../viewport/useChartViewport";
import { getTransformComponents } from "../../utils/transform";
import { getPressStateIndex, readPressSelectionSeed } from "./pressStates";
import type { PressAdapter } from "./types";

/**
 * A development warning that prints each message once per chart. A
 * closure, not a ref: the gesture callbacks reach it through the press
 * dispatch, and React Compiler skips a component whose callbacks read a
 * ref.
 */
export const useWarnOnce = () => {
  const [warn] = React.useState(() => {
    const warned = new Set<string>();
    return (message: string) => {
      if (process.env.NODE_ENV === "production" || warned.has(message)) return;
      warned.add(message);
      console.warn(message);
    };
  });
  return warn;
};

/** A press state as the machine reads it: identity and selection seed. */
type MachinePressState = Parameters<
  typeof readPressSelectionSeed
>[0][number] & {
  isActive: unknown;
};

/** The press actions every chart has. */
export type PressMachineActions<State> = {
  select: (state: State, index: number) => void;
  clearSelection: (state: State) => void;
};

/**
 * The press lifecycle shared by every chart: one reducer on the UI thread
 * (`reduceChartPress`) owns the press states. The gestures dispatch into
 * it; effects dispatch STATES_CHANGED and UNMOUNT, and one reaction
 * dispatches DATA_CHANGED, LAYOUT_CHANGED and TRANSFORM_CHANGED. The JS
 * thread only publishes and never writes press state. The adapter says
 * how a chart family hit-tests and writes its states; it must keep its
 * identity across renders, or every dispatch and gesture is rebuilt.
 */
export const usePressMachine = <Ctx, State extends MachinePressState>({
  chartName,
  chartPressState,
  adapter,
  dataVersion,
  layoutVersion,
  chartMatrix,
  warn,
  noShapesWarning,
}: {
  /** Names the chart in warnings. */
  chartName: string;
  chartPressState: State | State[] | undefined;
  adapter: PressAdapter<Ctx, State>;
  /** Bumped when the published data content changes. */
  dataVersion: SharedValue<number>;
  /** Bumped on every other republish of what the hit test reads. */
  layoutVersion: SharedValue<number>;
  /** The matrix the chart draws; undefined without a transformState. */
  chartMatrix: ChartPlotMatrix | undefined;
  warn: (message: string) => void;
  /** The warning for a tap with a target that found no shape. */
  noShapesWarning?: string;
}) => {
  const liveMatrix = chartMatrix?.live;
  const matrixSources = chartMatrix?.sources;
  const waitingClearedWarning = `${chartName}: a selection made before the data arrived (select or initialSelectedIndex) has an index the data does not have; it is cleared.`;

  const pressModel = useSharedValue<PressModel>(createPressModel(0));
  // The press states the model's slots drive, set on the UI thread together
  // with STATES_CHANGED.
  const pressStates = useSharedValue<State[]>([]);
  const pressSeenLayout = useSharedValue(0);
  const pressSeenTransform = useSharedValue({ kx: 1, ky: 1, tx: 0, ty: 0 });

  const dispatchPress = React.useCallback(
    (event: PressEvent) => {
      "worklet";
      // Read the matrix from its sources now: in a gesture callback the
      // derived matrix can be one pass behind the state.
      const ctx = adapter.getContext(
        matrixSources ? readChartMatrix(matrixSources) : undefined,
      );
      const prev = pressModel.value;
      const report = { noShapes: false };
      const next = reduceChartPress(
        prev,
        event,
        adapter.getSelection(ctx, report),
      );
      pressModel.set(next);
      adapter.applyOutputs(next, ctx, pressStates.value);
      if (clearsWaitingSelection(prev, event, next)) {
        runOnJS(warn)(waitingClearedWarning);
      }
      if (report.noShapes && noShapesWarning) {
        runOnJS(warn)(noShapesWarning);
      }
    },
    [
      adapter,
      pressModel,
      pressStates,
      matrixSources,
      warn,
      waitingClearedWarning,
      noShapesWarning,
    ],
  );

  // STATES_CHANGED when the press states change by identity or count. An
  // inline array of the same states is not a change.
  const activePressStates = React.useMemo(
    () =>
      Array.isArray(chartPressState)
        ? chartPressState
        : chartPressState
          ? [chartPressState]
          : [],
    [chartPressState],
  );
  const lastPressStatesRef = React.useRef<State[] | null>(null);
  React.useEffect(() => {
    const previous = lastPressStatesRef.current;
    if (
      previous &&
      previous.length === activePressStates.length &&
      previous.every((state, i) => state === activePressStates[i])
    ) {
      return;
    }
    lastPressStatesRef.current = activePressStates;

    runOnUI((next: State[]) => {
      "worklet";
      // Neither event reads the transform.
      const ctx = adapter.getContext(undefined);
      const selection = adapter.getSelection(ctx);
      // Release the states being replaced first: a selected one shows its
      // selection again, so a state kept in the new list seeds from its
      // selection rather than from a press preview.
      const released = reduceChartPress(
        pressModel.value,
        { type: "UNMOUNT" },
        selection,
      );
      adapter.applyOutputs(released, ctx, pressStates.value);
      // The new states start from the selections their shared values hold
      // (initialSelectedIndex, or a selection made before a remount).
      const statesChanged: PressEvent = {
        type: "STATES_CHANGED",
        n: next.length,
        seed: readPressSelectionSeed(next),
      };
      const model = reduceChartPress(released, statesChanged, selection);
      pressModel.value = model;
      adapter.applyOutputs(model, ctx, pressStates.value);
      pressStates.value = next;
      adapter.applySelections(model, ctx, next);
      if (clearsWaitingSelection(released, statesChanged, model)) {
        runOnJS(warn)(waitingClearedWarning);
      }
    })(activePressStates);
  }, [
    activePressStates,
    adapter,
    pressModel,
    pressStates,
    warn,
    waitingClearedWarning,
  ]);

  // UNMOUNT: deactivate whatever is still pressed. Its dependencies are all
  // stable, so the cleanup runs only when the chart unmounts.
  React.useEffect(
    () => () => {
      runOnUI(() => {
        "worklet";
        const ctx = adapter.getContext(undefined);
        const model = reduceChartPress(
          pressModel.value,
          { type: "UNMOUNT" },
          adapter.getSelection(ctx),
        );
        pressModel.value = model;
        adapter.applyOutputs(model, ctx, pressStates.value);
      })();
    },
    [adapter, pressModel, pressStates],
  );

  const hasPressState = chartPressState != null;
  const pressSync = React.useMemo(
    () =>
      !hasPressState
        ? null
        : React.createElement(PressSync, {
            dataVersion,
            layoutVersion,
            liveMatrix,
            pressModel,
            pressSeenLayout,
            pressSeenTransform,
            dispatchPress,
          }),
    [
      hasPressState,
      dataVersion,
      layoutVersion,
      liveMatrix,
      pressModel,
      pressSeenLayout,
      pressSeenTransform,
      dispatchPress,
    ],
  );

  /**
   * `select` and `clearSelection`, as worklets. They act only on the
   * chart's own press states and read the published data when called, so
   * a handle obtained once keeps driving the current chart.
   */
  const pressActions = React.useMemo<PressMachineActions<State>>(() => {
    const getStateIndex = (state: State) => {
      "worklet";
      const index = getPressStateIndex(pressStates.value, state);
      if (index === -1) {
        runOnJS(warn)(
          `${chartName}: select or clearSelection was called with a press state that is not one of this chart's chartPressState; it does nothing.`,
        );
      }
      return index;
    };
    return {
      select: (state, dataIndex) => {
        "worklet";
        const index = getStateIndex(state);
        if (index === -1) return;
        // An index that can never be valid warns with or without data; a
        // valid-looking one waits for data.
        const length = adapter.dataLength();
        if (
          !(Number.isInteger(dataIndex) && dataIndex >= 0) ||
          (length > 0 && dataIndex >= length)
        ) {
          runOnJS(warn)(
            `${chartName}: select was called with an index that is not a data index (an integer from 0 to data.length - 1); it does nothing.`,
          );
          return;
        }
        dispatchPress({ type: "SELECT", state: index, index: dataIndex });
      },
      clearSelection: (state) => {
        "worklet";
        const index = getStateIndex(state);
        if (index !== -1) dispatchPress({ type: "CLEAR", state: index });
      },
    };
  }, [chartName, adapter, pressStates, dispatchPress, warn]);

  // From JS the actions run on the UI thread, where the press model lives.
  const pressActionsRef = React.useRef(pressActions);
  React.useEffect(() => {
    pressActionsRef.current = pressActions;
  }, [pressActions]);
  const jsPressActions = React.useMemo<PressMachineActions<State>>(
    () => ({
      select: (state, index) => {
        runOnUI(pressActionsRef.current.select)(state, index);
      },
      clearSelection: (state) => {
        runOnUI(pressActionsRef.current.clearSelection)(state);
      },
    }),
    [],
  );

  return {
    dispatchPress,
    pressModel,
    pressStates,
    activePressStates,
    pressActions,
    jsPressActions,
    pressSync,
  };
};

/**
 * The press model's reaction to the chart. Only a chart with a press state
 * renders it, so a chart without one sets up no reaction.
 */
const PressSync = ({
  dataVersion,
  layoutVersion,
  liveMatrix,
  pressModel,
  pressSeenLayout,
  pressSeenTransform,
  dispatchPress,
}: {
  dataVersion: SharedValue<number>;
  layoutVersion: SharedValue<number>;
  liveMatrix: ChartPlotMatrix["live"] | undefined;
  pressModel: SharedValue<PressModel>;
  pressSeenLayout: SharedValue<number>;
  pressSeenTransform: SharedValue<{
    kx: number;
    ky: number;
    tx: number;
    ty: number;
  }>;
  dispatchPress: (event: PressEvent) => void;
}) => {
  // DATA_CHANGED, LAYOUT_CHANGED and TRANSFORM_CHANGED, on the UI thread.
  // The model's own dataVersion and the last layout and transform seen are
  // the reference, so re-registering this reaction never replays or drops a
  // change.
  useAnimatedReaction(
    () => ({
      data: dataVersion.value,
      layout: layoutVersion.value,
      matrix: liveMatrix?.value,
    }),
    (current) => {
      if (current.data !== pressModel.value.dataVersion) {
        dispatchPress({ type: "DATA_CHANGED", version: current.data });
      } else if (current.layout !== pressSeenLayout.value) {
        dispatchPress({ type: "LAYOUT_CHANGED" });
      }
      pressSeenLayout.set(current.layout);

      const { scaleX, scaleY, translateX, translateY } = getTransformComponents(
        current.matrix,
      );
      const seen = pressSeenTransform.value;
      if (
        seen.kx !== scaleX ||
        seen.ky !== scaleY ||
        seen.tx !== translateX ||
        seen.ty !== translateY
      ) {
        pressSeenTransform.set({
          kx: scaleX,
          ky: scaleY,
          tx: translateX,
          ty: translateY,
        });
        // Live fingers and the hover pointer follow the transform.
        if (
          pressModel.value.phase === "scrubbing" ||
          pressModel.value.hover !== null
        ) {
          dispatchPress({ type: "TRANSFORM_CHANGED" });
        }
      }
    },
  );
  return null;
};
