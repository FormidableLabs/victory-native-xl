import type { Matrix4 } from "react-native-skia";
import type { SharedValue } from "react-native-reanimated";
import type {
  ChartPressState,
  ChartPressStateInit,
} from "../../hooks/useChartPressState";
import {
  applyChartPressIndex,
  applyChartPressTouch,
  type ChartPressTouchContext,
} from "./applyChartPressTouch";
import { getChartTouchCoordinates } from "../../../shared/press/getChartTouchCoordinates";
import {
  isPressSelectionResolved,
  PRESS_OUTPUT_APPLY,
  PRESS_OUTPUT_FREE,
  PRESS_OUTPUT_HOVER,
  PRESS_OUTPUT_RESET,
  PRESS_OUTPUT_SHOW,
  type PressModel,
  type PressPoint,
} from "../../../shared/press/reduceChartPress";
import { writePressSelectedIndex } from "../../../shared/press/pressStates";
import { resetChartPressState } from "./resetChartPressState";

/**
 * The Cartesian outputs of the press reducer: they write the model's output
 * commands and selections into Cartesian press states.
 */

export type PressContext = ChartPressTouchContext & {
  /** The chart's pan/zoom matrix; pointers are inverted through it. */
  transform: Matrix4 | undefined;
};

/**
 * Run the hit test at a container-space pointer: invert it through the
 * chart's transform, then write the result into the press state.
 */
export const applyPressAtPointer = <Init extends ChartPressStateInit>(
  state: ChartPressState<Init>,
  pointer: PressPoint,
  ctx: PressContext,
) => {
  "worklet";
  const point = getChartTouchCoordinates({
    touch: pointer,
    transform: ctx.transform,
  });
  applyChartPressTouch(state, point.x, point.y, ctx);
};

/** A press state with the `isSelected` the outputs write when it has one. */
export type SelectablePressState<Init extends ChartPressStateInit> =
  ChartPressState<Init> & { isSelected?: SharedValue<boolean> };

/**
 * A selection waiting for data: init values and positions, with its index, so
 * `isSelected` and `matchedIndex` carry it through a remount.
 */
const showWaitingSelection = <Init extends ChartPressStateInit>(
  state: ChartPressState<Init>,
  index: number,
) => {
  "worklet";
  resetChartPressState(state);
  state.matchedIndex.value = index;
};

/** Write the outputs of the last transition into the press states. */
export const applyPressOutputs = <Init extends ChartPressStateInit>(
  model: PressModel,
  ctx: PressContext,
  states: readonly (SelectablePressState<Init> | undefined)[],
) => {
  "worklet";
  for (let i = 0; i < model.out.length; i++) {
    const state = states[i];
    if (!state) continue;
    const command = model.out[i];

    if (command === PRESS_OUTPUT_APPLY) {
      const pointer = model.lastPointer[i];
      if (pointer) {
        if (!state.isActive.value) state.isActive.value = true;
        applyPressAtPointer(state, pointer, ctx);
      }
    } else if (command === PRESS_OUTPUT_FREE) {
      state.isActive.value = false;
    } else if (command === PRESS_OUTPUT_RESET) {
      resetChartPressState(state);
    } else if (command === PRESS_OUTPUT_SHOW) {
      const selection = model.selected[i];
      if (isPressSelectionResolved(selection)) {
        if (state.isActive.value) state.isActive.value = false;
        applyChartPressIndex(state, selection.index, selection.hit, ctx);
      } else if (selection) {
        showWaitingSelection(state, selection.index);
      }
    } else if (command === PRESS_OUTPUT_HOVER) {
      const pointer = model.hover;
      if (pointer) {
        if (!state.isActive.value) state.isActive.value = true;
        applyPressAtPointer(state, pointer, ctx);
      }
    }

    const selected = model.outSelected[i];
    if (state.isSelected && selected !== undefined && selected !== -1) {
      writePressSelectedIndex(state, selected === 1 ? model.selected[i] : null);
      const isSelected = selected === 1;
      if (state.isSelected.value !== isSelected) {
        state.isSelected.value = isSelected;
      }
    }
  }
};

/**
 * After STATES_CHANGED, show the seeded selections on the new press states
 * (the model's outputs address the old ones). A state seeded with an index
 * the data cannot resolve goes back to init, unselected; one waiting for
 * data stays selected.
 */
export const applyPressSelections = <Init extends ChartPressStateInit>(
  model: PressModel,
  ctx: PressContext,
  states: readonly (SelectablePressState<Init> | undefined)[],
) => {
  "worklet";
  for (let i = 0; i < model.selected.length; i++) {
    const state = states[i];
    if (!state) continue;
    const selection = model.selected[i];
    writePressSelectedIndex(state, selection);
    if (isPressSelectionResolved(selection)) {
      if (state.isActive.value) state.isActive.value = false;
      applyChartPressIndex(state, selection.index, selection.hit, ctx);
      if (state.isSelected && !state.isSelected.value) {
        state.isSelected.value = true;
      }
    } else if (selection) {
      showWaitingSelection(state, selection.index);
      if (state.isSelected && !state.isSelected.value) {
        state.isSelected.value = true;
      }
    } else if (state.isSelected && state.isSelected.value) {
      resetChartPressState(state);
      state.isSelected.value = false;
    }
  }
};
