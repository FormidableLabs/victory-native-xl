import * as React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Circle, Matrix4 } from "react-native-skia";
import {
  runOnJS,
  useAnimatedReaction,
  useDerivedValue,
} from "react-native-reanimated";
import {
  Pie,
  PolarChart,
  type PolarPressState,
  useChartTransformState,
  usePolarPressState,
} from "victory-native";
import { Button } from "../components/Button";
import { InfoCard } from "../components/InfoCard";
import { Text } from "../components/Text";
import { appColors } from "../consts/colors";
import { firstItem } from "../utils/arrays";

type Datum = { label: string; value: number; color: string };

// Slices over [0, 36), [36, 36) (zero), [36, 108), [108, 216), [216, 360).
const PIE_DATA: Datum[] = [
  { label: "A", value: 10, color: "#2563eb" },
  { label: "Zero", value: 0, color: "#000000" },
  { label: "B", value: 20, color: "#f97316" },
  { label: "C", value: 30, color: "#16a34a" },
  { label: "D", value: 40, color: "#a855f7" },
];
// Reordered with new values: four quarters, zero slice moved.
const PIE_DATA_TOGGLED: Datum[] = [
  { label: "D", value: 25, color: "#a855f7" },
  { label: "C", value: 25, color: "#16a34a" },
  { label: "Zero", value: 0, color: "#000000" },
  { label: "B", value: 25, color: "#f97316" },
  { label: "A", value: 25, color: "#2563eb" },
];
const RING_DATA: Datum[] = [
  { label: "A", value: 1, color: "#2563eb" },
  { label: "B", value: 1, color: "#f97316" },
  { label: "C", value: 2, color: "#16a34a" },
];

const CHART_HEIGHT = 220;
const TARGET_SIZE = 12;

/** Mid-angle (degrees) of each slice with a positive value, by data index. */
const midAngles = (data: Datum[], startAngle = 0, sweep = 360) => {
  const total = data.reduce((sum, datum) => sum + datum.value, 0);
  let start = startAngle;
  const result: { index: number; angle: number }[] = [];
  data.forEach((datum, index) => {
    const width = total > 0 ? (datum.value / total) * sweep : 0;
    if (width > 0) result.push({ index, angle: start + width / 2 });
    start += width;
  });
  return result;
};

type Target = { id: string; angle: number; r: number };

/**
 * Tap targets over a chart: `r` is a fraction of the pie radius. They mark
 * the untransformed chart, so they are only right without a pan or zoom.
 */
function Targets({
  size,
  targets,
}: {
  size: { width: number; height: number };
  targets: Target[];
}) {
  const radius = Math.min(size.width, size.height) / 2;
  return targets.map((target) => {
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
              target.r * radius * Math.cos(rad) -
              TARGET_SIZE / 2,
            top:
              size.height / 2 +
              target.r * radius * Math.sin(rad) -
              TARGET_SIZE / 2,
          },
        ]}
      />
    );
  });
}

function useFrameSize() {
  const [size, setSize] = React.useState({ width: 0, height: 0 });
  return {
    size,
    onLayout: ({
      nativeEvent: { layout },
    }: {
      nativeEvent: { layout: { width: number; height: number } };
    }) => setSize({ width: layout.width, height: layout.height }),
  };
}

/** The press state's outputs, mirrored to React for the readout. */
function useReadout(state: PolarPressState) {
  const [readout, setReadout] = React.useState({
    active: false,
    matchedIndex: -1,
    value: 0,
    angle: 0,
    radius: 0,
    cx: 0,
    cy: 0,
  });
  useAnimatedReaction(
    () => ({
      active: state.isActive.value,
      matchedIndex: state.matchedIndex.value,
      value: state.value.value,
      angle: state.angle.value,
      radius: state.radius.value,
      cx: state.centroid.x.value,
      cy: state.centroid.y.value,
    }),
    (current) => {
      runOnJS(setReadout)(current);
    },
  );
  return readout;
}

function Readout({
  id,
  readout,
}: {
  id: string;
  readout: ReturnType<typeof useReadout>;
}) {
  return (
    <Text testID={`${id}-readout`} style={styles.readout}>
      {`active ${readout.active} · index ${readout.matchedIndex} · value ${readout.value} · angle ${readout.angle.toFixed(1)} · radius ${readout.radius.toFixed(1)} · centroid ${readout.cx.toFixed(1)}, ${readout.cy.toFixed(1)}`}
    </Text>
  );
}

