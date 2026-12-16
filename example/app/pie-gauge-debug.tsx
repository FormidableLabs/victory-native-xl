import * as React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Pie, PolarChart } from "victory-native";
import { InfoCard } from "../components/InfoCard";
import { Text } from "../components/Text";
import { appColors } from "../consts/colors";

const GAUGE_DATA = [{ label: "Score", value: 72, color: "#2563eb" }];
const ZERO_DATA = [
  { label: "A", value: 0, color: "#2563eb" },
  { label: "B", value: 0, color: "#f97316" },
];
const PIE_DATA = [
  { label: "A", value: 1, color: "#2563eb" },
  { label: "B", value: 3, color: "#f97316" },
];

export default function PieGaugeDebugScreen() {
  return (
    <SafeAreaView style={styles.safeView}>
      <ScrollView contentContainerStyle={styles.content}>
        <InfoCard>
          Debug fixture for pie edge cases. The gauge is a single value over a
          180° sweep and should draw as a top half ring. The all-zero pie should
          draw nothing. The last pie is a normal control.
        </InfoCard>

        <Text style={styles.heading}>Single-value gauge</Text>
        <View testID="pie-gauge-chart" style={styles.chartFrame}>
          <PolarChart
            data={GAUGE_DATA}
            labelKey="label"
            valueKey="value"
            colorKey="color"
          >
            <Pie.Chart
              innerRadius="60%"
              startAngle={180}
              circleSweepDegrees={180}
            />
          </PolarChart>
        </View>

        <Text style={styles.heading}>All-zero values</Text>
        <View testID="pie-zero-chart" style={styles.chartFrame}>
          <PolarChart
            data={ZERO_DATA}
            labelKey="label"
            valueKey="value"
            colorKey="color"
          >
            <Pie.Chart />
          </PolarChart>
        </View>

        <Text style={styles.heading}>Control</Text>
        <View testID="pie-control-chart" style={styles.chartFrame}>
          <PolarChart
            data={PIE_DATA}
            labelKey="label"
            valueKey="value"
            colorKey="color"
          >
            <Pie.Chart />
          </PolarChart>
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
  heading: {
    fontSize: 18,
    fontWeight: "700",
  },
  chartFrame: {
    height: 180,
  },
});
