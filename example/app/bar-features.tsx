import * as React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import {
  runOnJS,
  type SharedValue,
  useAnimatedReaction,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFont } from "react-native-skia";
import {
  Bar,
  BarGroup,
  binData,
  CartesianChart,
  HorizontalBar,
  HorizontalBarGroup,
  useChartPressState,
} from "victory-native";
import { Button } from "../components/Button";
import { InfoCard } from "../components/InfoCard";
import { TestMarker } from "../components/TestMarker";
import { Text } from "../components/Text";
import { appColors } from "../consts/colors";
import inter from "../assets/inter-medium.ttf";
import { findItem, itemAt } from "../utils/arrays";

// Fixed data for the bar features (#502, #587, #528, #529, #395,
// #320). Every option has a testID, and the range and histogram charts
// at the top have press readouts for the qa-bar-features flow.

const SCORES = [
  { team: "A", score: 62 },
  { team: "B", score: 48 },
  { team: "C", score: 50 },
  { team: "D", score: 71 },
  { team: "E", score: 39 },
  { team: "F", score: null },
];

const LOG_DATA = [
  { x: "a", y: 3 },
  { x: "b", y: 40 },
  { x: "c", y: 700 },
  { x: "d", y: 12 },
];

const TEMPERATURES = [
  { day: "Mon", low: 4, high: 12 },
  { day: "Tue", low: 7, high: 15 },
  { day: "Wed", low: -2, high: 6 },
  { day: "Thu", low: null, high: 9 },
  { day: "Fri", low: 3, high: 18 },
  { day: "Sat", low: 10, high: 21 },
];

const SALES = [
  { quarter: "Q1", north: 12, south: 9 },
  { quarter: "Q2", north: 15, south: 13 },
  { quarter: "Q3", north: 8, south: 16 },
  { quarter: "Q4", north: 18, south: 11 },
];

const SMALL_VALUES = [
  { x: "a", y: 0 },
  { x: "b", y: 0.2 },
  { x: "c", y: 5 },
  { x: "d", y: null },
  { x: "e", y: -0.1 },
  { x: "f", y: 40 },
  { x: "g", y: 0 },
];

/** 80 fixed values, roughly normal around 50 (a seeded LCG). */
const HISTOGRAM_VALUES = (() => {
  let seed = 7;
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from(
    { length: 80 },
    () => Math.round((next() + next() + next() + next()) * 25 * 10) / 10,
  );
})();
const HISTOGRAM_BINS = binData(HISTOGRAM_VALUES);

// Press markers for device flows: the middle of the Fri range bar and of
// the [40, 50) histogram bar.
const FRI_INDEX = TEMPERATURES.findIndex((datum) => datum.day === "Fri");
const FRI = itemAt(TEMPERATURES, FRI_INDEX);
const BIN_40 = findItem(HISTOGRAM_BINS, (bin) => bin.x0 === 40);

type Scales = { x: (value: number) => number; y: (value: number) => number };
const toScales = (
  xScale: (value: number) => number,
  yScale: (value: number) => number,
): Scales => ({ x: (value) => xScale(value), y: (value) => yScale(value) });

const BASELINES = ["0", "50", "bottom"] as const;
const MIN_LENGTHS = [0, 6] as const;

type BaselineOption = (typeof BASELINES)[number];
type PressSignals = {
  isActive: SharedValue<boolean>;
  matchedIndex: SharedValue<number>;
};

const CHART_PADDING = { left: 8, right: 12, top: 24, bottom: 8 };