/** A dot at the matched slice's centroid while pressed. */
function CentroidDot({ state }: { state: PolarPressState }) {
  const opacity = useDerivedValue(() => (state.isActive.value ? 1 : 0));
  return (
    <Circle
      cx={state.centroid.x}
      cy={state.centroid.y}
      r={6}
      color="#111827"
      opacity={opacity}
    />
  );
}

export default function PolarPressDebugScreen() {
  // The data toggle must reach the chart as a new array, as it does in apps
  // without React Compiler.
  "use no memo";
  const pie = usePolarPressState();
  const donut = usePolarPressState();
  const gauge = usePolarPressState();
  const ringFirst = usePolarPressState();
  const ringSecond = usePolarPressState();
  const transform = useChartTransformState();
  const [toggled, setToggled] = React.useState(false);
  const [transformOn, setTransformOn] = React.useState(false);
  const [glideOn, setGlideOn] = React.useState(false);
  const pieFrame = useFrameSize();
  const donutFrame = useFrameSize();
  const gaugeFrame = useFrameSize();
  const ringFrame = useFrameSize();

  const pieData = (toggled ? PIE_DATA_TOGGLED : PIE_DATA).map((datum) => ({
    ...datum,
  }));
  const pieReadout = useReadout(pie.state);
  const donutReadout = useReadout(donut.state);
  const gaugeReadout = useReadout(gauge.state);
  const ringReadouts = [
    useReadout(ringFirst.state),
    useReadout(ringSecond.state),
  ] as const;
  const highlighted =
    pieReadout.matchedIndex >= 0
      ? pieData[pieReadout.matchedIndex]?.label
      : undefined;

  return (
    <SafeAreaView style={styles.safeView}>
      <ScrollView contentContainerStyle={styles.content}>
        <InfoCard>
          Debug fixture for polar press. Long-press a chart and drag: the slice
          is chosen by the finger&apos;s angle from the centre, in the hole and
          past the edge too. The gauge clamps to its nearer end, the zero slice
          is never matched, and the rings choose by radius.
        </InfoCard>

        <View style={styles.controls}>
          <Button
            testID="polar-debug-toggle-data"
            title={toggled ? "Original data" : "Reorder data"}
            onPress={() => setToggled((value) => !value)}
          />
          <Button
            testID="polar-debug-toggle-transform"
            title={transformOn ? "Transform off" : "Transform on"}
            onPress={() => {
              transform.state.matrix.value = Matrix4();
              setTransformOn((value) => !value);
            }}
          />
          <Button
            testID="polar-debug-toggle-glide"
            title={glideOn ? "Clamp" : "Glide"}
            onPress={() => setGlideOn((value) => !value)}
          />
        </View>
        <Text testID="polar-debug-status">
          {`Data: ${toggled ? "reordered" : "original"} · transform ${transformOn ? "on (canvas bounds, zoom 1-3x)" : "off"}${glideOn ? " · momentum, rubber band" : ""}`}
        </Text>

        <Text style={styles.heading}>Pie with a zero slice</Text>
        <View
          testID="polar-pie-chart"
          style={styles.chartFrame}
          onLayout={pieFrame.onLayout}
        >
          <PolarChart
            data={pieData}
            labelKey="label"
            valueKey="value"
            colorKey="color"
            chartPressState={pie.state}
            transformState={transformOn ? transform.state : undefined}
            transformConfig={{
              panBounds: "canvas",
              zoomLimits: { x: { min: 1, max: 3 }, y: { min: 1, max: 3 } },
              momentum: glideOn,
              overscroll: glideOn ? "rubberBand" : "clamp",
            }}
          >
            <Pie.Chart>
              {({ slice }) => (
                <Pie.Slice
                  opacity={
                    pieReadout.matchedIndex < 0 ||
                    slice.index === pieReadout.matchedIndex
                      ? 1
                      : 0.35
                  }
                />
              )}
            </Pie.Chart>
            <CentroidDot state={pie.state} />
          </PolarChart>
          <Targets
            size={pieFrame.size}
            targets={[
              ...midAngles(pieData).map(({ index, angle }) => ({
                id: `polar-pie-target-${index}`,
                angle,
                r: 0.6,
              })),
              // Past the edge on slice 0's angle.
              {
                id: "polar-pie-target-outside",
                angle: firstItem(midAngles(pieData)).angle,
                r: 1.25,
              },
            ]}
          />
        </View>
        <Text testID="polar-pie-highlight">{`Highlighted: ${highlighted ?? "none"}`}</Text>
        <Readout id="polar-pie" readout={pieReadout} />

        <Text style={styles.heading}>Donut</Text>
        <View
          testID="polar-donut-chart"
          style={styles.chartFrame}
          onLayout={donutFrame.onLayout}
        >
          <PolarChart
            data={RING_DATA}
            labelKey="label"
            valueKey="value"
            colorKey="color"
            chartPressState={donut.state}
          >
            <Pie.Chart innerRadius="50%" />
            <CentroidDot state={donut.state} />
          </PolarChart>
          <Targets
            size={donutFrame.size}
            targets={midAngles(RING_DATA).flatMap(({ index, angle }) => [
              { id: `polar-donut-target-${index}`, angle, r: 0.75 },
              { id: `polar-donut-hole-${index}`, angle, r: 0.2 },
            ])}
          />
        </View>
        <Readout id="polar-donut" readout={donutReadout} />

        <Text style={styles.heading}>Gauge (180° from 9 o&apos;clock)</Text>
        <View
          testID="polar-gauge-chart"
          style={styles.chartFrame}
          onLayout={gaugeFrame.onLayout}
        >
          <PolarChart
            data={RING_DATA}
            labelKey="label"
            valueKey="value"
            colorKey="color"
            chartPressState={gauge.state}
          >
            <Pie.Chart
              innerRadius="60%"
              startAngle={180}
              circleSweepDegrees={180}
            />
            <CentroidDot state={gauge.state} />
          </PolarChart>
          <Targets
            size={gaugeFrame.size}
            targets={[
              ...midAngles(RING_DATA, 180, 180).map(({ index, angle }) => ({
                id: `polar-gauge-target-${index}`,
                angle,
                r: 0.8,
              })),
              // Below the sweep: left of straight down clamps to the start
              // (slice 0), right of it to the end (slice 2).
              { id: "polar-gauge-below-left", angle: 100, r: 0.8 },
              { id: "polar-gauge-below-right", angle: 80, r: 0.8 },
            ]}
          />
        </View>
        <Readout id="polar-gauge" readout={gaugeReadout} />

        <Text style={styles.heading}>Two rings, two press states</Text>
        <View
          testID="polar-rings-chart"
          style={styles.chartFrame}
          onLayout={ringFrame.onLayout}
        >
          <PolarChart
            data={RING_DATA}
            labelKey="label"
            valueKey="value"
            colorKey="color"
            chartPressState={[ringFirst.state, ringSecond.state]}
          >
            <Pie.Chart innerRadius="75%" />
            <Pie.Chart size={CHART_HEIGHT * 0.6} innerRadius="40%" />
            <CentroidDot state={ringFirst.state} />
            <CentroidDot state={ringSecond.state} />
          </PolarChart>
          <Targets
            size={ringFrame.size}
            targets={midAngles(RING_DATA).flatMap(({ index, angle }) => [
              { id: `polar-rings-outer-${index}`, angle, r: 0.88 },
              { id: `polar-rings-inner-${index}`, angle, r: 0.42 },
            ])}
          />
        </View>
        <Readout id="polar-rings-0" readout={ringReadouts[0]} />
        <Readout id="polar-rings-1" readout={ringReadouts[1]} />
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
    gap: 10,
  },
  controls: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  heading: {
    fontSize: 18,
    fontWeight: "700",
  },
  chartFrame: {
    height: CHART_HEIGHT,
  },
  target: {
    position: "absolute",
    width: TARGET_SIZE,
    height: TARGET_SIZE,
    borderRadius: TARGET_SIZE / 2,
    borderWidth: 2,
    borderColor: "#111827",
  },
  readout: {
    fontSize: 12,
  },
});
