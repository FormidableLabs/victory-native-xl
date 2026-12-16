import type { RecordedGesture } from "../stubs/react-native-gesture-handler";
import { asCallback, type TestCallback } from "../../utils/receivedCallback";

/** The callback a recorded gesture chain was given for `name`. */
export const gestureCallback = (
  gesture: RecordedGesture | undefined,
  name: string,
): TestCallback => asCallback(gesture?.[name], `The gesture's ${name}`);

/** A Pan chain's callbacks by builder method; reading one it was not given throws. */
export type PanCallbacks = Record<
  | "onStart"
  | "onEnd"
  | "onFinalize"
  | "onTouchesDown"
  | "onTouchesMove"
  | "onTouchesUp",
  TestCallback
>;

/** The callbacks a recorded Pan chain was given, read when a test fires one. */
export const gestureCallbacks = (gesture: RecordedGesture): PanCallbacks => ({
  get onStart() {
    return gestureCallback(gesture, "onStart");
  },
  get onEnd() {
    return gestureCallback(gesture, "onEnd");
  },
  get onFinalize() {
    return gestureCallback(gesture, "onFinalize");
  },
  get onTouchesDown() {
    return gestureCallback(gesture, "onTouchesDown");
  },
  get onTouchesMove() {
    return gestureCallback(gesture, "onTouchesMove");
  },
  get onTouchesUp() {
    return gestureCallback(gesture, "onTouchesUp");
  },
});
