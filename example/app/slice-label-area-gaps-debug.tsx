import * as React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFont } from "react-native-skia";
import { runOnJS, useAnimatedReaction } from "react-native-reanimated";
import {
  Bar,
  BarGroup,
  CartesianChart,
  type ChartBounds,
  Line,
  Pie,
  PolarChart,
  StackedArea,
  StackedBar,
  useChartPressState,
} from "victory-native";
import { Button } from "../components/Button";
import { InfoCard } from "../components/InfoCard";
import { Text } from "../components/Text";
import { appColors } from "../consts/colors";
import inter from "../assets/inter-medium.ttf";

const PIE_DATA = [
  { label: "A", value: 40, color: "#2563eb" },
  { label: "B", value: 30, color: "#f97316" },
  { label: "C", value: 20, color: "#16a34a" },
  { label: "D", value: 10, color: "#a855f7" },
];

// Bottom layer missing at x = 3 and 4, top layer missing at x = 6.
const AREA_DATA = [
  { x: 0, low: 20, high: 10 },
  { x: 1, low: 25, high: 10 },
  { x: 2, low: 30, high: 10 },
  { x: 3, low: null, high: 10 },
  { x: 4, low: null, high: 10 },
  { x: 5, low: 30, high: 10 },
  { x: 6, low: 25, high: null },
  { x: 7, low: 20, high: 10 },
  { x: 8, low: 25, high: 10 },
];

const AREA_COLORS = ["#f97316", "#2563eb"];

// The left axis puts 0° above the plot bottom; the right axis puts 0 % at it.
const DUAL_AXIS_DATA = [
  { month: 1, temperature: -8, humidity: 84 },
  { month: 2, temperature: -4, humidity: 80 },
  { month: 3, temperature: 3, humidity: 74 },
  { month: 4, temperature: 9, humidity: 68 },
  { month: 5, temperature: 15, humidity: 60 },
  { month: 6, temperature: 20, humidity: 55 },
  { month: 7, temperature: 23, humidity: 50 },
  { month: 8, temperature: 18, humidity: 58 },
];

function SecondAxisBars() {
  const font = useFont(inter, 12);
  return (
    <View style={styles.cell}>
      <Text style={styles.caption}>
        Bars on the right axis (0–100 %) start at the plot bottom, not at 0°
      </Text>
      <View testID="second-axis-bars" style={styles.areaFrame}>
        <CartesianChart
          data={DUAL_AXIS_DATA}
          xKey="month"
          yKeys={["temperature", "humidity"]}
          domainPadding={{ left: 20, right: 20 }}
          padding={{ left: 8, right: 8, top: 12, bottom: 12 }}
          xAxis={{ font, tickCount: 8 }}
          yAxis={[
            {
              yKeys: ["temperature"],
              font,
              domain: [-10, 25],
              tickValues: [-10, 0, 10, 20],
              formatYLabel: (value) => `${value}°`,
            },
            {
              yKeys: ["humidity"],
              font,
              domain: [0, 100],
              axisSide: "right",
              formatYLabel: (value) => `${Math.round(value)}%`,
            },
          ]}
        >
          {({ points, chartBounds }) => (
            <>
              <Bar
                points={points.humidity}
                chartBounds={chartBounds}
                color="#60a5fa"
              />
              <Line
                points={points.temperature}
                color="#d97706"
                strokeWidth={3}
              />
            </>
          )}
        </CartesianChart>
      </View>
    </View>
  );
}

// The stack's keys come first in yKeys and sit on the right axis
// (0–100 %); the line on the left axis is in other units.
const STACK_AXIS_KEYS = ["s1", "s2", "s3", "rate"] as const;
const STACK_AXIS_DATA = [
  { quarter: 1, s1: 20, s2: 30, s3: 40, rate: 2 },
  { quarter: 2, s1: 25, s2: 25, s3: 30, rate: 6 },
  { quarter: 3, s1: 15, s2: 35, s3: 35, rate: 4 },
  { quarter: 4, s1: 30, s2: 20, s3: 25, rate: 8 },
];
const STACK_AXIS_COLORS = ["#2563eb", "#f59e0b", "#10b981"];
// The middle of each quarter-1 segment on the right axis.
const Q1_SEGMENT_MIDDLES = [10, 35, 70];
const TARGET_SIZE = 8;

