import type { SharedValue } from "react-native-reanimated";

/**
 * Helpers on the press states of every chart family: identity, the
 * selection a state holds, and `initialSelectedIndex`.
 */

/** A valid `initialSelectedIndex` (a non-negative integer), else null. */
export const getInitialSelection = (index: number | undefined) =>
  index !== undefined && Number.isInteger(index) && index >= 0 ? index : null;

/**
 * The index of `state` among the chart's press states, or -1. Shared values
 * keep their identity on the UI thread while the objects holding them are
 * copied, so states are matched by their `isActive` shared value.
 */
export const getPressStateIndex = (
  states: readonly { isActive: unknown }[],
  state: { isActive: unknown } | null | undefined,
) => {
  "worklet";
  if (!state) return -1;
  for (let i = 0; i < states.length; i++) {
    const other = states[i];
    if (other !== undefined && other.isActive === state.isActive) return i;
  }
  return -1;
};

// The selected index rides along on press states under an internal key, apart
// from `matchedIndex`, which shows a preview while a finger or hover drives
// the state. It is not part of the public press state types.
const SELECTED_INDEX_KEY = "__pressSelectedIndex";

/** A press state, with the selected index the hooks' states carry. */
export type PressSelectedIndexHolder = {
  isSelected?: SharedValue<boolean>;
  [SELECTED_INDEX_KEY]?: SharedValue<number | null>;
};

/** The internal selected-index field of a new press state. */
export const createPressSelectedIndex = (
  makeValue: <T>(value: T) => SharedValue<T>,
  selected: number | null,
) => ({ [SELECTED_INDEX_KEY]: makeValue<number | null>(selected) });

/** The selected index a press state carries, when it carries one. */
export const getPressSelectedIndex = (state: PressSelectedIndexHolder) => {
  "worklet";
  return state[SELECTED_INDEX_KEY];
};

/** Record the state's selection (its index, or null for none). */
export const writePressSelectedIndex = (
  state: PressSelectedIndexHolder,
  selection: { index: number } | null | undefined,
) => {
  "worklet";
  const holder = state[SELECTED_INDEX_KEY];
  const index = selection ? selection.index : null;
  if (holder && holder.value !== index) holder.value = index;
};

/**
 * Per press state, the selection its shared values hold, as the `seed` of a
 * `STATES_CHANGED` event: while `isSelected`, its selected index (or
 * `matchedIndex` for a state built without the hooks), else null.
 */
export const readPressSelectionSeed = (
  states: readonly ({
    isSelected?: SharedValue<boolean>;
    matchedIndex: SharedValue<number>;
  } & PressSelectedIndexHolder)[],
) => {
  "worklet";
  const seed: (number | null)[] = [];
  for (let i = 0; i < states.length; i++) {
    const state = states[i];
    if (!state?.isSelected?.value) {
      seed.push(null);
      continue;
    }
    const selected = getPressSelectedIndex(state);
    seed.push(selected?.value ?? state.matchedIndex.value);
  }
  return seed;
};
