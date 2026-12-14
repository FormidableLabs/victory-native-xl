import * as React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Easing } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Bar,
  CartesianChart,
  Pie,
  PolarChart,
  useChartTransformState,
} from "victory-native";
import { Button } from "../components/Button";
import { InfoCard } from "../components/InfoCard";
import { Text } from "../components/Text";
import { appColors } from "../consts/colors";

const DURATION = 1000;
const TICK_MS = 50;

const LOW = [2, 3, 2, 4, 3, 2].map((y, x) => ({ x, y }));
const HIGH = [9, 7, 10, 8, 9, 10].map((y, x) => ({ x, y }));

const SLICE_COLORS = ["#159ab0", "#d97706", "#7c3aed", "#dc2626"];
const toSlices = (values: number[]) =>
  values.map((value, i) => ({
    label: `s${i}`,
    value,
    color: SLICE_COLORS[i % SLICE_COLORS.length] ?? "#159ab0",
  }));
const SLICES_A = toSlices([1, 1, 1, 5]);
const SLICES_B = toSlices([5, 1, 1, 1]);

// The screen re-renders on a timer, and its `animate` configs make a new
// easing function on every render, as a component that React Compiler does
// not memoize does.
export default function InlineEasingDebugScreen() {
  "use no memo";
  const { state: transform } = useChartTransformState();
  const [high, setHigh] = React.useState(false);
  const [ticking, setTicking] = React.useState(true);
  const [renders, setRenders] = React.useState(0);
  const [changedAt, setChangedAt] = React.useState(() => Date.now());

  React.useEffect(() => {
    if (!ticking) return undefined;
    const id = setInterval(() => setRenders((value) => value + 1), TICK_MS);
    return () => clearInterval(id);
  }, [ticking]);

  const sinceChange = Math.min(9999, Date.now() - changedAt);

  return (
    <SafeAreaView style={styles.safeView}>
      <ScrollView contentContainerStyle={styles.content}>
        <InfoCard testID="inline-easing-info">
          Debug fixture for an animate config whose easing is made while
          rendering, on bars under geometry: &quot;fixed&quot; and on pie
          slices. The ticker re-renders this screen every 50 ms. Change data
          animates over 1 s with Easing.inOut(Easing.cubic): both charts must
          reach the new data about 1 s after the press while the ticker runs.
        </InfoCard>

        <View style={styles.controls}>
          <Button
            testID="inline-easing-change"
            title="Change data"
            onPress={() => {
              setHigh((value) => !value);
              setChangedAt(Date.now());
            }}
          />
          <Button
            testID="inline-easing-ticker"
            title={ticking ? "Stop ticker" : "Start ticker"}
            onPress={() => setTicking((value) => !value)}
          />
        </View>

        <Text testID="inline-easing-status">
          {`Data: ${high ? "B" : "A"}, ticker: ${ticking ? "on" : "off"}, renders: ${renders}, since change: ${sinceChange} ms`}
        </Text>

        <Text>Bar, geometry: &quot;fixed&quot;</Text>
        <View style={styles.chartFrame} testID="inline-easing-bars">
          <CartesianChart
            data={high ? HIGH : LOW}
            xKey="x"
            yKeys={["y"]}
            domain={{ y: [0, 10] }}
            domainPadding={{ left: 24, right: 24 }}
            padding={8}
            transformState={transform}
            transformConfig={{ geometry: "fixed" }}
          >
            {({ points, chartBounds }) => (
              <Bar
                points={points.y}
                chartBounds={chartBounds}
                color="#159ab0"
                roundedCorners={{ topLeft: 6, topRight: 6 }}
                animate={{
                  type: "timing",
                  duration: DURATION,
                  easing: Easing.inOut(Easing.cubic),
                }}
              />
            )}
          </CartesianChart>
        </View>

        <Text>Pie.Slice</Text>
        <View style={styles.pieFrame} testID="inline-easing-pie">
          <PolarChart
            data={high ? SLICES_B : SLICES_A}
            labelKey="label"
            valueKey="value"
            colorKey="color"
          >
            <Pie.Chart>
              {() => (
                <Pie.Slice
                  animate={{
                    type: "timing",
                    duration: DURATION,
                    easing: Easing.inOut(Easing.cubic),
                  }}
                />
              )}
            </Pie.Chart>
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
  controls: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chartFrame: {
    height: 200,
  },
  pieFrame: {
    height: 200,
  },
});
