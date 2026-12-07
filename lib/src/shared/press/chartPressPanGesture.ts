import { Platform } from "react-native";
import { Gesture } from "react-native-gesture-handler";
import type { SharedValue } from "react-native-reanimated";
import type { ChartPressPanConfig } from "../../types";
import { applyChartPressPanConfig } from "./applyChartPressPanConfig";
import { getChartTouchCoordinates } from "./getChartTouchCoordinates";
import {
  pressYieldsToPinch,
  type PressEvent,
  type PressModel,
} from "./reduceChartPress";

/**
 * The press gesture: a Pan gesture used for its activateAfterLongPress
 * behavior. Each finger is tracked through onTouches* callbacks, which see
 * individual pointers; activation (onStart) is a separate event, so a
 * gesture can still be cancelled before any press state changes.
 *
 * Build a new one for each composed gesture: before 3.3, Gesture Handler
 * appends to a gesture's relation lists each time a composition prepares
 * it.
 */
export const chartPressPanGesture = ({
  dispatch,
  model,
  panConfig,
  gestureLongPressDelay,
  isTransforming,
}: {
  dispatch: (event: PressEvent) => void;
  model: SharedValue<PressModel>;
  panConfig: ChartPressPanConfig | undefined;
  gestureLongPressDelay: number;
  /** Whether the chart's own pan or pinch is active (a worklet). */
  isTransforming?: () => boolean;
}) => {
  // Gesture Handler on web sends a press's first onTouchesDown before the
  // press begins, and ignores fail() until it has begun. A boolean, so the
  // worklets capture no module object.
  const beginBeforeFail = Platform.OS === "web";
  const gesture = Gesture.Pan()
    .onTouchesDown((e, manager) => {
      // Android and web record the gestures again on each new pointer, so a
      // press that lost the race to a pan or pinch begins again with the next
      // finger and would cancel them when it activates.
      if (isTransforming?.()) {
        if (beginBeforeFail) manager.begin();
        manager.fail();
        return;
      }
      let yielded = false;
      for (const touch of e.changedTouches) {
        const p = getChartTouchCoordinates({ touch });
        const prev = model.value;
        dispatch({ type: "DOWN", id: touch.id, x: p.x, y: p.y });
        if (pressYieldsToPinch(prev, model.value)) yielded = true;
      }
      // The press dropped its pending fingers for a pinch, so fail it and
      // let the pinch activate.
      if (yielded) manager.fail();
    })
    .onStart(() => {
      dispatch({ type: "ACTIVATE" });
    })
    .onTouchesMove((e) => {
      for (const touch of e.changedTouches) {
        const p = getChartTouchCoordinates({ touch });
        dispatch({ type: "MOVE", id: touch.id, x: p.x, y: p.y });
      }
    })
    .onTouchesUp((e) => {
      for (const touch of e.changedTouches) {
        dispatch({ type: "UP", id: touch.id });
      }
    })
    .onTouchesCancelled((e) => {
      for (const touch of e.changedTouches) {
        dispatch({ type: "UP", id: touch.id, cancelled: true });
      }
    })
    .onEnd(() => {
      dispatch({ type: "END" });
    })
    .onFinalize((_e, success) => {
      dispatch({ type: "FINALIZE", cancelled: !success });
    });

  applyChartPressPanConfig({
    panGesture: gesture,
    panConfig,
    gestureLongPressDelay,
  });
  return gesture;
};
