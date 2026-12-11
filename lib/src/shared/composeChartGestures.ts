import { Gesture } from "react-native-gesture-handler";
import type { SharedValue } from "react-native-reanimated";
import type { ChartPressPanConfig, ComposedGesture } from "../types";
import { chartHoverGesture } from "./press/chartHoverGesture";
import { chartPressPanGesture } from "./press/chartPressPanGesture";
import type { PressEvent, PressModel } from "./press/reduceChartPress";
import {
  composeTransformGestures,
  type PanTransformGestureConfig,
  type PinchTransformGestureConfig,
  type ViewportDispatch,
} from "./viewport/transformGestures";

/**
 * A chart's gesture: the custom gestures raced with the transform gestures
 * (when the chart has a transformState) and the press gesture (when it has
 * a press state), with hover running alongside the press when it is on.
 * Composition only: each gesture's callbacks are built in its own module.
 */
export const composeChartGestures = ({
  customGestures,
  transform,
  press,
}: {
  customGestures: ComposedGesture | undefined;
  transform:
    | {
        dispatch: ViewportDispatch;
        pan: PanTransformGestureConfig | undefined;
        pinch: PinchTransformGestureConfig | undefined;
      }
    | undefined;
  press:
    | {
        dispatch: (event: PressEvent) => void;
        model: SharedValue<PressModel>;
        panConfig: ChartPressPanConfig | undefined;
        gestureLongPressDelay: number;
        hover: boolean;
        isTransforming?: () => boolean;
      }
    | undefined;
}) => {
  let gesture = customGestures ?? Gesture.Race();
  if (transform) {
    const transformGestures = composeTransformGestures(transform.dispatch, {
      pan: transform.pan,
      pinch: transform.pinch,
    });
    if (transformGestures) gesture = Gesture.Race(gesture, transformGestures);
  }
  if (press) {
    gesture = Gesture.Race(
      gesture,
      chartPressPanGesture({
        dispatch: press.dispatch,
        model: press.model,
        panConfig: press.panConfig,
        gestureLongPressDelay: press.gestureLongPressDelay,
        isTransforming: press.isTransforming,
      }),
    );
    if (press.hover) {
      gesture = Gesture.Simultaneous(
        gesture,
        chartHoverGesture(press.dispatch),
      );
    }
  }
  return gesture;
};
