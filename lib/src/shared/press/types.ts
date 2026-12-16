import type { Matrix4 } from "react-native-skia";
import type { PressModel, PressSelectionContext } from "./reduceChartPress";

/** Set by a selection context when a tap with a target found no shape. */
export type PressReport = { noShapes: boolean };

/**
 * What the press machine needs from one chart family. Every member is a
 * worklet: the machine calls them from the gesture callbacks and from
 * `runOnUI`, and only a function with its own directive runs there.
 */
export type PressAdapter<Ctx, State> = {
  /** The hit-test context from the published data, under `transform`. */
  getContext: (transform: Matrix4 | undefined) => Ctx;
  /** The reducer's selection context; `report` collects what a tap found. */
  getSelection: (ctx: Ctx, report?: PressReport) => PressSelectionContext;
  /** Write the model's output commands into the press states. */
  applyOutputs: (model: PressModel, ctx: Ctx, states: readonly State[]) => void;
  /** Show the model's selections on the press states. */
  applySelections: (
    model: PressModel,
    ctx: Ctx,
    states: readonly State[],
  ) => void;
  /** How many data the selection can index; 0 before data. */
  dataLength: () => number;
};
