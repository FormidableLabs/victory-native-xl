import type { ChartPressPanConfig, PanGesture } from "../../types";
import { isSameElements, isSamePlainValue } from "../../hooks/useStableValue";
import { isList } from "../../utils/tuples";
import { toGestureOffset } from "../gestureOffset";

type ArrayItem<T> = T extends readonly (infer Item)[] ? Item : T;
type ChartPressExternalGesture = ArrayItem<
  NonNullable<ChartPressPanConfig["simultaneousWithExternalGesture"]>
>;
type OffsetParam<
  K extends "activeOffsetX" | "activeOffsetY" | "failOffsetX" | "failOffsetY",
> = Parameters<PanGesture[K]>[0];

type ChartPressPanGesture = {
  activateAfterLongPress: (
    delay: NonNullable<ChartPressPanConfig["activateAfterLongPress"]>,
  ) => void;
  activeOffsetX: (offset: OffsetParam<"activeOffsetX">) => void;
  activeOffsetY: (offset: OffsetParam<"activeOffsetY">) => void;
  failOffsetX: (offset: OffsetParam<"failOffsetX">) => void;
  failOffsetY: (offset: OffsetParam<"failOffsetY">) => void;
  simultaneousWithExternalGesture: (
    ...gestures: ChartPressExternalGesture[]
  ) => void;
};

export const applyChartPressPanConfig = ({
  panGesture,
  panConfig,
  gestureLongPressDelay,
}: {
  panGesture: ChartPressPanGesture;
  panConfig?: ChartPressPanConfig;
  gestureLongPressDelay: number;
}) => {
  if (!panConfig) {
    panGesture.activateAfterLongPress(gestureLongPressDelay);
    return;
  }

  if (panConfig.activateAfterLongPress !== undefined) {
    panGesture.activateAfterLongPress(panConfig.activateAfterLongPress);
  }
  if (panConfig.activeOffsetX !== undefined) {
    panGesture.activeOffsetX(toGestureOffset(panConfig.activeOffsetX));
  }
  if (panConfig.activeOffsetY !== undefined) {
    panGesture.activeOffsetY(toGestureOffset(panConfig.activeOffsetY));
  }
  if (panConfig.failOffsetX !== undefined) {
    panGesture.failOffsetX(toGestureOffset(panConfig.failOffsetX));
  }
  if (panConfig.failOffsetY !== undefined) {
    panGesture.failOffsetY(toGestureOffset(panConfig.failOffsetY));
  }
  if (panConfig.simultaneousWithExternalGesture !== undefined) {
    const gestures = isList(panConfig.simultaneousWithExternalGesture)
      ? panConfig.simultaneousWithExternalGesture
      : [panConfig.simultaneousWithExternalGesture];
    panGesture.simultaneousWithExternalGesture(...gestures);
  }
};

const externalGestures = (config: ChartPressPanConfig) => {
  const gestures = config.simultaneousWithExternalGesture;
  if (gestures === undefined) return [];
  return isList(gestures) ? gestures : [gestures];
};

/**
 * Compares press pan configs by value, but each external gesture by
 * identity: Gesture Handler links a ref by identity, and two refs that are
 * not attached yet are equal by value.
 */
export const isSameChartPressPanConfig = (
  a: ChartPressPanConfig | undefined,
  b: ChartPressPanConfig | undefined,
) => {
  if (a === b) return true;
  if (a === undefined || b === undefined) return false;
  const { simultaneousWithExternalGesture: _a, ...restA } = a;
  const { simultaneousWithExternalGesture: _b, ...restB } = b;
  return (
    isSameElements(externalGestures(a), externalGestures(b)) &&
    isSamePlainValue(restA, restB)
  );
};
