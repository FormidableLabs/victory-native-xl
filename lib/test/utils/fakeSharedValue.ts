import type { SharedValue } from "react-native-reanimated";

const isUpdater = <T>(next: T | ((value: T) => T)): next is (value: T) => T =>
  typeof next === "function";

/**
 * A plain `SharedValue` for tests that run worklet code on the JS thread.
 * It is not a Reanimated mutable, so Reanimated's own `isSharedValue` returns
 * false for it.
 */
export const fakeSharedValue = <T>(initial: T): SharedValue<T> => {
  const box: SharedValue<T> = {
    value: initial,
    get: () => box.value,
    set: (next) => {
      box.value = isUpdater(next) ? next(box.value) : next;
    },
    addListener: () => {},
    removeListener: () => {},
    modify: (modifier) => {
      if (modifier) box.value = modifier(box.value);
    },
  };
  return box;
};
