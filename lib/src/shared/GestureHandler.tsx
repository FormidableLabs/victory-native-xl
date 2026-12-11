import {
  GestureDetector,
  type GestureType,
} from "react-native-gesture-handler";
import Animated from "react-native-reanimated";
import { StyleSheet } from "react-native";
import * as React from "react";
import type { ComposedGesture, GestureHandlerConfig } from "../types";
import { isSamePlainValue } from "../hooks/useStableValue";

type GestureHandlerProps = {
  gesture: ComposedGesture | GestureType;
  debug?: boolean;
  config?: GestureHandlerConfig;
};
const GestureHandlerView = ({
  gesture,
  debug = false,
  config,
}: GestureHandlerProps) => {
  return (
    <GestureDetector {...config} gesture={gesture}>
      <Animated.View style={debug ? styles.debugOverlay : styles.overlay} />
    </GestureDetector>
  );
};

const isSameProps = (a: GestureHandlerProps, b: GestureHandlerProps) =>
  a.gesture === b.gesture &&
  a.debug === b.debug &&
  isSamePlainValue(a.config, b.config);

/**
 * Each detector render makes Gesture Handler prepare the gesture again and
 * send its config to native; before 3.3 every prepare also appends to a
 * reused gesture's relation lists. So it renders only for a new gesture or a
 * config that is not equal by value.
 */
export const GestureHandler = React.memo(GestureHandlerView, isSameProps);

const overlay = {
  position: "absolute",
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
} as const;

const styles = StyleSheet.create({
  overlay: {
    ...overlay,
    backgroundColor: "transparent",
  },
  debugOverlay: {
    ...overlay,
    backgroundColor: "rgba(100, 200, 255, 0.4)",
  },
});
