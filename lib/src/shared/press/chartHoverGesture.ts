import { Gesture } from "react-native-gesture-handler";
import { getChartTouchCoordinates } from "./getChartTouchCoordinates";

type HoverEvent =
  | { type: "HOVER"; x: number; y: number }
  | { type: "HOVER_EXIT" };

/** Feeds a hover event to the chart's press reducer; runs as a worklet. */
export type HoverDispatch = (event: HoverEvent) => void;

export type HoverGesture = ReturnType<typeof Gesture.Hover>;

/**
 * The chart's hover gesture: a pointer over the chart
 * drives the first press state as a press would, and leaving clears it.
 */
export const chartHoverGesture = (dispatch: HoverDispatch): HoverGesture => {
  // One chain from Gesture.Hover(), so the worklets plugin workletizes every
  // callback; each also says "worklet", which the unit test checks.
  return Gesture.Hover()
    .onBegin((e) => {
      "worklet";
      const p = getChartTouchCoordinates({ touch: e });
      dispatch({ type: "HOVER", x: p.x, y: p.y });
    })
    .onUpdate((e) => {
      "worklet";
      const p = getChartTouchCoordinates({ touch: e });
      dispatch({ type: "HOVER", x: p.x, y: p.y });
    })
    .onEnd(() => {
      "worklet";
      dispatch({ type: "HOVER_EXIT" });
    })
    .onFinalize(() => {
      "worklet";
      // A no-op after onEnd.
      dispatch({ type: "HOVER_EXIT" });
    });
};
