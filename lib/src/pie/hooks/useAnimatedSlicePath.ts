import * as React from "react";
import type { SkPath } from "react-native-skia";
import {
  runOnUI,
  useDerivedValue,
  useSharedValue,
  withDecay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import type { PieSliceData } from "../PieSlice";
import type { PathAnimationConfig } from "../../shared/animation/useAnimatedPath";
import {
  useStablePlainValue,
  useStableValue,
} from "../../hooks/useStableValue";
import {
  buildSlicePath,
  getSliceGeometry,
  type SliceGeometry,
} from "../utils/buildSlicePath";
import {
  enteringSliceGeometry,
  lerpSliceGeometry,
  retargetSliceTween,
} from "../utils/sliceGeometryTween";

// Progress runs 0 → 1 on the same drivers as useAnimatedPath.
const animateProgress = (config: PathAnimationConfig) => {
  "worklet";

  if (config.type === "timing") return withTiming(1, config);
  if (config.type === "spring") return withSpring(1, config);
  return withDecay(config);
};

/**
 * The path of an animated `Pie.Slice`: its geometry tweens towards the slice's
 * and the path is rebuilt from it every frame. A slice that is `entering`
 * (added after the chart's first render) grows from zero sweep at `enterAngle`;
 * any other starts at its target.
 */
export const useAnimatedSlicePath = (
  slice: PieSliceData,
  entering: boolean,
  enterAngle: number,
  animConfigProp: PathAnimationConfig,
) => {
  // Both usually change identity on every render (an inline config, a new
  // slice with the same angles): compared by value so only a real change
  // starts a tween. An easing made while rendering is a new function each
  // time, which no stored config could match.
  const animConfig = useStablePlainValue(animConfigProp);
  const target = useStableValue(getSliceGeometry(slice));

  // Owned by this slice; only the first render's values are used.
  const fromSV = useSharedValue<SliceGeometry>(
    entering ? enteringSliceGeometry(target, enterAngle) : target,
  );
  const toSV = useSharedValue<SliceGeometry>(target);
  const progressSV = useSharedValue(entering ? 0 : 1);

  // The target of the last tween. Empty at first, so the first effect starts
  // an entering slice's tween.
  const targetRef = React.useRef<SliceGeometry | null>(null);

  React.useEffect(() => {
    if (targetRef.current === target) {
      // Nothing to animate to: the component only rendered again.
      return;
    }
    targetRef.current = target;
    runOnUI((next: SliceGeometry, config: PathAnimationConfig) => {
      "worklet";

      const tween = retargetSliceTween(
        fromSV.value,
        toSV.value,
        progressSV.value,
        next,
      );
      fromSV.value = tween.from;
      toSV.value = tween.to;
      progressSV.value = tween.progress;
      if (tween.animate) progressSV.value = animateProgress(config);
    })(target, animConfig);
  }, [target, animConfig, fromSV, toSV, progressSV]);

  return useDerivedValue<SkPath>(() =>
    buildSlicePath(
      lerpSliceGeometry(fromSV.value, toSV.value, progressSV.value),
    ),
  );
};
