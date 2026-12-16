import * as React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFont } from "react-native-skia";
import { CartesianChart, StackedArea } from "victory-native";
import { InfoCard } from "../components/InfoCard";
import { appColors } from "../consts/colors";
import inter from "../assets/inter-medium.ttf";

// Each layer is missing one value. The top layer should always rest on the
// bottom layer, and sit on the baseline where the bottom layer is missing.
const DATA = [
  { x: 0, low: 20, high: 10 },
  { x: 1, low: 25, high: 10 },
  { x: 2, low: 30, high: 10 },
  { x: 3, low: null, high: 10 },
  { x: 4, low: 30, high: 10 },
  { x: 5, low: 25, high: 10 },
  { x: 6, low: 20, high: null },
  { x: 7, low: 25, high: 10 },
  { x: 8, low: 30, high: 10 },
];

export default function StackedAreaGapsDebugScreen() {
  const font = useFont(inter, 12);

  return (
    <SafeAreaView style={styles.safeView}>
      <ScrollView contentContainerStyle={styles.content}>
        <InfoCard>
          Debug fixture for stacked areas with missing values. The blue layer
          should rest on the orange one everywhere, drop to the baseline at x =
          3 where orange is missing, and break at x = 6 where it is missing
          itself.
        </InfoCard>
        <View testID="stacked-area-gaps-chart" style={styles.chartFrame}>
          <CartesianChart
            data={DATA}
            xKey="x"
            yKeys={["low", "high"]}
            domain={{ y: [0, 50] }}
            padding={{ left: 8, right: 16, top: 12, bottom: 12 }}
            xAxis={{ font, tickCount: 9 }}
            yAxis={[{ font, tickCount: 5 }]}
          >
            {({ points, chartBounds }) => (
              <StackedArea
                points={[points.low, points.high]}
                y0={chartBounds.bottom}
                colors={["#f97316", "#2563eb"]}
              />
            )}
          </CartesianChart>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeView: {
    flex: 1,
    backgroundColor: appColors.viewBackground.light,
    $dark: {
      backgroundColor: appColors.viewBackground.dark,
    },
  },
  content: {
    padding: 16,
    gap: 14,
  },
  chartFrame: {
    height: 260,
  },
});
