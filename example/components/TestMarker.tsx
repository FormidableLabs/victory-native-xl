import * as React from "react";
import { StyleSheet, View } from "react-native";

const SIZE = 12;

/**
 * A small ring that device flows target by `testID`: e2e tools can press
 * an element's centre on any screen size, but not a point inside a canvas.
 * Touches pass through to the chart below. `x` and `y` are in the parent
 * view's coordinates, so the parent must be the chart's frame.
 */
export function TestMarker({ id, x, y }: { id: string; x: number; y: number }) {
  return (
    <View
      testID={id}
      accessible
      accessibilityLabel={id}
      pointerEvents="none"
      style={[styles.marker, { left: x - SIZE / 2, top: y - SIZE / 2 }]}
    />
  );
}

const styles = StyleSheet.create({
  marker: {
    position: "absolute",
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: 2,
    borderColor: "#111827",
  },
});
