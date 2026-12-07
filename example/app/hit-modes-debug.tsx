import * as React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFont } from "react-native-skia";
import {
  runOnJS,
  type SharedValue,
  useAnimatedReaction,
} from "react-native-reanimated";
import {
  Bar,
  BarGroup,
  CartesianChart,
  type ChartHitMode,
  type ChartTapTarget,
  HorizontalBar,
  Scatter,
  useChartPressState,
  useChartTransformState,
} from "victory-native";
import { Button } from "../components/Button";
import { InfoCard } from "../components/InfoCard";
import { TestMarker } from "../components/TestMarker";
import { Text } from "../components/Text";
import { appColors } from "../consts/colors";
import inter from "../assets/inter-medium.ttf";
import { itemAt } from "../utils/arrays";

const HIT_MODES: ChartHitMode[] = ["category", "nearest"];
const TAP_TARGETS: (ChartTapTarget | "none")[] = ["none", "lane", "mark"];

type Datum = { day: string; a: number; b: number };

// Day 3 is a short bar: a tap above it is the #460 case.
const DATA: Datum[] = [
  { day: "d1", a: 62, b: 30 },
  { day: "d2", a: 48, b: 75 },
  { day: "d3", a: 6, b: 52 },
  { day: "d4", a: 80, b: 18 },
  { day: "d5", a: 35, b: 66 },
  { day: "d6", a: 70, b: 44 },
];
// Points the device flow taps on the scatter chart: the d3 square (series
// b), a point far from every datum, and the d4 circle (series a).
const SCATTER_TARGETS = [
  { id: "hm-scatter-target-d3b", index: 2, value: itemAt(DATA, 2).b },
  { id: "hm-scatter-target-far", index: 0.5, value: 95 },
  { id: "hm-scatter-target-d4a", index: 3, value: itemAt(DATA, 3).a },
];
const BAR_WIDTH = 24;
const PADDING = { left: 8, right: 16, top: 16, bottom: 8 };
const DOMAIN_PADDING = { left: 32, right: 32, top: 16 };

