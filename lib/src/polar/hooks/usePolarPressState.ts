import * as React from "react";
import {
  makeMutable,
  runOnJS,
  useAnimatedReaction,
} from "react-native-reanimated";
import { getInitialSelection } from "../../shared/press/pressStates";
import {
  type ChartPressStateOptions,
  useInitialSelectionWarning,
  usePressSelection,
} from "../../shared/press/usePressSelection";
import {
  createPolarPressState,
  type PolarPressState,
} from "../utils/polarPressState";

export type { PolarPressState } from "../utils/polarPressState";

/**
 * A press state for `PolarChart`'s `chartPressState`: the slice under the
 * finger (`matchedIndex`, `value`, `centroid`) and the pointer's `angle` and
 * `radius` from the centre, as shared values. `isActive` and `isSelected`
 * mirror the state for React rendering.
 *
 * `initialSelectedIndex` selects a slice (a data index) at mount, shown once
 * the chart has data; it is read once, like `useState`'s initial value.
 * `onSelectionChange` is called on the JS thread with the selected index, or
 * `null` when the selection is cleared.
 */
export const usePolarPressState = (
  options?: ChartPressStateOptions,
): {
  state: PolarPressState;
  isActive: boolean;
  isSelected: boolean;
} => {
  const initialSelectedIndex = options?.initialSelectedIndex;
  // Shared values are created once, so the state's identity never changes.
  const [state] = React.useState(() =>
    createPolarPressState(makeMutable, initialSelectedIndex),
  );
  const [isActive, setIsActive] = React.useState(false);
  useInitialSelectionWarning("usePolarPressState", initialSelectedIndex);

  useAnimatedReaction(
    () => state.isActive.value,
    (active, previous) => {
      if (active !== previous) runOnJS(setIsActive)(active);
    },
  );
  const isSelected = usePressSelection(
    state,
    getInitialSelection(initialSelectedIndex),
    options?.onSelectionChange,
  );

  return { state, isActive, isSelected };
};
