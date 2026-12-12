import { type SkPath } from "react-native-skia";
import * as React from "react";
import {
  runOnUI,
  type SharedValue,
  useDerivedValue,
  useSharedValue,
  withDecay,
  withSpring,
  withTiming,
  type WithDecayConfig,
  type WithSpringConfig,
  type WithTimingConfig,
} from "react-native-reanimated";
import {
  getPathAtProgress,
  makePathTransition,
  retargetPathTransition,
  type PathTransition,
} from "./pathTransition";
import { useStablePlainValue } from "../../hooks/useStableValue";

export type PathAnimationConfig =
  | ({ type: "timing" } & WithTimingConfig)
  | ({ type: "spring" } & WithSpringConfig)
  | ({ type: "decay" } & WithDecayConfig);

export const DEFAULT_ANIMATION: PathAnimationConfig = {
  type: "timing",
  duration: 300,
};

function isWithDecayConfig(
  config: PathAnimationConfig,
): config is WithDecayConfig & { type: "decay" } {
  "worklet";
  return config.type === "decay";
}

function isWithTimingConfig(
  config: PathAnimationConfig,
): config is WithTimingConfig & { type: "timing" } {
  "worklet";
  return config.type === "timing";
}

function isWithSpringConfig(
  config: PathAnimationConfig,
): config is WithSpringConfig & { type: "spring" } {
  "worklet";
  return config.type === "spring";
}

/** Resets `progress` to 0 and animates it with `config`. */
export const animateProgress = (
  progress: SharedValue<number>,
  config: PathAnimationConfig,
) => {
  "worklet";
  progress.set(0);
  if (isWithTimingConfig(config)) {
    progress.set(withTiming(1, config));
  } else if (isWithSpringConfig(config)) {
    progress.set(withSpring(1, config));
  } else if (isWithDecayConfig(config)) {
    progress.set(withDecay(config));
  }
};

export const useAnimatedPath = (
  currentPathProp: SkPath,
  animConfigProp: PathAnimationConfig = DEFAULT_ANIMATION,
) => {
  // Usually an inline literal: compared by value so a re-render with the same
  // config does not restart the animation. An easing made while rendering is
  // a new function each time, which no stored config could match.
  const animConfig = useStablePlainValue(animConfigProp);
  // Starts at rest on the first path: mounting has nothing to animate.
  const progressSV = useSharedValue(1);

  // The transition being played. Paths are immutable, so they are shared with
  // the caller instead of being copied.
  const transitionSV = useSharedValue<PathTransition>({
    from: currentPathProp,
    to: currentPathProp,
    tween: null,
  });

  // The path we are animating to, or showing once the animation is over.
  const targetPathRef = React.useRef(currentPathProp);

  // This effect starts a new transition when the path changes.
  React.useEffect(() => {
    const oldTarget = targetPathRef.current;
    if (oldTarget === currentPathProp) {
      // Nothing to animate to: the component only rendered again.
      return;
    }
    targetPathRef.current = currentPathProp;

    // Whether, and how, the old and new targets can be interpolated is
    // decided here, once, instead of on every frame of the animation.
    const next = makePathTransition(oldTarget, currentPathProp);

    // The new animation starts from the path on screen, which only the UI
    // thread knows: an animation the new target interrupts goes on from where
    // it is instead of jumping back to its own target. The transition and
    // the progress change in one step, so no frame mixes them.
    runOnUI((plan: PathTransition, config: PathAnimationConfig) => {
      "worklet";
      transitionSV.value = retargetPathTransition(
        transitionSV.value,
        progressSV.value,
        plan,
      );
      animateProgress(progressSV, config);
    })(next, animConfig);
  }, [currentPathProp, animConfig, transitionSV, progressSV]);

  const animatedPath = useDerivedValue<SkPath>(() =>
    getPathAtProgress(transitionSV.value, progressSV.value),
  );

  return animatedPath;
};