function SecondAxisStackPress() {
  const font = useFont(inter, 12);
  const press = useChartPressState({
    x: 0,
    y: { s1: 0, s2: 0, s3: 0, rate: 0 },
  });
  const [yIndex, setYIndex] = React.useState<number | null>(null);
  const [quarter1X, setQuarter1X] = React.useState<number>();
  const [bounds, setBounds] = React.useState<ChartBounds>();
  useAnimatedReaction(
    () => (press.state.isActive.value ? press.state.yIndex.value : null),
    (next) => {
      if (next !== null) runOnJS(setYIndex)(next);
    },
  );
  return (
    <View style={styles.cell}>
      <Text style={styles.caption}>
        StackedBar on the right axis (0–100 %): a press names the segment under
        the finger
      </Text>
      <Text testID="second-axis-stack-yindex" style={styles.caption}>
        {yIndex === null
          ? "Last press: none"
          : `Last press: yIndex ${yIndex} (${STACK_AXIS_KEYS[yIndex]})`}
      </Text>
      <View testID="second-axis-stack" style={styles.areaFrame}>
        <CartesianChart
          data={STACK_AXIS_DATA}
          xKey="quarter"
          yKeys={[...STACK_AXIS_KEYS]}
          domainPadding={{ left: 40, right: 40 }}
          padding={{ left: 8, right: 8, top: 12, bottom: 12 }}
          chartPressState={press.state}
          // A press starts after a hold, so a swipe over the chart scrolls.
          chartPressConfig={{ pan: { activateAfterLongPress: 100 } }}
          onScaleChange={(xScale) => setQuarter1X(xScale(1))}
          onChartBoundsChange={setBounds}
          xAxis={{ font, tickCount: 4 }}
          yAxis={[
            { yKeys: ["rate"], font, domain: [0, 10] },
            {
              yKeys: ["s1", "s2", "s3"],
              font,
              domain: [0, 100],
              axisSide: "right",
            },
          ]}
        >
          {({ points, chartBounds }) => (
            <>
              <StackedBar
                innerPadding={0.4}
                chartBounds={chartBounds}
                points={[points.s1, points.s2, points.s3]}
                colors={STACK_AXIS_COLORS}
              />
              <Line points={points.rate} color="#111827" strokeWidth={2} />
            </>
          )}
        </CartesianChart>
        {quarter1X !== undefined &&
          bounds &&
          Q1_SEGMENT_MIDDLES.map((value, i) => (
            <View
              key={value}
              testID={`second-axis-stack-target-${STACK_AXIS_KEYS[i]}`}
              accessible
              accessibilityLabel={`second-axis-stack-target-${STACK_AXIS_KEYS[i]}`}
              pointerEvents="none"
              style={[
                styles.target,
                {
                  left: quarter1X - TARGET_SIZE / 2,
                  top:
                    bounds.top +
                    (1 - value / 100) * (bounds.bottom - bounds.top) -
                    TARGET_SIZE / 2,
                },
              ]}
            />
          ))}
      </View>
    </View>
  );
}

const OPTIONS_DATA_A = [
  { x: 0, a: 10, b: 15, c: 10 },
  { x: 1, a: 20, b: 10, c: 15 },
  { x: 2, a: 30, b: 20, c: 10 },
  { x: 3, a: 25, b: 30, c: 20 },
  { x: 4, a: 15, b: 25, c: 30 },
  { x: 5, a: 10, b: 15, c: 25 },
];
const OPTIONS_DATA_B = [
  { x: 0, a: 35, b: 25, c: 25 },
  { x: 1, a: 25, b: 30, c: 20 },
  { x: 2, a: 10, b: 15, c: 15 },
  { x: 3, a: 15, b: 10, c: 10 },
  { x: 4, a: 30, b: 20, c: 15 },
  { x: 5, a: 40, b: 30, c: 25 },
];
const OPTIONS_COLORS = ["#f97316", "#10b981", "#2563eb"];
// The control: one function for every render.
const stableAreaOptions = ({ rowIndex }: { rowIndex: number }) => ({
  color: OPTIONS_COLORS[rowIndex],
  opacity: 0.85,
});

