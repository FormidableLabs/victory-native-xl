import React from "react";
import { Gesture } from "react-native-gesture-handler";
import { CartesianChart, type ChartPressPanConfig } from "victory-native";
import type { GestureHandlerConfig } from "../src/types";
import {
  composeTransformGestures,
  panTransformGesture,
  pinchTransformGesture,
  type ViewportDispatch,
} from "../src/shared/viewport/transformGestures";
import type { ChartTransformState } from "../src/shared/viewport/useChartTransformState";

// Run against both RNGH 2 and 3: their builder type export names differ.
export function GestureHandlerTypes({
  state,
  dispatch,
}: {
  state: ChartTransformState;
  dispatch: ViewportDispatch;
}) {
  const pan: ReturnType<typeof Gesture.Pan> = panTransformGesture(dispatch, {
    activeOffsetX: [-20, 20],
    failOffsetY: [-12, 12],
  });
  const pinch: ReturnType<typeof Gesture.Pinch> =
    pinchTransformGesture(dispatch);
  const transform = composeTransformGestures(dispatch, {
    pinch: { dimensions: "x" },
  });
  const raced = transform ? Gesture.Race(transform, pan) : pan;
  const external = Gesture.Native();
  const press: ChartPressPanConfig = {
    activateAfterLongPress: 120,
    simultaneousWithExternalGesture: [external, pan],
  };
  const config: GestureHandlerConfig = {
    userSelect: "none",
    touchAction: "pan-y",
    enableContextMenu: false,
  };

  return (
    <CartesianChart
      data={[{ x: 1, y: 2 }]}
      xKey="x"
      yKeys={["y"]}
      customGestures={Gesture.Race(
        Gesture.Simultaneous(pan, pinch),
        Gesture.Exclusive(Gesture.Tap(), Gesture.LongPress()),
        raced,
      )}
      chartPressConfig={{ pan: press }}
      gestureHandlerConfig={config}
      transformState={state}
    >
      {() => null}
    </CartesianChart>
  );
}
