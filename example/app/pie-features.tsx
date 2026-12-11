import * as React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { runOnJS, useAnimatedReaction } from "react-native-reanimated";
import { Pie, PolarChart, usePolarPressState } from "victory-native";
import { Button } from "../components/Button";
import { InfoCard } from "../components/InfoCard";
import { Text } from "../components/Text";
import { appColors } from "../consts/colors";
import { itemAt } from "../utils/arrays";

// Fixed data for the pie features (#537, #632): padAngle, cornerRadius
// and the slice geometry tween. Every chart has a testID; the animated
// chart has a data toggle and a mid-animation retarget.

const COLORS = ["#2563eb", "#f97316", "#16a34a", "#a855f7", "#dc2626"];

const toData = (values: number[]) =>
  values.map((value, index) => ({
    label: String.fromCharCode(65 + index),
    value,
    color: itemAt(COLORS, index % COLORS.length),
  }));

const PIE_DATA = toData([30, 20, 25, 15, 10]);
const GAUGE_DATA = toData([45, 30, 25]);
const NARROW_DATA = toData([96, 1, 3]);

// Values change, then a slice is added, then two are removed.
const ANIMATED_STEPS = [
  { name: "four slices", values: [40, 25, 20, 15] },
  { name: "values changed", values: [10, 35, 15, 40] },
  { name: "slice added", values: [10, 35, 15, 40, 25] },
  { name: "slices removed", values: [30, 50, 20] },
];
const ANIMATION = { type: "timing", duration: 1200 } as const;
const RETARGET_AFTER_MS = 400;

// PIE_DATA with a 12° pad: k = (360 - 5 × 12) / 100 = 3, so slot 0 is
// [0, 102) and slot 1 starts at 102. The drawn gap between them is
// [96, 108]; a press at 99° or 105° is in the gap, on either slot.
const GAP_PAD = 12;
const GAP_TARGETS = [
  { id: "pie-features-gap-target-0", angle: 99 },
  { id: "pie-features-gap-target-1", angle: 105 },
];
const GAP_TARGET_RADIUS = 0.7;
const TARGET_SIZE = 12;

type ChartProps = {
  testID: string;
  title: string;
  data: ReturnType<typeof toData>;
  children: React.ReactNode;
};

const Chart = ({ testID, title, data, children }: ChartProps) => (
  <View style={styles.cell}>
    <Text style={styles.caption}>{title}</Text>
    <View testID={testID} style={styles.chartFrame}>
      <PolarChart
        data={data}
        labelKey="label"
        valueKey="value"
        colorKey="color"
      >
        {children}
      </PolarChart>
    </View>
  </View>
);

/** A padded pie with press state; the targets sit in the gap. */
function GapPress() {
  const press = usePolarPressState();
  const [size, setSize] = React.useState({ width: 0, height: 0 });
  const [readout, setReadout] = React.useState({
    active: false,
    matchedIndex: -1,
    angle: 0,
  });
  useAnimatedReaction(
    () => ({
      active: press.state.isActive.value,
      matchedIndex: press.state.matchedIndex.value,
      angle: press.state.angle.value,
    }),
    (current) => {
      runOnJS(setReadout)(current);
    },
  );
  const radius = Math.min(size.width, size.height) / 2;

  return (
    <>
      <View
        testID="pie-features-gap-pie"
        style={styles.largeFrame}
        onLayout={({ nativeEvent: { layout } }) =>
          setSize({ width: layout.width, height: layout.height })
        }
      >
        <PolarChart
          data={PIE_DATA}
          labelKey="label"
          valueKey="value"
          colorKey="color"
          chartPressState={press.state}
        >
          <Pie.Chart padAngle={GAP_PAD} />
        </PolarChart>
        {GAP_TARGETS.map((target) => {
          const rad = (target.angle * Math.PI) / 180;
          return (
            <View
              key={target.id}
              testID={target.id}
              accessible
              accessibilityLabel={target.id}
              pointerEvents="none"
              style={[
                styles.target,
                {
                  left:
                    size.width / 2 +
                    GAP_TARGET_RADIUS * radius * Math.cos(rad) -
                    TARGET_SIZE / 2,
                  top:
                    size.height / 2 +
                    GAP_TARGET_RADIUS * radius * Math.sin(rad) -
                    TARGET_SIZE / 2,
                },
              ]}
            />
          );
        })}
      </View>
      <Text testID="pie-features-gap-readout" style={styles.caption}>
        {`active ${readout.active} · index ${readout.matchedIndex} · angle ${readout.angle.toFixed(1)}`}
      </Text>
    </>
  );
}

