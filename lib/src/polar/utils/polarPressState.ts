import type { SharedValue } from "react-native-reanimated";
import {
  createPressSelectedIndex,
  getInitialSelection,
} from "../../shared/press/pressStates";

export type PolarPressState = {
  /** A finger (or the hover pointer) drives the state. */
  isActive: SharedValue<boolean>;
  /** The state holds a selection; when no finger drives it, it shows it. */
  isSelected: SharedValue<boolean>;
  /** Index into the chart's data of the slice under the press; -1 for none. */
  matchedIndex: SharedValue<number>;
  /** The matched slice's value (the valueKey field); 0 for none. */
  value: SharedValue<number>;
  /** The pointer's angle from the centre: degrees in [0, 360), 0 = 3 o'clock, clockwise. */
  angle: SharedValue<number>;
  /** The pointer's distance from the centre, px before the chart transform. */
  radius: SharedValue<number>;
  /** The matched slice's centroid (mid-angle, mid-radius), px before the chart transform. */
  centroid: { x: SharedValue<number>; y: SharedValue<number> };
};

/**
 * A polar press state. `initialSelectedIndex` is a selection the chart resolves
 * once it has data: `isSelected` true and `matchedIndex` the index, every
 * number 0 until then.
 */
export const createPolarPressState = (
  makeValue: <T>(value: T) => SharedValue<T>,
  initialSelectedIndex?: number,
): PolarPressState => {
  const selected = getInitialSelection(initialSelectedIndex);
  return {
    isActive: makeValue(false),
    isSelected: makeValue(selected !== null),
    matchedIndex: makeValue(selected ?? -1),
    value: makeValue(0),
    angle: makeValue(0),
    radius: makeValue(0),
    centroid: { x: makeValue(0), y: makeValue(0) },
    ...createPressSelectedIndex(makeValue, selected),
  };
};

/**
 * Back to the reset values: inactive, no match, every number 0. `isSelected`
 * is the apply step's to write.
 */
export const resetPolarPressState = (state: PolarPressState) => {
  "worklet";
  state.isActive.value = false;
  state.matchedIndex.value = -1;
  state.value.value = 0;
  state.angle.value = 0;
  state.radius.value = 0;
  state.centroid.x.value = 0;
  state.centroid.y.value = 0;
};
