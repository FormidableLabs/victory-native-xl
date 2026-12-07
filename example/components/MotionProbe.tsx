import * as React from "react";
import {
  isSharedValue,
  useAnimatedReaction,
  type SharedValue,
} from "react-native-reanimated";

/**
 * The perf lab's motion probe. A live example reports the thing that moves
 * (the window's right edge, the sweep head) in data units; the lab samples
 * it on every UI frame to find jumps. Without a lab around the example, the
 * hook does nothing.
 */
export const MotionProbeContext =
  React.createContext<SharedValue<number> | null>(null);

/**
 * Reports `value`: a number from a render is written after its commit; a
 * shared value is copied on the UI thread whenever it changes.
 */
export function useMotionProbe(value: number | SharedValue<number>) {
  const probe = React.useContext(MotionProbeContext);
  const shared = isSharedValue<number>(value) ? value : null;

  React.useLayoutEffect(() => {
    if (probe && typeof value === "number") probe.value = value;
  });

  useAnimatedReaction(
    () => (shared ? shared.value : null),
    (current) => {
      if (probe && current !== null) probe.value = current;
    },
  );
}
