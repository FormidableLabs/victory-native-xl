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

/**
 * Per press state, the selection its shared values hold, as the `seed` of a
 * `STATES_CHANGED` event: `matchedIndex` while `isSelected`, else null.
 */
export const readPressSelectionSeed = (
  states: readonly {
    isSelected?: SharedValue<boolean>;
    matchedIndex: SharedValue<number>;
  }[],
) => {
  "worklet";
  const seed: (number | null)[] = [];
  for (let i = 0; i < states.length; i++) {
    const state = states[i];
    seed.push(state?.isSelected?.value ? state.matchedIndex.value : null);
  }
  return seed;
};
