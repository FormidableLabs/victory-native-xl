import * as React from "react";
import {
  runOnUI,
  useDerivedValue,
  useSharedValue,
} from "react-native-reanimated";
import {
  animateProgress,
  DEFAULT_ANIMATION,
  type PathAnimationConfig,
} from "./useAnimatedPath";
import { useStablePlainValue } from "../../hooks/useStableValue";

const isSameNumbers = (a: number[], b: number[]) =>
  a.length === b.length && a.every((value, i) => Object.is(value, b[i]));

/** The numbers on screen at `t`, from `a` (0) to `b` (1). */
const numbersAt = (a: number[], b: number[], t: number) => {
  "worklet";
  if (t === 0) return a;
  if (t === 1) return b;
  if (a.length !== b.length) return t > 0.5 ? b : a;
  return b.map((value, i) => {
    const start = a[i];
    return start === undefined ? NaN : start + (value - start) * t;
  });
};

/**
 * `useAnimatedPath` for a list of numbers: each change animates from the
 * numbers on screen, number by number. Lists of different lengths cannot be
 * interpolated and switch halfway, as paths that cannot be interpolated do.
 */
export const useAnimatedNumbers = (
  numbers: number[],
  animConfigProp: PathAnimationConfig = DEFAULT_ANIMATION,
) => {
  // Usually an inline literal: compared by value so a re-render with the same
  // config does not restart the animation. An easing made while rendering is
  // a new function each time, which no stored config could match.
  const animConfig = useStablePlainValue(animConfigProp);
  const progress = useSharedValue(0);
  const from = useSharedValue(numbers);
  const to = useSharedValue(numbers);

  // The numbers we are animating to, or showing once the animation is over.
  const targetRef = React.useRef(numbers);

  React.useEffect(() => {
    if (isSameNumbers(targetRef.current, numbers)) {
      // Nothing to animate to: the component only rendered again.
      return;
    }
    targetRef.current = numbers;
    // Read and restarted on the UI thread, which owns what is on screen.
    runOnUI((next: number[], config: PathAnimationConfig) => {
      "worklet";
      from.value = numbersAt(from.value, to.value, progress.value);
      to.value = next;
      animateProgress(progress, config);
    })(numbers, animConfig);
  }, [numbers, animConfig, from, to, progress]);

  return useDerivedValue(() => numbersAt(from.value, to.value, progress.value));
};
