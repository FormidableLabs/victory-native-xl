import * as React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFont } from "react-native-skia";
import { runOnJS, useAnimatedReaction } from "react-native-reanimated";
import {
  CartesianChart,
  type ChartPressState,
  StackedBar,
  useChartPressState,
} from "victory-native";
import { Button } from "../components/Button";
import { InfoCard } from "../components/InfoCard";
import { Text } from "../components/Text";
import { appColors } from "../consts/colors";
import inter from "../assets/inter-medium.ttf";

type Datum = { x: number; low: number; mid: number; high: number };
type PressInit = { x: number; y: { low: number; mid: number; high: number } };

// Every bar stacks low 0..60, mid 60..70, high 70..90 (bar 3 is taller).
// The y domain starts at 50 and the plot has top padding, which is what the
// old vertical yIndex math got wrong (#573).
const FULL_DATA: Datum[] = [
  { x: 1, low: 60, mid: 10, high: 20 },
  { x: 2, low: 60, mid: 10, high: 20 },
  { x: 3, low: 60, mid: 10, high: 25 },
  { x: 4, low: 60, mid: 10, high: 20 },
];
const Y_DOMAIN: [number, number] = [50, 110];
const PADDING = { left: 16, right: 16, top: 40, bottom: 16 };
const INIT: PressInit = { x: 0, y: { low: 0, mid: 0, high: 0 } };

// Points to long-press on bar 2 (x = 2), and the yIndex each should report.
const TARGETS = [
  { id: "press-target-low", value: 55, yIndex: 0 },
  { id: "press-target-mid", value: 65, yIndex: 1 },
  { id: "press-target-high", value: 80, yIndex: 2 },
  { id: "press-target-above", value: 100, yIndex: -1 },
] as const;
const TARGET_X = 2;
const SECOND_TARGET_X = 4;
const TARGET_SIZE = 12;

const copyData = (data: Datum[]) => data.map((datum) => ({ ...datum }));

export default function PressLifecycleDebugScreen() {
  // Rebuilt data and an inline press-state array must reach the chart with a
  // new identity, as they do in apps that do not run React Compiler.
  "use no memo";
  const font = useFont(inter, 12);
  const first = useChartPressState(INIT);
  const second = useChartPressState(INIT);
  const [data, setData] = React.useState(FULL_DATA);
  const [chartKey, setChartKey] = React.useState(0);
  const [streaming, setStreaming] = React.useState(false);
  const [rebuildsWhilePressed, setRebuildsWhilePressed] = React.useState(0);
  const [scales, setScales] = React.useState<{
    x: (value: number) => number;
    y: (value: number) => number;
  } | null>(null);

  // While the first press is active, rebuild the data with the same content
  // every 150 ms, like a parent that recreates `data` on every render.
  React.useEffect(() => {
    if (!streaming || !first.isActive) return;
    const timer = setInterval(() => {
      setData((current) => copyData(current));
      setRebuildsWhilePressed((count) => count + 1);
    }, 150);
    return () => clearInterval(timer);
  }, [streaming, first.isActive]);

  return (
    <SafeAreaView style={styles.safeView}>
      <ScrollView contentContainerStyle={styles.content}>
        <InfoCard testID="press-debug-info">
          Debug fixture for the press lifecycle: a stacked bar chart with top
          padding and a y domain starting at 50, driven by two press states.
          Long-press the markers on bar 2 to read each segment&apos;s yIndex.
        </InfoCard>

        <View style={styles.controls}>
          <Button
            testID="press-debug-rebuild"
            title="Rebuild data"
            onPress={() => setData((current) => copyData(current))}
          />
          <Button
            testID="press-debug-shrink"
            title="Shrink data"
            onPress={() => setData(copyData(FULL_DATA.slice(0, 2)))}
          />
          <Button
            testID="press-debug-empty"
            title="Empty data"
            onPress={() => setData([])}
          />
          <Button
            testID="press-debug-full"
            title="Full data"
            onPress={() => setData(copyData(FULL_DATA))}
          />
          <Button
            testID="press-debug-remount"
            title="Remount chart"
            onPress={() => setChartKey((key) => key + 1)}
          />
          <Button
            testID="press-debug-stream"
            title="Rebuild while pressed"
            onPress={() => {
              setStreaming((value) => !value);
              setRebuildsWhilePressed(0);
            }}
          />
        </View>

        <Text testID="press-debug-data">{`Data: ${data.length} bars`}</Text>
        <Text testID="press-debug-rebuilds">
          {`Rebuild while pressed: ${streaming ? "on" : "off"}, ${rebuildsWhilePressed} rebuilds`}
        </Text>

        <View style={styles.chartFrame} testID="press-debug-chart">
          <CartesianChart
            key={chartKey}
            data={data}
            xKey="x"
            yKeys={["low", "mid", "high"]}
            padding={PADDING}
            domain={{ y: Y_DOMAIN }}
            domainPadding={{ left: 40, right: 40 }}
            chartPressState={[first.state, second.state]}
            axisOptions={{ font, tickCount: { x: 4, y: 7 } }}
            onScaleChange={(xScale, yScale) =>
              setScales({
                x: (value) => xScale(value),
                y: (value) => yScale(value),
              })
            }
          >
            {({ points, chartBounds }) => (
              <StackedBar
                points={[points.low, points.mid, points.high]}
                chartBounds={chartBounds}
                colors={["#93c5fd", "#3b82f6", "#1e3a8a"]}
              />
            )}
          </CartesianChart>
          {scales &&
            data.length >= SECOND_TARGET_X &&
            [
              ...TARGETS.map((target) => ({
                id: target.id,
                x: scales.x(TARGET_X),
                y: scales.y(target.value),
              })),
              {
                id: "press-target-second",
                x: scales.x(SECOND_TARGET_X),
                y: scales.y(65),
              },
            ].map((marker) => (
              <View
                key={marker.id}
                testID={marker.id}
                accessible
                accessibilityLabel={marker.id}
                pointerEvents="none"
                style={[
                  styles.target,
                  {
                    left: marker.x - TARGET_SIZE / 2,
                    top: marker.y - TARGET_SIZE / 2,
                  },
                ]}
              />
            ))}
        </View>

        <Text style={styles.legend}>
          {`Expected yIndex on bar ${TARGET_X}: ${TARGETS.map((target) => `${target.id.replace("press-target-", "")} ${target.yIndex}`).join(", ")}`}
        </Text>
        <MatchedPair first={first.state} second={second.state} />
        <PressReadout index={0} state={first.state} />
        <PressReadout index={1} state={second.state} />
      </ScrollView>
    </SafeAreaView>
  );
}

