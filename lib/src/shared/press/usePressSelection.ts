import * as React from "react";
import {
  runOnJS,
  type SharedValue,
  useAnimatedReaction,
  useSharedValue,
} from "react-native-reanimated";
import { useFunctionRef } from "../../hooks/useFunctionRef";
import {
  getInitialSelection,
  getPressSelectedIndex,
  type PressSelectedIndexHolder,
} from "./pressStates";

export type ChartPressStateOptions = {
  /**
   * Selected at mount (an index in `data`), shown once the chart has data. Read
   * when the press state is created, like `useState`'s initial value; use
   * the chart's `select` action to change the selection later.
   */
  initialSelectedIndex?: number;
  /**
   * Called on the JS thread when the selection changes: the selected
   * index in `data`, or `null` when it is cleared. A press that only previews another
   * category does not call it.
   */
  onSelectionChange?: (index: number | null) => void;
};

/**
 * Warns once in development for an `initialSelectedIndex` that can never be
 * a data index; it selects nothing.
 */
export const useInitialSelectionWarning = (
  hook: string,
  initialSelectedIndex: number | undefined,
) => {
  React.useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" &&
      initialSelectedIndex !== undefined &&
      getInitialSelection(initialSelectedIndex) === null
    ) {
      console.warn(
        `${hook}: initialSelectedIndex ${initialSelectedIndex} is not a data index (an integer from 0 up); nothing is selected.`,
      );
    }
  }, [hook, initialSelectedIndex]);
};

/**
 * `isSelected` for render, and `onSelectionChange`: one reaction on the state's
 * selection, reporting its index or `null` once per change, also while a
 * finger or hover drives the state and `matchedIndex` is a preview. A state
 * built without the hooks carries no selected index; for it nothing is
 * reported while it is driven. The selection the state was created with is
 * not a change. The callback is held in a ref: callers pass inline
 * functions.
 */
export const usePressSelection = (
  value: {
    isActive: SharedValue<boolean>;
    isSelected: SharedValue<boolean>;
    matchedIndex: SharedValue<number>;
  } & PressSelectedIndexHolder,
  initialSelection: number | null,
  onSelectionChange: ((index: number | null) => void) | undefined,
) => {
  const [isSelected, setIsSelected] = React.useState(initialSelection !== null);
  const callbackRef = useFunctionRef(onSelectionChange);
  const report = React.useCallback(
    (index: number | null) => {
      callbackRef.current?.(index);
    },
    [callbackRef],
  );
  const reported = useSharedValue<number | null>(initialSelection);

  // The hooks' states carry the selected index apart from the preview.
  const selectedIndex = getPressSelectedIndex(value);

  useAnimatedReaction(
    () => ({
      active: value.isActive.value,
      selected: value.isSelected.value,
      index: value.matchedIndex.value,
      selectedIndex: selectedIndex ? selectedIndex.value : null,
    }),
    (current, previous) => {
      if (current.selected !== previous?.selected) {
        runOnJS(setIsSelected)(current.selected);
      }
      if (!selectedIndex && current.selected && current.active) return;
      const index = selectedIndex ? current.selectedIndex : current.index;
      const next = current.selected ? index : null;
      if (next === reported.value) return;
      reported.value = next;
      runOnJS(report)(next);
    },
  );

  return isSelected;
};