export default function PieFeaturesScreen() {
  const [step, setStep] = React.useState(0);
  const animated = itemAt(ANIMATED_STEPS, step % ANIMATED_STEPS.length);

  const nextStep = () => setStep((current) => current + 1);
  const retarget = () => {
    // Start the next tween, then change the target while it runs: the
    // slices turn from where they are, without a jump.
    setStep((current) => current + 1);
    setTimeout(() => setStep((current) => current + 1), RETARGET_AFTER_MS);
  };

  return (
    <SafeAreaView style={styles.safeView}>
      <ScrollView contentContainerStyle={styles.content}>
        <InfoCard>
          padAngle leaves equal radial gaps between slices (degrees, taken from
          each slice, so drawn angles stay proportional). cornerRadius rounds
          every corner in pixels, clamped on narrow slices. The animated chart
          tweens slice angles: new slices grow in, removed ones vanish, and
          Retarget changes data mid-animation.
        </InfoCard>

        <Text style={styles.heading}>padAngle</Text>
        <View style={styles.row}>
          <Chart testID="pie-features-pad-pie" title="pie, 4°" data={PIE_DATA}>
            <Pie.Chart padAngle={4} />
          </Chart>
          <Chart
            testID="pie-features-pad-donut"
            title="donut, 6°"
            data={PIE_DATA}
          >
            <Pie.Chart innerRadius="55%" padAngle={6} />
          </Chart>
          <Chart
            testID="pie-features-pad-gauge"
            title="gauge 180°, 4°"
            data={GAUGE_DATA}
          >
            <Pie.Chart
              innerRadius="60%"
              startAngle={180}
              circleSweepDegrees={180}
              padAngle={4}
            />
          </Chart>
        </View>

        <Text style={styles.heading}>cornerRadius</Text>
        <View style={styles.row}>
          <Chart
            testID="pie-features-corner-donut"
            title="donut, 8px"
            data={PIE_DATA}
          >
            <Pie.Chart innerRadius="55%" cornerRadius={8} />
          </Chart>
          <Chart
            testID="pie-features-corner-pad"
            title="8px + 4°"
            data={PIE_DATA}
          >
            <Pie.Chart innerRadius="55%" cornerRadius={8} padAngle={4} />
          </Chart>
          <Chart
            testID="pie-features-corner-pie"
            title="pie, 12px + 3°"
            data={PIE_DATA}
          >
            <Pie.Chart cornerRadius={12} padAngle={3} />
          </Chart>
        </View>

        <Text style={styles.heading}>Narrow slice</Text>
        <View style={styles.row}>
          <Chart
            testID="pie-features-narrow"
            title="1% slice, 16px + 2°"
            data={NARROW_DATA}
          >
            <Pie.Chart innerRadius="40%" cornerRadius={16} padAngle={2} />
          </Chart>
        </View>

        <Text style={styles.heading}>Press in a gap (12°)</Text>
        <Text style={styles.caption}>
          Long-press a marker: a press in a gap selects the slice whose slot
          holds that angle.
        </Text>
        <GapPress />

        <Text style={styles.heading}>Animated slices</Text>
        <Text testID="pie-features-anim-state" style={styles.caption}>
          {`step ${step}: ${animated.name}`}
        </Text>
        <View style={styles.buttons}>
          <Button
            testID="pie-features-next"
            title="Next data"
            onPress={nextStep}
          />
          <Button
            testID="pie-features-retarget"
            title="Retarget"
            onPress={retarget}
          />
        </View>
        <View testID="pie-features-animated" style={styles.largeFrame}>
          <PolarChart
            data={toData(animated.values)}
            labelKey="label"
            valueKey="value"
            colorKey="color"
          >
            <Pie.Chart innerRadius="45%" padAngle={3} cornerRadius={6}>
              {() => <Pie.Slice animate={ANIMATION} />}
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
    gap: 12,
  },
  heading: {
    fontSize: 18,
    fontWeight: "700",
  },
  caption: {
    fontSize: 13,
  },
  row: {
    flexDirection: "row",
    gap: 8,
  },
  cell: {
    flex: 1,
    gap: 4,
  },
  chartFrame: {
    height: 110,
  },
  buttons: {
    flexDirection: "row",
    gap: 8,
  },
  largeFrame: {
    height: 240,
  },
  target: {
    position: "absolute",
    width: TARGET_SIZE,
    height: TARGET_SIZE,
    borderRadius: TARGET_SIZE / 2,
    borderWidth: 2,
    borderColor: "#111827",
  },
});