function InlineAreaOptions() {
  // A consumer's inline areaOptions is a new function on each render; the
  // ticker re-renders this chart every 150 ms while the morph runs.
  "use no memo";
  const font = useFont(inter, 12);
  const [showB, setShowB] = React.useState(false);
  const [stable, setStable] = React.useState(false);
  const [renders, setRenders] = React.useState(0);
  React.useEffect(() => {
    const id = setInterval(() => setRenders((n) => n + 1), 150);
    return () => clearInterval(id);
  }, []);
  return (
    <View style={styles.cell}>
      <Text style={styles.caption}>
        Inline areaOptions, re-rendered every 150 ms: a data switch morphs in 1
        s without a jump or a flash
      </Text>
      <Text testID="inline-area-options-renders" style={styles.caption}>
        {`Renders: ${renders}, data ${showB ? "B" : "A"}, areaOptions ${stable ? "stable" : "inline"}`}
      </Text>
      <View testID="inline-area-options" style={styles.areaFrame}>
        <CartesianChart
          data={showB ? OPTIONS_DATA_B : OPTIONS_DATA_A}
          xKey="x"
          yKeys={["a", "b", "c"]}
          domain={{ y: [0, 100] }}
          padding={{ left: 8, right: 16, top: 12, bottom: 12 }}
          xAxis={{ font, tickCount: 6 }}
          yAxis={[{ font, tickCount: 5 }]}
        >
          {({ points, chartBounds }) => (
            <StackedArea
              points={[points.a, points.b, points.c]}
              y0={chartBounds.bottom}
              curveType="natural"
              animate={{ type: "timing", duration: 1000 }}
              areaOptions={
                stable
                  ? stableAreaOptions
                  : ({ rowIndex }) => ({
                      color: OPTIONS_COLORS[rowIndex],
                      opacity: 0.85,
                    })
              }
            />
          )}
        </CartesianChart>
      </View>
      <Button
        title="Switch data"
        testID="inline-area-options-switch"
        onPress={() => setShowB((value) => !value)}
      />
      <Button
        title={stable ? "Use inline areaOptions" : "Use stable areaOptions"}
        testID="inline-area-options-mode"
        onPress={() => setStable((value) => !value)}
      />
    </View>
  );
}

// Untyped-looking pie fields: number labels, and a null value that reads 0.
const PIE_NUMBER_LABEL_DATA = [
  { label: 1, value: 40, color: "#2563eb" },
  { label: 2, value: 30, color: "#f97316" },
  { label: 3, value: 30, color: "#16a34a" },
];
const PIE_NULL_VALUE_DATA = [
  { label: "A", value: 50, color: "#2563eb" },
  { label: "B", value: 30, color: "#f97316" },
  { label: "D", value: 20, color: "#16a34a" },
  // Last, so no later slice covers its label.
  { label: "C", value: null, color: "#a855f7" },
];
const AXIS_LIST_DATA = [
  { x: 0, y: 3 },
  { x: 1, y: 10 },
  { x: 2, y: 17 },
  { x: 3, y: 24 },
  { x: 4, y: 31 },
  { x: 5, y: 38 },
];

function PieFieldCases() {
  const font = useFont(inter, 13);
  return (
    <View style={styles.row}>
      <View style={styles.cell}>
        <Text style={styles.caption}>Number labels draw as 1, 2, 3</Text>
        <View testID="pie-number-labels" style={styles.pieFrame}>
          <PolarChart
            data={PIE_NUMBER_LABEL_DATA}
            labelKey="label"
            valueKey="value"
            colorKey="color"
          >
            <Pie.Chart>
              {() => <Pie.Slice label={{ font, color: "white" }} />}
            </Pie.Chart>
          </PolarChart>
        </View>
      </View>
      <View style={styles.cell}>
        <Text style={styles.caption}>
          C is null: no purple slice; its label reads C=0
        </Text>
        <View testID="pie-null-value" style={styles.pieFrame}>
          <PolarChart
            data={PIE_NULL_VALUE_DATA}
            labelKey="label"
            valueKey="value"
            colorKey="color"
          >
            <Pie.Chart>
              {({ slice }) => (
                <Pie.Slice
                  label={{
                    font,
                    color: "white",
                    text: `${slice.label}=${slice.value}`,
                    radiusOffset: 0.6,
                  }}
                />
              )}
            </Pie.Chart>
          </PolarChart>
        </View>
      </View>
    </View>
  );
}

function AxisListCases() {
  const font = useFont(inter, 12);
  return (
    <View style={styles.row}>
      <View style={styles.cell}>
        <Text style={styles.caption}>No yAxis prop</Text>
        <View testID="y-axis-absent" style={styles.smallFrame}>
          <CartesianChart
            data={AXIS_LIST_DATA}
            xKey="x"
            yKeys={["y"]}
            padding={{ left: 8, right: 8, top: 8, bottom: 8 }}
            xAxis={{ font, tickCount: 6 }}
          >
            {({ points }) => (
              <Line points={points.y} color="#2563eb" strokeWidth={3} />
            )}
          </CartesianChart>
        </View>
      </View>
      <View style={styles.cell}>
        <Text style={styles.caption}>yAxis=[]: same as the left</Text>
        <View testID="y-axis-empty-list" style={styles.smallFrame}>
          <CartesianChart
            data={AXIS_LIST_DATA}
            xKey="x"
            yKeys={["y"]}
            padding={{ left: 8, right: 8, top: 8, bottom: 8 }}
            xAxis={{ font, tickCount: 6 }}
            yAxis={[]}
          >
            {({ points }) => (
              <Line points={points.y} color="#2563eb" strokeWidth={3} />
            )}
          </CartesianChart>
        </View>
      </View>
    </View>
  );
}

