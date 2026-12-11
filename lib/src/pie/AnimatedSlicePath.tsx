import * as React from "react";
import { Path, type PathProps, type SkiaDefaultProps } from "react-native-skia";
import type { SharedValue } from "react-native-reanimated";
import { isDeepEqual } from "../utils/isDeepEqual";
import type { PieSliceData } from "./PieSlice";
import { useAnimatedSlicePath } from "./hooks/useAnimatedSlicePath";
import { syncPropsToSharedValues } from "../shared/animation/AnimatedPath";
import type { PathAnimationConfig } from "../shared/animation/useAnimatedPath";

type AnimatedSlicePathProps = {
  slice: PieSliceData;
  entering: boolean;
  enterAngle: number;
  animate: PathAnimationConfig;
} & Omit<SkiaDefaultProps<PathProps, "start" | "end">, "path">;

/**
 * An animated `Pie.Slice` path. As in AnimatedPath, every other prop is a
 * shared value too: Skia does not take a mix of shared and plain props.
 */
export function AnimatedSlicePath({
  slice,
  entering,
  enterAngle,
  animate,
  children,
  ...rest
}: AnimatedSlicePathProps) {
  const path = useAnimatedSlicePath(slice, entering, enterAngle, animate);
  // One shared value per prop, created once from the first props.
  const [animProps] = React.useState(() => {
    const values: Record<string, SharedValue<unknown>> = {};
    syncPropsToSharedValues(rest, values);
    return values;
  });
  // The props last written into animProps, kept outside render.
  const syncedRest = React.useRef(rest);

  React.useEffect(() => {
    if (!isDeepEqual(rest, syncedRest.current)) {
      syncPropsToSharedValues(rest, animProps);
      syncedRest.current = rest;
    }
  }, [rest, animProps]);

  return (
    <Path path={path} {...animProps}>
      {children}
    </Path>
  );
}