export default function HitModesDebugScreen() {
  const font = useFont(inter, 12);
  const [hitMode, setHitMode] = React.useState<ChartHitMode>("category");
  const [target, setTarget] = React.useState<ChartTapTarget | "none">("none");
  const [maxDistance, setMaxDistance] = React.useState<number | null>(null);
  const [fixed, setFixed] = React.useState(false);
  const { state: transformState } = useChartTransformState();
  const [scatterMarks, setScatterMarks] = React.useState<{
    x: (value: number) => number;
    y: (value: number) => number;
  } | null>(null);

  const scatter = useChartPressState({ x: "", y: { a: 0, b: 0 } });
  const bar = useChartPressState({ x: "", y: { a: 0 } });
  const group = useChartPressState({ x: "", y: { a: 0, b: 0 } });
  const horizontal = useChartPressState({ x: "", y: { a: 0 } });

  const chartPressConfig = {
    hitMode,
    tap: {
      ...(maxDistance === null ? {} : { maxDistance }),
      ...(target === "none" ? {} : { target }),
    },
  };
  const axisOptions = { font };

  return (
    <SafeAreaView style={styles.safeView}>
      <ScrollView contentContainerStyle={styles.content}>
        <InfoCard>
          One hit mode and one tap target for every chart. Hit mode category:
          the nearest category. Hit mode nearest: the nearest drawn point of
          either series. Tap target lane: a tap hits the bar whose width holds
          it, also above a short bar. Tap target mark: a tap hits inside a bar
          or point only. A press never misses and always uses the hit mode; a
          tap that misses clears the selection.
        </InfoCard>

        <View style={styles.controls}>
          {HIT_MODES.map((mode) => (
            <Button
              key={mode}
              testID={`hm-mode-${mode}`}
              title={mode === hitMode ? `[${mode}]` : mode}
              onPress={() => setHitMode(mode)}
            />
          ))}
        </View>
        <View style={styles.controls}>
          {TAP_TARGETS.map((value) => (
            <Button
              key={value}
              testID={`hm-target-${value}`}
              title={value === target ? `[tap ${value}]` : `tap ${value}`}
              onPress={() => setTarget(value)}
            />
          ))}
        </View>
        <View style={styles.controls}>
          <Button
            testID="hm-max-distance"
            title={`maxDistance: ${maxDistance === null ? "default" : `${maxDistance} px`}`}
            onPress={() =>
              setMaxDistance((current) => (current === null ? 12 : null))
            }
          />
          <Button
            testID="hm-geometry"
            title={`Scatter geometry: ${fixed ? "fixed" : "scale"}`}
            onPress={() => setFixed((current) => !current)}
          />
        </View>
        <Text testID="hm-mode" style={styles.note}>
          {`hitMode=${hitMode} tap.target=${target} maxDistance=${maxDistance ?? "default"} geometry=${fixed ? "fixed" : "scale"}`}
        </Text>

        <Text style={styles.heading}>Scatter: two series, pan and zoom</Text>
        <View style={styles.chartFrame} testID="hm-scatter-chart">
          <CartesianChart
            data={DATA}
            xKey="day"
            yKeys={["a", "b"]}
            padding={PADDING}
            domainPadding={DOMAIN_PADDING}
            domain={{ y: [0, 100] }}
            axisOptions={axisOptions}
            chartPressState={scatter.state}
            chartPressConfig={chartPressConfig}
            transformState={transformState}
            transformConfig={{ geometry: fixed ? "fixed" : "scale" }}
            onScaleChange={(xScale, yScale) =>
              setScatterMarks({
                x: (value) => xScale(value),
                y: (value) => yScale(value),
              })
            }
          >
            {({ points }) => (
              <>
                <Scatter points={points.a} radius={7} color="#2563eb" />
                <Scatter
                  points={points.b}
                  radius={7}
                  shape="square"
                  color="#f97316"
                />
              </>
            )}
          </CartesianChart>
          {scatterMarks &&
            SCATTER_TARGETS.map((mark) => (
              <TestMarker
                key={mark.id}
                id={mark.id}
                x={scatterMarks.x(mark.index)}
                y={scatterMarks.y(mark.value)}
              />
            ))}
        </View>
        <Readout testID="hm-scatter-readout" label="scatter" state={scatter} />

        <Text style={styles.heading}>Bar: d3 is short</Text>
        <View style={styles.chartFrame} testID="hm-bar-chart">
          <CartesianChart
            data={DATA}
            xKey="day"
            yKeys={["a"]}
            padding={PADDING}
            domainPadding={DOMAIN_PADDING}
            domain={{ y: [0, 100] }}
            axisOptions={axisOptions}
            chartPressState={bar.state}
            chartPressConfig={chartPressConfig}
          >
            {({ points, chartBounds }) => (
              <Bar
                points={points.a}
                chartBounds={chartBounds}
                barWidth={BAR_WIDTH}
                color="#a78bfa"
              />
            )}
          </CartesianChart>
        </View>
        <Readout testID="hm-bar-readout" label="bar" state={bar} />

        <Text style={styles.heading}>Bar group: a gap inside each group</Text>
        <View style={styles.chartFrame} testID="hm-group-chart">
          <CartesianChart
            data={DATA}
            xKey="day"
            yKeys={["a", "b"]}
            padding={PADDING}
            domainPadding={DOMAIN_PADDING}
            domain={{ y: [0, 100] }}
            axisOptions={axisOptions}
            chartPressState={group.state}
            chartPressConfig={chartPressConfig}
          >
            {({ points, chartBounds }) => (
              <BarGroup
                chartBounds={chartBounds}
                betweenGroupPadding={0.3}
                withinGroupPadding={0.4}
              >
                <BarGroup.Bar points={points.a} color="#2563eb" />
                <BarGroup.Bar points={points.b} color="#f97316" />
              </BarGroup>
            )}
          </CartesianChart>
        </View>
        <Readout testID="hm-group-readout" label="group" state={group} />

        <Text style={styles.heading}>Horizontal bar</Text>
        <View style={styles.chartFrame} testID="hm-horizontal-chart">
          <CartesianChart
            orientation="horizontal"
            data={DATA}
            xKey="day"
            yKeys={["a"]}
            padding={PADDING}
            domainPadding={{ top: 24, bottom: 24, right: 16 }}
            domain={{ y: [0, 100] }}
            axisOptions={axisOptions}
            chartPressState={horizontal.state}
            chartPressConfig={chartPressConfig}
          >
            {({ points, chartBounds }) => (
              <HorizontalBar
                points={points.a}
                chartBounds={chartBounds}
                barWidth={18}
                color="#16a34a"
              />
            )}
          </CartesianChart>
        </View>
        <Readout
          testID="hm-horizontal-readout"
          label="horizontal"
          state={horizontal}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

type ReadoutState = {
  isActive: boolean;
  isSelected: boolean;
  state: {
    matchedIndex: SharedValue<number>;
    yIndex: SharedValue<number>;
  };
};

function Readout({
  testID,
  label,
  state,
}: {
  testID: string;
  label: string;
  state: ReadoutState;
}) {
  const [index, setIndex] = React.useState({ matched: -1, y: -1 });
  useAnimatedReaction(
    () => ({
      matched: state.state.matchedIndex.value,
      y: state.state.yIndex.value,
    }),
    (next) => {
      runOnJS(setIndex)(next);
    },
  );

  return (
    <View style={styles.readout}>
      <Text testID={testID} style={styles.readoutText}>
        {`${label} selected=${state.isSelected} active=${state.isActive} index=${index.matched} yIndex=${index.y} day=${DATA[index.matched]?.day ?? "-"}`}
      </Text>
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
    padding: 16,
    gap: 14,
  },
  heading: {
    fontSize: 18,
    fontWeight: "700",
  },
  note: {
    fontSize: 14,
  },
  controls: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chartFrame: {
    height: 240,
  },
  readout: {
    padding: 12,
    borderRadius: 8,
    backgroundColor: appColors.cardBackground.light,
    $dark: {
      backgroundColor: appColors.cardBackground.dark,
    },
  },
  readoutText: {
    fontSize: 14,
  },
});