function GroupBarAlone() {
  const font = useFont(inter, 12);
  return (
    <View style={styles.cell}>
      <Text style={styles.caption}>
        BarGroup.Bar outside a BarGroup: the line draws, no red bar, no error
      </Text>
      <View testID="group-bar-alone" style={styles.smallFrame}>
        <CartesianChart
          data={AXIS_LIST_DATA}
          xKey="x"
          yKeys={["y"]}
          domainPadding={{ left: 20, right: 20 }}
          padding={{ left: 8, right: 8, top: 8, bottom: 8 }}
          xAxis={{ font, tickCount: 6 }}
          yAxis={[{ font, tickCount: 4 }]}
        >
          {({ points }) => (
            <>
              <BarGroup.Bar points={points.y} color="#dc2626" />
              <Line points={points.y} color="#2563eb" strokeWidth={3} />
            </>
          )}
        </CartesianChart>
      </View>
    </View>
  );
}

type AreaProps = { testID: string; title: string; connect: boolean };

function GapArea({ testID, title, connect }: AreaProps) {
  const font = useFont(inter, 12);
  return (
    <View style={styles.cell}>
      <Text style={styles.caption}>{title}</Text>
      <View testID={testID} style={styles.areaFrame}>
        <CartesianChart
          data={AREA_DATA}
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
              colors={AREA_COLORS}
              connectMissingData={connect}
            />
          )}
        </CartesianChart>
      </View>
    </View>
  );
}

export default function SliceLabelAreaGapsDebugScreen() {
  const font = useFont(inter, 14);

  return (
    <SafeAreaView style={styles.safeView}>
      <ScrollView contentContainerStyle={styles.content}>
        <InfoCard>
          Debug fixture for the Pie.Slice label prop, StackedArea
          connectMissingData and bars on a second y axis. Left pie: each slice
          draws its letter. Right pie: each slice draws its value, further out.
          Areas: the orange layer misses x = 3 and 4, the blue layer misses x =
          6. Stacked bars on the right axis: a press on each quarter-1 segment
          names that segment. Inline areaOptions: Switch data morphs the areas
          while the chart re-renders; the next button swaps in one stable
          function as the control. Last: pie fields from untyped data, an empty
          yAxis list, and BarGroup.Bar without a group.
        </InfoCard>
        <View style={styles.row}>
          <View style={styles.cell}>
            <Text style={styles.caption}>label: default text</Text>
            <View testID="slice-label-prop-default" style={styles.pieFrame}>
              <PolarChart
                data={PIE_DATA}
                labelKey="label"
                valueKey="value"
                colorKey="color"
              >
                <Pie.Chart>
                  {() => <Pie.Slice label={{ font, color: "white" }} />}
                </Pie.Chart>
              </PolarChart>
            </View>
          </View>
          <View style={styles.cell}>
            <Text style={styles.caption}>label: text, radiusOffset 0.75</Text>
            <View testID="slice-label-prop-text" style={styles.pieFrame}>
              <PolarChart
                data={PIE_DATA}
                labelKey="label"
                valueKey="value"
                colorKey="color"
              >
                <Pie.Chart>
                  {({ slice }) => (
                    <Pie.Slice
                      label={{
                        font,
                        color: "white",
                        text: `${slice.value}%`,
                        radiusOffset: 0.75,
                      }}
                    />
                  )}
                </Pie.Chart>
              </PolarChart>
            </View>
          </View>
        </View>
        <GapArea
          testID="area-gaps-open"
          title="connectMissingData off: orange breaks at 3–4, blue at 6"
          connect={false}
        />
        <GapArea
          testID="area-gaps-connected"
          title="connectMissingData on: no breaks, blue rests on orange"
          connect
        />
        <SecondAxisBars />
        <SecondAxisStackPress />
        <InlineAreaOptions />
        <PieFieldCases />
        <AxisListCases />
        <GroupBarAlone />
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
  row: {
    flexDirection: "row",
    gap: 12,
  },
  cell: {
    flex: 1,
    gap: 6,
  },
  caption: {
    fontSize: 13,
  },
  pieFrame: {
    height: 170,
  },
  areaFrame: {
    height: 220,
  },
  smallFrame: {
    height: 150,
  },
  target: {
    position: "absolute",
    width: TARGET_SIZE,
    height: TARGET_SIZE,
  },
});
