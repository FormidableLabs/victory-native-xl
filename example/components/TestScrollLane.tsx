import * as React from "react";
import { StyleSheet, View } from "react-native";

/**
 * A thin strip down the left edge of a screen that device flows name in
 * `scroll-to`'s `within`. The flow then drags the page from the strip's
 * centre, 12 px in, so in a page with 16 px of padding a chart that pans
 * does not take the drag. The strip reaches past the padding, because
 * `scroll-to` sees the page move only in elements under it. Touches pass
 * through to the page below. Put it after the `ScrollView`, in the same
 * parent.
 */
export function TestScrollLane({ id }: { id: string }) {
  return (
    <View
      testID={id}
      accessible
      accessibilityLabel={id}
      pointerEvents="none"
      style={styles.lane}
    />
  );
}

const styles = StyleSheet.create({
  lane: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 24,
  },
});