// Both press states' matches in ascending order: two fingers that land in
// the same event have no defined slot order, but the pair they match does.
function MatchedPair({
  first,
  second,
}: {
  first: ChartPressState<PressInit>;
  second: ChartPressState<PressInit>;
}) {
  const [pair, setPair] = React.useState("-1, -1");

  useAnimatedReaction(
    () => [first.matchedIndex.value, second.matchedIndex.value] as const,
    ([a, b]) => {
      runOnJS(setPair)(`${Math.min(a, b)}, ${Math.max(a, b)}`);
    },
  );

  return <Text testID="press-debug-pair">{`Matched (sorted): ${pair}`}</Text>;
}

function PressReadout({
  index,
  state,
}: {
  index: number;
  state: ChartPressState<PressInit>;
}) {
  const [readout, setReadout] = React.useState({
    active: false,
    matchedIndex: -1,
    yIndex: -1,
    x: 0,
  });
  const [activations, setActivations] = React.useState(0);

  useAnimatedReaction(
    () => ({
      active: state.isActive.value,
      matchedIndex: state.matchedIndex.value,
      yIndex: state.yIndex.value,
      x: state.x.value.value,
    }),
    (current, previous) => {
      runOnJS(setReadout)(current);
      if (current.active && previous && !previous.active) {
        runOnJS(setActivations)((count: number) => count + 1);
      }
    },
  );

  return (
    <View style={styles.readout}>
      <Text style={styles.readoutTitle}>{`Press state ${index}`}</Text>
      <View style={styles.readoutRow}>
        <Text>isActive</Text>
        <Text testID={`press-${index}-active`}>{String(readout.active)}</Text>
      </View>
      <View style={styles.readoutRow}>
        <Text>matchedIndex</Text>
        <Text testID={`press-${index}-index`}>
          {String(readout.matchedIndex)}
        </Text>
      </View>
      <View style={styles.readoutRow}>
        <Text>yIndex</Text>
        <Text testID={`press-${index}-yindex`}>{String(readout.yIndex)}</Text>
      </View>
      <View style={styles.readoutRow}>
        <Text>x.value</Text>
        <Text testID={`press-${index}-x`}>{String(readout.x)}</Text>
      </View>
      <View style={styles.readoutRow}>
        <Text>activations</Text>
        <Text testID={`press-${index}-activations`}>{String(activations)}</Text>
      </View>
    </View>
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
    gap: 12,
    padding: 16,
  },
  controls: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chartFrame: {
    height: 320,
  },
  target: {
    position: "absolute",
    width: TARGET_SIZE,
    height: TARGET_SIZE,
    borderRadius: TARGET_SIZE / 2,
    borderWidth: 2,
    borderColor: "#f97316",
  },
  legend: {
    fontSize: 12,
  },
  readout: {
    gap: 2,
  },
  readoutTitle: {
    fontWeight: "600",
  },
  readoutRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
});
