import type { Matrix4 } from "react-native-skia";
import { getChartTouchCoordinates } from "../../shared/press/getChartTouchCoordinates";
import {
  isPressSelectionResolved,
  PRESS_OUTPUT_APPLY,
  PRESS_OUTPUT_FREE,
  PRESS_OUTPUT_HOVER,
  PRESS_OUTPUT_RESET,
  PRESS_OUTPUT_SHOW,
  type PressModel,
  type PressPoint,
} from "../../shared/press/reduceChartPress";
import { writePressSelectedIndex } from "../../shared/press/pressStates";
import {
  getPolarLayerHit,
  getPolarPressHit,
  type PolarHitLayer,
  type PolarPressHit,
} from "./getPolarPressHit";
import { getPolarDrawnHit } from "./getPolarTapHit";
import { type PolarPressState, resetPolarPressState } from "./polarPressState";

export type PolarPressContext = {
  /** The registered hit layers, in registration order. */
  layers: readonly PolarHitLayer[];
  /** The chart's pan/zoom matrix; pointers are inverted through it. */
  transform: Matrix4 | undefined;
};

/** Write a press hit into the press state. */
const writePolarHit = (
  state: PolarPressState,
  hit: PolarPressHit,
  ctx: PolarPressContext,
) => {
  "worklet";
  const slice = ctx.layers[hit.layerIndex]?.slices[hit.matchedIndex];
  state.matchedIndex.value = hit.matchedIndex;
  state.value.value = slice ? slice.value : 0;
  state.angle.value = hit.angle;
  state.radius.value = hit.radius;
  state.centroid.x.value = hit.centroid.x;
  state.centroid.y.value = hit.centroid.y;
};

/**
 * Run the polar hit test at a container-space pointer: invert it through
 * the chart's transform, then write the hit into the press state.
 */
export const applyPolarPressAtPointer = (
  state: PolarPressState,
  pointer: PressPoint,
  ctx: PolarPressContext,
) => {
  "worklet";
  const point = getChartTouchCoordinates({
    touch: pointer,
    transform: ctx.transform,
  });
  writePolarHit(state, getPolarPressHit(point, ctx.layers), ctx);
};

/**
 * Run the hover hit at a container-space pointer: the slice drawn under it,
 * as a tap hits it, with the pointer's angle and distance from that slice's
 * pie. Off every slice it falls back to the press hit.
 */
const applyPolarHoverAtPointer = (
  state: PolarPressState,
  pointer: PressPoint,
  ctx: PolarPressContext,
) => {
  "worklet";
  const point = getChartTouchCoordinates({
    touch: pointer,
    transform: ctx.transform,
  });
  const drawn = getPolarDrawnHit(point, ctx.layers);
  writePolarHit(
    state,
    drawn.matchedIndex === -1
      ? getPolarPressHit(point, ctx.layers)
      : getPolarLayerHit(
          point,
          ctx.layers,
          drawn.layerIndex,
          drawn.matchedIndex,
        ),
    ctx,
  );
};

/**
 * Show a selected slice as a press at its centroid would: on the first layer
 * where the slice can be hit, its value, its slot's middle angle, the ring's
 * middle radius and its centroid. With no such layer (a zero slice, or no
 * layers yet) only `matchedIndex` and the value are written, and the rest is 0.
 */
export const applyPolarPressIndex = (
  state: PolarPressState,
  index: number,
  ctx: PolarPressContext,
) => {
  "worklet";
  let shown = false;
  let value = 0;
  for (let l = 0; l < ctx.layers.length && !shown; l++) {
    const layer = ctx.layers[l];
    if (!layer) continue;
    const slice = layer.slices[index];
    if (!slice) continue;
    value = slice.value;
    const width = (layer.sweep < 0 ? -1 : 1) * (slice.end - slice.start);
    if (!(width > 0) || !Number.isFinite(width)) continue;
    if (!(slice.value > 0) || !Number.isFinite(slice.value)) continue;
    const middle = (slice.start + slice.end) / 2;
    const radius = (layer.innerRadius + layer.outerRadius) / 2;
    state.angle.value = ((middle % 360) + 360) % 360;
    state.radius.value = radius;
    state.centroid.x.value =
      layer.cx + radius * Math.cos((middle * Math.PI) / 180);
    state.centroid.y.value =
      layer.cy + radius * Math.sin((middle * Math.PI) / 180);
    shown = true;
  }
  if (!shown) {
    state.angle.value = 0;
    state.radius.value = 0;
    state.centroid.x.value = 0;
    state.centroid.y.value = 0;
  }
  state.matchedIndex.value = index;
  state.value.value = Number.isFinite(value) ? value : 0;
};

/**
 * A selection waiting for data: the reset values with its index, so
 * `isSelected` and `matchedIndex` carry it through a remount.
 */
const showWaitingSelection = (state: PolarPressState, index: number) => {
  "worklet";
  resetPolarPressState(state);
  state.matchedIndex.value = index;
};

/**
 * The polar apply step: write the outputs of the last `reduceChartPress`
 * transition into the polar press states, with the same command meanings
 * as the Cartesian `applyPressOutputs`.
 */
export const applyPolarPressOutputs = (
  model: PressModel,
  ctx: PolarPressContext,
  states: readonly (PolarPressState | undefined)[],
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
        applyPolarPressAtPointer(state, pointer, ctx);
      }
    } else if (command === PRESS_OUTPUT_FREE) {
      state.isActive.value = false;
    } else if (command === PRESS_OUTPUT_RESET) {
      resetPolarPressState(state);
    } else if (command === PRESS_OUTPUT_SHOW) {
      const selection = model.selected[i];
      if (isPressSelectionResolved(selection)) {
        if (state.isActive.value) state.isActive.value = false;
        applyPolarPressIndex(state, selection.index, ctx);
      } else if (selection) {
        showWaitingSelection(state, selection.index);
      }
    } else if (command === PRESS_OUTPUT_HOVER) {
      const pointer = model.hover;
      if (pointer) {
        if (!state.isActive.value) state.isActive.value = true;
        applyPolarHoverAtPointer(state, pointer, ctx);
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
 * the data cannot resolve goes back to the reset values, unselected; one
 * waiting for data stays selected.
 */
export const applyPolarPressSelections = (
  model: PressModel,
  ctx: PolarPressContext,
  states: readonly (PolarPressState | undefined)[],
) => {
  "worklet";
  for (let i = 0; i < model.selected.length; i++) {
    const state = states[i];
    if (!state) continue;
    const selection = model.selected[i];
    writePressSelectedIndex(state, selection);
    if (isPressSelectionResolved(selection)) {
      if (state.isActive.value) state.isActive.value = false;
      applyPolarPressIndex(state, selection.index, ctx);
      if (state.isSelected && !state.isSelected.value) {
        state.isSelected.value = true;
      }
    } else if (selection) {
      showWaitingSelection(state, selection.index);
      if (state.isSelected && !state.isSelected.value) {
        state.isSelected.value = true;
      }
    } else if (state.isSelected && state.isSelected.value) {
      resetPolarPressState(state);
      state.isSelected.value = false;
    }
  }
};
