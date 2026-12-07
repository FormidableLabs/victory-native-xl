import { Gesture } from "react-native-gesture-handler";
import type { ComposedGesture, PanGesture, PinchGesture } from "../../types";
import {
  applyPanTransformGestureConfig,
  type PanTransformGestureConfig,
} from "./applyPanTransformGestureConfig";
import type { ViewportEvent } from "./reduceChartViewport";
import type { ViewportDimensions } from "./viewportMath";
import { isList } from "../../utils/tuples";

export type { PanTransformGestureConfig } from "./applyPanTransformGestureConfig";

type Dimension = "x" | "y";

export type PinchTransformGestureConfig = {
  enabled?: boolean;
  dimensions?: Dimension | readonly Dimension[];
};

/** Feeds a viewport event to the chart's reducer; runs as a worklet. */
export type ViewportDispatch = (event: ViewportEvent) => void;

const toDimensions = (
  dimensions: Dimension | readonly Dimension[] = ["x", "y"],
): ViewportDimensions => {
  const list = isList(dimensions) ? dimensions : [dimensions];
  return { x: list.includes("x"), y: list.includes("y") };
};

/**
 * Pinch dispatches its cumulative scale and the current focal point every
 * frame; the reducer zooms by the change since the last frame about that
 * point, on top of whatever the pan has done meanwhile.
 */
export const pinchTransformGesture = (
  dispatch: ViewportDispatch,
  config: PinchTransformGestureConfig = {},
): PinchGesture => {
  const dims = toDimensions(config.dimensions);

  return Gesture.Pinch()
    .onBegin(() => {
      // A finger landed: stop a settle (momentum, snap) where it is.
      dispatch({ type: "INTERRUPT" });
    })
    .onStart((e) => {
      dispatch({ type: "PINCH_START", focalX: e.focalX, focalY: e.focalY });
    })
    .onChange((e) => {
      dispatch({
        type: "PINCH_CHANGE",
        scale: e.scale,
        focalX: e.focalX,
        focalY: e.focalY,
        dims,
      });
    })
    .onEnd(() => {
      dispatch({ type: "PINCH_END" });
    })
    .onFinalize(() => {
      // A no-op after PINCH_END; otherwise the pinch ended without one.
      dispatch({ type: "CANCEL", gesture: "pinch" });
    });
};

/**
 * `withPinch` says a pinch runs alongside: a one-axis pan then activates when a
 * second finger lands, so the pinch keeps the touch.
 */
export const panTransformGesture = (
  dispatch: ViewportDispatch,
  config: PanTransformGestureConfig = {},
  { withPinch = false }: { withPinch?: boolean } = {},
): PanGesture => {
  const dims = toDimensions(config.dimensions);

  let pan = Gesture.Pan();
  // Translate by the centroid of the fingers, as iOS does. Android's default
  // follows the leading finger, so a pinch, during which every pan step is
  // applied, would also pan by that finger's travel. Pan.averageTouches is
  // in every RNGH the peer range allows (since 2.0.0); the check keeps a
  // builder without it, such as a test mock, working as before.
  if (typeof pan.averageTouches === "function") {
    pan = pan.averageTouches(true);
  }
  // A pan along one axis activates on a 10 px drag along it and fails on one
  // across it, so a parent ScrollView can take a drag across. iOS needs the
  // active offset too: without one the pan activates before the fail
  // offset is reached. The pan config's own offsets, applied below, win.
  if (!dims.y) pan = pan.activeOffsetX([-10, 10]).failOffsetY([-10, 10]);
  if (!dims.x) pan = pan.activeOffsetY([-10, 10]).failOffsetX([-10, 10]);
  if (withPinch && dims.x !== dims.y) {
    pan = pan.onTouchesDown((e, manager) => {
      "worklet";
      // A second finger means a pinch, not a scroll. Activating here makes
      // the fail offset apply only while one finger is down, so a pinch whose
      // centroid drifts across the axis keeps the touch from the parent
      // (Android starts a pinch late, after the fingers spread). Without a
      // pinch, two fingers held together stay a multi-press.
      if (e.numberOfTouches >= 2) manager.activate();
    });
  }
  // The callbacks say "worklet" themselves: the Reanimated Babel plugin only
  // workletizes gesture callbacks in a chain that starts at Gesture.Pan(), and
  // without it they would run on the JS thread.
  pan = pan
    .onBegin(() => {
      "worklet";
      // A finger landed: stop a settle (momentum, snap) where it is.
      dispatch({ type: "INTERRUPT" });
    })
    .onStart(() => {
      "worklet";
      dispatch({ type: "PAN_START" });
    })
    .onChange((e) => {
      "worklet";
      dispatch({ type: "PAN_CHANGE", dx: e.changeX, dy: e.changeY, dims });
    })
    .onEnd((e) => {
      "worklet";
      dispatch({ type: "PAN_END", vx: e.velocityX, vy: e.velocityY });
    })
    .onFinalize(() => {
      "worklet";
      // A no-op after PAN_END; otherwise the pan ended without one.
      dispatch({ type: "CANCEL", gesture: "pan" });
    });

  applyPanTransformGestureConfig({ panGesture: pan, panConfig: config });

  return pan;
};

/**
 * The chart's pan and pinch, composed to run simultaneously. Each step is
 * incremental on the current window, so a pan during a pinch is applied.
 * Returns null when both are disabled.
 */
export const composeTransformGestures = (
  dispatch: ViewportDispatch,
  config: {
    pan?: PanTransformGestureConfig;
    pinch?: PinchTransformGestureConfig;
  } = {},
): ComposedGesture | null => {
  const pinchEnabled = config.pinch?.enabled ?? true;
  const panEnabled = config.pan?.enabled ?? true;
  if (!pinchEnabled && !panEnabled) return null;

  let gestures = Gesture.Simultaneous();
  if (pinchEnabled) {
    gestures = Gesture.Simultaneous(
      gestures,
      pinchTransformGesture(dispatch, config.pinch),
    );
  }
  if (panEnabled) {
    gestures = Gesture.Simultaneous(
      gestures,
      panTransformGesture(dispatch, config.pan, { withPinch: pinchEnabled }),
    );
  }
  return gestures;
};
