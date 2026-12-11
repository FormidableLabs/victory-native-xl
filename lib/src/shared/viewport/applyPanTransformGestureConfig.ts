import type { PanGesture, ReadonlyRange } from "../../types";
import { toGestureOffset } from "../gestureOffset";

type Dimension = "x" | "y";
type ExtractSingleParam<T> = T extends (arg: infer P) => unknown ? P : never;

export type PanTransformGestureConfig = {
  enabled?: boolean;
  dimensions?: Dimension | readonly Dimension[];
  activateAfterLongPress?: ExtractSingleParam<
    PanGesture["activateAfterLongPress"]
  >;
  activeOffsetX?: ReadonlyRange<
    ExtractSingleParam<PanGesture["activeOffsetX"]>
  >;
  activeOffsetY?: ReadonlyRange<
    ExtractSingleParam<PanGesture["activeOffsetY"]>
  >;
  failOffsetX?: ReadonlyRange<ExtractSingleParam<PanGesture["failOffsetX"]>>;
  failOffsetY?: ReadonlyRange<ExtractSingleParam<PanGesture["failOffsetY"]>>;
};

type PanTransformGesture = {
  activateAfterLongPress: (
    delay: ExtractSingleParam<PanGesture["activateAfterLongPress"]>,
  ) => void;
  activeOffsetX: (
    offset: ExtractSingleParam<PanGesture["activeOffsetX"]>,
  ) => void;
  activeOffsetY: (
    offset: ExtractSingleParam<PanGesture["activeOffsetY"]>,
  ) => void;
  failOffsetX: (offset: ExtractSingleParam<PanGesture["failOffsetX"]>) => void;
  failOffsetY: (offset: ExtractSingleParam<PanGesture["failOffsetY"]>) => void;
};

export const applyPanTransformGestureConfig = ({
  panGesture,
  panConfig,
}: {
  panGesture: PanTransformGesture;
  panConfig: PanTransformGestureConfig;
}) => {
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
};