export default function BarFeaturesScreen() {
  const font = useFont(inter, 12);
  const [baseline, setBaseline] = React.useState<BaselineOption>("50");
  const [minBarLength, setMinBarLength] =
    React.useState<(typeof MIN_LENGTHS)[number]>(6);
  const rangePress = useChartPressState({ x: "", y: { low: 0, high: 0 } });
  const histogramPress = useChartPressState({ x: 0, y: { count: 0 } });
  const [rangeScales, setRangeScales] = React.useState<Scales | null>(null);
  const [histogramScales, setHistogramScales] = React.useState<Scales | null>(
    null,
  );

  return (
    <SafeAreaView style={styles.safeView}>
      <ScrollView contentContainerStyle={styles.content}>
        <InfoCard>
          Bar baselines, range bars, label context and group labels, histograms
          with binData, and minBarLength.
        </InfoCard>

        <Text style={styles.heading}>Range Bars</Text>
        <View
          style={[styles.chartFrame, styles.pressChart]}
          testID="bar-features-range-chart"
        >
          <CartesianChart
            data={TEMPERATURES}
            xKey="day"
            yKeys={["low", "high"]}
            categoryLayout="band"
            padding={CHART_PADDING}
            domain={{ y: [-5, 25] }}
            chartPressState={rangePress.state}
            xAxis={{ font }}
            yAxis={[{ font, tickCount: 4 }]}
            onScaleChange={(xScale, yScale) =>
              setRangeScales(toScales(xScale, yScale))
            }
          >
            {({ points, chartBounds }) => (
              <Bar
                points={points.high}
                lowerPoints={points.low}
                chartBounds={chartBounds}
                color="#ea580c"
                roundedCorners={{ topLeft: 4, topRight: 4 }}
                labels={{
                  position: "top",
                  font,
                  color: "#7c2d12",
                  formatLabel: (value, { lowerValue }) =>
                    `${lowerValue}–${value}`,
                }}
              />
            )}
          </CartesianChart>
          {rangeScales && (
            <TestMarker
              id="bar-features-range-fri"
              x={rangeScales.x(FRI_INDEX)}
              y={rangeScales.y(((FRI.low ?? 0) + FRI.high) / 2)}
            />
          )}
        </View>
        <PressReadout
          testID="bar-features-range-press"
          state={rangePress.state}
          describe={(index) => {
            const datum = TEMPERATURES[index];
            return datum
              ? `${datum.day}: ${datum.low ?? "none"} to ${datum.high}`
              : "none";
          }}
        />
        <Text style={styles.heading}>
          {`Histogram: ${HISTOGRAM_VALUES.length} Values, ${HISTOGRAM_BINS.length} Bins`}
        </Text>
        <View
          style={[styles.chartFrame, styles.pressChart]}
          testID="bar-features-histogram-chart"
        >
          <CartesianChart
            data={HISTOGRAM_BINS}
            xKey="x"
            yKeys={["count"]}
            categoryLayout="band"
            padding={CHART_PADDING}
            chartPressState={histogramPress.state}
            xAxis={{
              font,
              formatXLabel: (x) => `${x}`,
            }}
            yAxis={[{ font, tickCount: 4 }]}
            onScaleChange={(xScale, yScale) =>
              setHistogramScales(toScales(xScale, yScale))
            }
          >
            {({ points, chartBounds }) => (
              <Bar
                points={points.count}
                chartBounds={chartBounds}
                color="#16a34a"
                innerPadding={0}
              />
            )}
          </CartesianChart>
          {histogramScales && (
            <TestMarker
              id="bar-features-histogram-40"
              x={histogramScales.x(BIN_40.x)}
              y={histogramScales.y(BIN_40.count / 2)}
            />
          )}
        </View>
        <PressReadout
          testID="bar-features-histogram-press"
          state={histogramPress.state}
          describe={(index) => {
            const bin = HISTOGRAM_BINS[index];
            if (!bin) return "none";
            const last = index === HISTOGRAM_BINS.length - 1;
            return `[${bin.x0}, ${bin.x1}${last ? "]" : ")"}: ${bin.count}`;
          }}
        />

        <Text style={styles.heading}>Horizontal Range Bars</Text>
        <View
          style={styles.chartFrame}
          testID="bar-features-range-horizontal-chart"
        >
          <CartesianChart
            data={TEMPERATURES}
            xKey="day"
            yKeys={["low", "high"]}
            orientation="horizontal"
            categoryLayout="band"
            padding={CHART_PADDING}
            domain={{ x: [-5, 25] }}
            xAxis={{ font, tickCount: 4 }}
            yAxis={[{ font }]}
          >
            {({ points, chartBounds }) => (
              <HorizontalBar
                points={points.high}
                lowerPoints={points.low}
                chartBounds={chartBounds}
                color="#ea580c"
                labels={{ position: "right", font, color: "#7c2d12" }}
              />
            )}
          </CartesianChart>
        </View>

        <Text style={styles.heading}>Baseline</Text>
        <View style={styles.controls}>
          {BASELINES.map((option) => (
            <Button
              key={option}
              testID={`bar-features-baseline-${option}`}
              title={option === "bottom" ? "Plot bottom" : option}
              onPress={() => setBaseline(option)}
              style={baseline === option ? styles.activeButton : undefined}
            />
          ))}
        </View>
        <Text testID="bar-features-baseline-state" style={styles.readout}>
          {`Baseline: ${baseline}, y domain 20 to 80`}
        </Text>
        <View style={styles.chartFrame} testID="bar-features-baseline-chart">
          <CartesianChart
            data={SCORES}
            xKey="team"
            yKeys={["score"]}
            categoryLayout="band"
            padding={CHART_PADDING}
            domain={{ y: [20, 80] }}
            xAxis={{ font }}
            yAxis={[{ font, tickCount: 4 }]}
          >
            {({ points, chartBounds, yScale }) => (
              <Bar
                points={points.score}
                chartBounds={chartBounds}
                color="#2563eb"
                roundedCorners={{ topLeft: 6, topRight: 6 }}
                labels={{ position: "top", font, color: "#1e3a8a" }}
                baseline={
                  baseline === "bottom"
                    ? yScale.invert(chartBounds.bottom)
                    : Number(baseline)
                }
              />
            )}
          </CartesianChart>
        </View>
        <View
          style={styles.chartFrame}
          testID="bar-features-baseline-horizontal-chart"
        >
          <CartesianChart
            data={SCORES}
            xKey="team"
            yKeys={["score"]}
            orientation="horizontal"
            categoryLayout="band"
            padding={CHART_PADDING}
            domain={{ x: [20, 80] }}
            xAxis={{ font, tickCount: 4 }}
            yAxis={[{ font }]}
          >
            {({ points, chartBounds, xScale }) => (
              <HorizontalBar
                points={points.score}
                chartBounds={chartBounds}
                color="#0891b2"
                labels={{ position: "right", font, color: "#164e63" }}
                baseline={
                  baseline === "bottom"
                    ? xScale.invert(chartBounds.left)
                    : Number(baseline)
                }
              />
            )}
          </CartesianChart>
        </View>

        <Text style={styles.heading}>Log Value Axis</Text>
        <Text style={styles.readout}>
          0 has no position on a log axis: the bars start at the plot bottom.
        </Text>
        <View style={styles.chartFrame} testID="bar-features-log-chart">
          <CartesianChart
            data={LOG_DATA}
            xKey="x"
            yKeys={["y"]}
            categoryLayout="band"
            padding={CHART_PADDING}
            // Headroom above 700, so its top label is not clipped.
            domain={{ y: [1, 5000] }}
            xAxis={{ font }}
            yAxis={[{ font, scale: "log" }]}
          >
            {({ points, chartBounds }) => (
              <Bar
                points={points.y}
                chartBounds={chartBounds}
                color="#7c3aed"
                labels={{ position: "top", font, color: "#4c1d95" }}
              />
            )}
          </CartesianChart>
        </View>

        <Text style={styles.heading}>Group Labels</Text>
        <Text style={styles.readout}>
          The formatter gets the series and datum: N and S per bar.
        </Text>
        <View style={styles.chartFrame} testID="bar-features-group-chart">
          <CartesianChart
            data={SALES}
            xKey="quarter"
            yKeys={["north", "south"]}
            categoryLayout="band"
            padding={CHART_PADDING}
            domain={{ y: [0, 22] }}
            xAxis={{ font }}
            yAxis={[{ font, tickCount: 3 }]}
          >
            {({ points, chartBounds }) => (
              <BarGroup chartBounds={chartBounds} betweenGroupPadding={0.3}>
                {[points.north, points.south].map((series, i) => (
                  <BarGroup.Bar
                    key={i}
                    points={series}
                    color={GROUP_COLORS[i]}
                    labels={{
                      position: "top",
                      font,
                      formatLabel: (value, { seriesIndex }) =>
                        `${seriesIndex === 0 ? "N" : "S"}${value}`,
                    }}
                  />
                ))}
              </BarGroup>
            )}
          </CartesianChart>
        </View>
        <View
          style={styles.chartFrame}
          testID="bar-features-group-horizontal-chart"
        >
          <CartesianChart
            data={SALES}
            xKey="quarter"
            yKeys={["north", "south"]}
            orientation="horizontal"
            categoryLayout="band"
            padding={CHART_PADDING}
            domain={{ x: [0, 22] }}
            xAxis={{ font, tickCount: 3 }}
            yAxis={[{ font }]}
          >
            {({ points, chartBounds }) => (
              <HorizontalBarGroup
                chartBounds={chartBounds}
                betweenGroupPadding={0.3}
              >
                {[points.north, points.south].map((series, i) => (
                  <HorizontalBarGroup.Bar
                    key={i}
                    points={series}
                    color={GROUP_COLORS[i]}
                    labels={{
                      position: "right",
                      font,
                      formatLabel: (value, { seriesIndex }) =>
                        `${seriesIndex === 0 ? "N" : "S"}${value}`,
                    }}
                  />
                ))}
              </HorizontalBarGroup>
            )}
          </CartesianChart>
        </View>

        <Text style={styles.heading}>Minimum Bar Length</Text>
        <View style={styles.controls}>
          {MIN_LENGTHS.map((option) => (
            <Button
              key={option}
              testID={`bar-features-min-length-${option}`}
              title={`${option} px`}
              onPress={() => setMinBarLength(option)}
              style={minBarLength === option ? styles.activeButton : undefined}
            />
          ))}
        </View>
        <Text testID="bar-features-min-length-state" style={styles.readout}>
          {`minBarLength: ${minBarLength}; values 0, 0.2, 5, null, -0.1, 40, 0`}
        </Text>
        <View style={styles.chartFrame} testID="bar-features-min-length-chart">
          <CartesianChart
            data={SMALL_VALUES}
            xKey="x"
            yKeys={["y"]}
            categoryLayout="band"
            padding={CHART_PADDING}
            domain={{ y: [-10, 45] }}
            xAxis={{ font }}
            yAxis={[{ font, tickCount: 4 }]}
          >
            {({ points, chartBounds }) => (
              <Bar
                points={points.y}
                chartBounds={chartBounds}
                color="#db2777"
                minBarLength={minBarLength}
                labels={{ position: "top", font, color: "#831843" }}
              />
            )}
          </CartesianChart>
        </View>
        <View
          style={styles.chartFrame}
          testID="bar-features-min-length-horizontal-chart"
        >
          <CartesianChart
            data={SMALL_VALUES}
            xKey="x"
            yKeys={["y"]}
            orientation="horizontal"
            categoryLayout="band"
            padding={CHART_PADDING}
            domain={{ x: [-10, 45] }}
            xAxis={{ font, tickCount: 4 }}
            yAxis={[{ font }]}
          >
            {({ points, chartBounds }) => (
              <HorizontalBar
                points={points.y}
                chartBounds={chartBounds}
                color="#db2777"
                minBarLength={minBarLength}
              />
            )}
          </CartesianChart>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const GROUP_COLORS = ["#2563eb", "#f97316"];

/** While a finger is down: the pressed datum; after: the last one. */
function PressReadout({
  testID,
  state,
  describe,
}: {
  testID: string;
  state: PressSignals;
  describe: (index: number) => string;
}) {
  const [active, setActive] = React.useState(-1);
  const [last, setLast] = React.useState(-1);

  useAnimatedReaction(
    () => (state.isActive.value ? state.matchedIndex.value : -1),
    (next, previous) => {
      if (next === previous) return;
      runOnJS(setActive)(next);
      if (next >= 0) runOnJS(setLast)(next);
    },
  );

  return (
    <>
      <Text testID={testID} style={styles.readout}>
        {active >= 0 ? `Pressed: ${describe(active)}` : "Pressed: none"}
      </Text>
      <Text testID={`${testID}-last`} style={styles.readout}>
        {last >= 0 ? `Last pressed: ${describe(last)}` : "Last pressed: none"}
      </Text>
    </>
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
    gap: 10,
  },
  activeButton: {
    borderColor: "#2563eb",
    borderWidth: 2,
  },
  heading: {
    fontSize: 22,
    fontWeight: "700",
  },
  readout: {
    fontSize: 15,
    fontVariant: ["tabular-nums"],
  },
  chartFrame: {
    height: 220,
    borderColor: "#a78bfa",
    borderWidth: StyleSheet.hairlineWidth,
  },
  // The two press charts sit at the top at a fixed height, so the
  // qa-bar-features flow presses them at fixed points.
  pressChart: {
    height: 180,
  },
});
