import * as React from "react";
import {
  type LayoutChangeEvent,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Circle, useFont } from "react-native-skia";
import { runOnJS, useAnimatedReaction } from "react-native-reanimated";
import {
  Bar,
  CartesianChart,
  type CartesianChartRef,
  type ChartBounds,
  type ChartPressState,
  Line,
  Pie,
  PolarChart,
  type PolarChartRef,
  type PolarPressState,
  Scatter,
  useChartPressState,
  useChartTransformState,
  usePolarPressState,
} from "victory-native";
import { Button } from "../components/Button";
import { InfoCard } from "../components/InfoCard";
import { TestMarker } from "../components/TestMarker";
import { TestScrollLane } from "../components/TestScrollLane";
import { Text } from "../components/Text";
import { appColors } from "../consts/colors";
import inter from "../assets/inter-medium.ttf";
import { firstItem } from "../utils/arrays";

type Datum = { day: string; value: number };

const makeDay = (n: number): Datum => ({
  day: `d${n}`,
  value: 40 + ((n * 17) % 45),
});

const LINE_DATA: Datum[] = Array.from({ length: 8 }, (_, i) => makeDay(i + 1));

const BAR_DATA: Datum[] = Array.from({ length: 6 }, (_, i) => makeDay(i + 1));
const BAR_WIDTH = 24;

const PINCH_DATA: Datum[] = Array.from({ length: 24 }, (_, i) =>
  makeDay(i + 1),
);

type Week = { week: number; score: number };

/** Numeric x out of order: the chart draws weeks 1–4 left to right. */
const WEEK_DATA: Week[] = [
  { week: 3, score: 70 },
  { week: 1, score: 45 },
  { week: 4, score: 80 },
  { week: 2, score: 60 },
];

type Slice = { label: string; value: number; color: string };

const DONUT_DATA: Slice[] = [
  { label: "Rent", value: 35, color: "#2563eb" },
  { label: "Food", value: 20, color: "#f97316" },
  { label: "Travel", value: 15, color: "#16a34a" },
  { label: "Savings", value: 20, color: "#a855f7" },
  { label: "Other", value: 10, color: "#64748b" },
];
const DONUT_PAD = 8;

/**
 * The middle of each slice's slot and the middle of the pad gap after it,
 * in degrees clockwise from 3 o'clock (Pie.Chart's defaults: start 0, a
 * full circle, and padAngle as in d3).
 */
const donutAngles = () => {
  const total = DONUT_DATA.reduce((sum, slice) => sum + slice.value, 0);
  const k = (360 - DONUT_DATA.length * DONUT_PAD) / total;
  let start = 0;
  return DONUT_DATA.map((slice) => {
    const slot = slice.value * k + DONUT_PAD;
    const angles = { middle: start + slot / 2, gapAfter: start + slot };
    start += slot;
    return angles;
  });
};

type DayPressState = ChartPressState<{ x: string; y: { value: number } }>;
type TransformState = ReturnType<typeof useChartTransformState>["state"];

export default function SelectionScreen() {
  const font = useFont(inter, 12);
  const [lineData, setLineData] = React.useState(LINE_DATA);
  const [lineMarks, setLineMarks] = React.useState<{
    x: (value: number) => number;
    y: (value: number) => number;
  } | null>(null);
  const [lineBounds, setLineBounds] = React.useState<ChartBounds | null>(null);
  const [lastLine, setLastLine] = React.useState<number | null | undefined>();
  const line = useChartPressState(
    { x: "", y: { value: 0 } },
    {
      initialSelectedIndex: LINE_DATA.length - 1,
      onSelectionChange: setLastLine,
    },
  );
  const lineRef =
    React.useRef<CartesianChartRef<DayPressState | undefined>>(null);
  const [selectOnRelease, setSelectOnRelease] = React.useState(false);

  const [lastBar, setLastBar] = React.useState<number | null | undefined>();
  const bar = useChartPressState(
    { x: "", y: { value: 0 } },
    { onSelectionChange: setLastBar },
  );

  const [lastWeek, setLastWeek] = React.useState<number | null | undefined>();
  const week = useChartPressState(
    { x: 0, y: { score: 0 } },
    { onSelectionChange: setLastWeek },
  );

  const [lastFirst, setLastFirst] = React.useState<number | null | undefined>();
  const [lastSecond, setLastSecond] = React.useState<
    number | null | undefined
  >();
  const pinchFirst = useChartPressState(
    { x: "", y: { value: 0 } },
    { onSelectionChange: setLastFirst },
  );
  const pinchSecond = useChartPressState(
    { x: "", y: { value: 0 } },
    { onSelectionChange: setLastSecond },
  );
  const { state: transformState } = useChartTransformState();
  const [glide, setGlide] = React.useState(false);

  const [lastDonut, setLastDonut] = React.useState<number | null | undefined>();
  const donut = usePolarPressState({ onSelectionChange: setLastDonut });
  const donutReadout = usePolarReadout(donut.state);
  const donutRef = React.useRef<PolarChartRef>(null);
  const [donutSize, setDonutSize] = React.useState({ width: 0, height: 0 });
  const selectedSlice = donut.isSelected
    ? DONUT_DATA[donutReadout.index]
    : undefined;

  return (
    <SafeAreaView style={styles.safeView}>
      <ScrollView contentContainerStyle={styles.content}>
        <InfoCard>
          Tap a point to select it; tap it again, or outside the plot, to clear.
          A press previews and returns to the selection, or keeps the last point
          it showed when Keep on release is on. Data changes keep the selection
          on the same day, and clear it when that day is dropped. On the web, a
          mouse over the line chart previews like a press. The page scrolls when
          you drag vertically over a chart.
        </InfoCard>

        <Text style={styles.heading}>Line: tap, select, data changes</Text>
        <View style={styles.controls}>
          <Button
            testID="sel-select-2"
            title="Select 2"
            onPress={() => lineRef.current?.actions.select(line.state, 2)}
          />
          <Button
            testID="sel-clear"
            title="Clear"
            onPress={() => lineRef.current?.actions.clearSelection(line.state)}
          />
          <Button
            testID="sel-append"
            title="Append a point"
            onPress={() =>
              setLineData((current) => [
                ...current,
                makeDay(Number(current.at(-1)?.day.slice(1) ?? 0) + 1),
              ])
            }
          />
          <Button
            testID="sel-drop-first"
            title="Drop the first point"
            onPress={() => setLineData((current) => current.slice(1))}
          />
          <Button
            testID="sel-release-toggle"
            title={`Keep on release: ${selectOnRelease ? "on" : "off"}`}
            onPress={() => setSelectOnRelease((current) => !current)}
          />
        </View>
        <View style={styles.chartFrame} testID="sel-line-chart">
          <CartesianChart
            ref={lineRef}
            data={lineData}
            xKey="day"
            yKeys={["value"]}
            padding={{ left: 8, right: 16, top: 16, bottom: 8 }}
            domainPadding={{ left: 16, right: 16, top: 16 }}
            axisOptions={{ font }}
            chartPressState={line.state}
            chartPressConfig={{ tap: true, selectOnRelease, hover: true }}
            onScaleChange={(xScale, yScale) =>
              setLineMarks({
                x: (value) => xScale(value),
                y: (value) => yScale(value),
              })
            }
            onChartBoundsChange={setLineBounds}
          >
            {({ points }) => (
              <>
                <Line points={points.value} color="#2563eb" strokeWidth={3} />
                <Scatter points={points.value} color="#93c5fd" radius={4} />
                {(line.isActive || line.isSelected) && (
                  <Circle
                    cx={line.state.x.position}
                    cy={line.state.y.value.position}
                    r={8}
                    color={line.isActive ? "#111827" : "#f97316"}
                  />
                )}
              </>
            )}
          </CartesianChart>
          {lineMarks &&
            lineData
              .slice(3, 5)
              .map((datum, offset) => (
                <TestMarker
                  key={datum.day}
                  id={`sel-line-target-${datum.day}`}
                  x={lineMarks.x(3 + offset)}
                  y={lineMarks.y(datum.value)}
                />
              ))}
          {lineBounds && (
            <TestMarker
              id="sel-line-target-outside"
              x={lineBounds.left / 2}
              y={(lineBounds.top + lineBounds.bottom) / 2}
            />
          )}
        </View>
        <Readout
          testID="sel-line-readout"
          label="line"
          state={line.state}
          last={lastLine}
        />

        <Text style={styles.heading}>
          Bars: tap within half a bar width (#460)
        </Text>
        <View style={styles.chartFrame} testID="sel-bar-chart">
          <CartesianChart
            data={BAR_DATA}
            xKey="day"
            yKeys={["value"]}
            padding={{ left: 8, right: 16, top: 16, bottom: 8 }}
            domainPadding={{ left: 40, right: 40, top: 16 }}
            domain={{ y: [0, 100] }}
            axisOptions={{ font }}
            chartPressState={bar.state}
            chartPressConfig={{ tap: { maxDistance: BAR_WIDTH / 2 } }}
          >
            {({ points, chartBounds }) => (
              <>
                <Bar
                  points={points.value}
                  chartBounds={chartBounds}
                  barWidth={BAR_WIDTH}
                  color="#a78bfa"
                />
                {bar.isSelected && !bar.isActive && (
                  <Circle
                    cx={bar.state.x.position}
                    cy={bar.state.y.value.position}
                    r={6}
                    color="#f97316"
                  />
                )}
              </>
            )}
          </CartesianChart>
        </View>
        <Readout
          testID="sel-bar-readout"
          label="bar"
          state={bar.state}
          last={lastBar}
        />

        <Text style={styles.heading}>Numeric x out of order</Text>
        <Text style={styles.note}>
          The data lists weeks 3, 1, 4, 2. The chart draws a sorted copy, and
          every index is an index into the data array.
        </Text>
        <View style={styles.chartFrame} testID="sel-order-chart">
          <CartesianChart
            data={WEEK_DATA}
            xKey="week"
            yKeys={["score"]}
            padding={{ left: 8, right: 16, top: 16, bottom: 8 }}
            domainPadding={{ left: 40, right: 40, top: 16 }}
            domain={{ y: [0, 100] }}
            axisOptions={{ font, tickCount: { x: 4, y: 5 } }}
            chartPressState={week.state}
            chartPressConfig={{ tap: { maxDistance: BAR_WIDTH / 2 } }}
          >
            {({ points, chartBounds }) => (
              <Bar
                points={points.score}
                chartBounds={chartBounds}
                barWidth={BAR_WIDTH}
                color="#38bdf8"
              />
            )}
          </CartesianChart>
        </View>
        <WeekReadout state={week.state} last={lastWeek} />

        <Text style={styles.heading}>Pinch: two press states</Text>
        <Text style={styles.note}>
          Pinch to zoom, even with still fingers. Hold one finger until the
          point shows, then a second finger adds the second press. Tap selects
          on the first state, and the selection stays through pan and zoom, also
          through momentum and a snap.
        </Text>
        <View style={styles.controls}>
          <Button
            testID="sel-pinch-glide"
            title={`Momentum and snap: ${glide ? "on" : "off"}`}
            onPress={() => setGlide((current) => !current)}
          />
        </View>
        <View style={styles.chartFrame} testID="sel-pinch-chart">
          <CartesianChart
            data={PINCH_DATA}
            xKey="day"
            yKeys={["value"]}
            padding={{ left: 8, right: 16, top: 16, bottom: 8 }}
            domainPadding={{ left: 16, right: 16, top: 16 }}
            axisOptions={{ font }}
            chartPressState={[pinchFirst.state, pinchSecond.state]}
            chartPressConfig={{ tap: true }}
            transformState={transformState}
            transformConfig={{
              pan: { dimensions: ["x"] },
              pinch: { dimensions: ["x"] },
              momentum: glide,
              snap: glide ? { x: "category" } : undefined,
            }}
          >
            {({ points }) => (
              <>
                <Line points={points.value} color="#0f766e" strokeWidth={3} />
                {(pinchFirst.isActive || pinchFirst.isSelected) && (
                  <Circle
                    cx={pinchFirst.state.x.position}
                    cy={pinchFirst.state.y.value.position}
                    r={8}
                    color={pinchFirst.isActive ? "#111827" : "#f97316"}
                  />
                )}
                {pinchSecond.isActive && (
                  <Circle
                    cx={pinchSecond.state.x.position}
                    cy={pinchSecond.state.y.value.position}
                    r={8}
                    color="#db2777"
                  />
                )}
              </>
            )}
          </CartesianChart>
        </View>
        <Readout
          testID="sel-pinch-first-readout"
          label="first"
          state={pinchFirst.state}
          last={lastFirst}
        />
        <Readout
          testID="sel-pinch-second-readout"
          label="second"
          state={pinchSecond.state}
          last={lastSecond}
        />
        <ScaleReadout transformState={transformState} />

        <Text style={styles.heading}>Donut: tap the drawn slice</Text>
        <Text style={styles.note}>
          A tap selects the slice under the finger; the hole and the gaps
          between slices miss and clear. A press still scrubs by angle, even
          over the hole.
        </Text>
        <View style={styles.controls}>
          <Button
            testID="sel-donut-select-1"
            title="Select slice 1"
            onPress={() => donutRef.current?.actions.select(donut.state, 1)}
          />
          <Button
            testID="sel-donut-clear"
            title="Clear"
            onPress={() =>
              donutRef.current?.actions.clearSelection(donut.state)
            }
          />
        </View>
        <View
          style={styles.chartFrame}
          testID="sel-donut-chart"
          onLayout={(event: LayoutChangeEvent) =>
            setDonutSize(event.nativeEvent.layout)
          }
        >
          <PolarChart
            ref={donutRef}
            data={DONUT_DATA}
            labelKey="label"
            valueKey="value"
            colorKey="color"
            chartPressState={donut.state}
            chartPressConfig={{ tap: true }}
          >
            <Pie.Chart innerRadius="55%" padAngle={DONUT_PAD} cornerRadius={6}>
              {({ slice }) => (
                <Pie.Slice
                  opacity={
                    selectedSlice === undefined ||
                    slice.index === donutReadout.index
                      ? 1
                      : 0.35
                  }
                />
              )}
            </Pie.Chart>
          </PolarChart>
          <View pointerEvents="none" style={styles.donutLabel}>
            <Text testID="sel-donut-label" style={styles.donutLabelText}>
              {selectedSlice
                ? `${selectedSlice.label} ${selectedSlice.value}%`
                : "Tap a slice"}
            </Text>
          </View>
          <DonutTargets size={donutSize} />
        </View>
        <PolarReadout
          testID="sel-donut-readout"
          readout={donutReadout}
          last={lastDonut}
        />
      </ScrollView>
      <TestScrollLane id="sel-scroll-lane" />
    </SafeAreaView>
  );
}

type ReadoutValue = {
  active: boolean;
  selected: boolean;
  index: number;
  day: string;
};

function Readout({
  testID,
  label,
  state,
  last,
}: {
  testID: string;
  label: string;
  state: DayPressState;
  last: number | null | undefined;
}) {
  const [value, setValue] = React.useState<ReadoutValue>({
    active: false,
    selected: false,
    index: -1,
    day: "",
  });
  useAnimatedReaction(
    () => ({
      active: state.isActive.value,
      selected: state.isSelected.value,
      index: state.matchedIndex.value,
      day: state.x.value.value,
    }),
    (next) => {
      runOnJS(setValue)(next);
    },
  );
  const lastText = last === undefined ? "none" : String(last);

  return (
    <View style={styles.readout}>
      <Text testID={testID} style={styles.readoutText}>
        {`${label} selected=${value.selected} active=${value.active} index=${value.index} day=${value.day || "-"} last=${lastText}`}
      </Text>
    </View>
  );
}

function WeekReadout({
  state,
  last,
}: {
  state: ChartPressState<{ x: number; y: { score: number } }>;
  last: number | null | undefined;
}) {
  const [index, setIndex] = React.useState(-1);
  useAnimatedReaction(
    () => state.matchedIndex.value,
    (next) => {
      runOnJS(setIndex)(next);
    },
  );
  const datum = WEEK_DATA[index];
  const lastText = last === undefined ? "none" : String(last);

  return (
    <View style={styles.readout}>
      <Text testID="sel-order-readout" style={styles.readoutText}>
        {`index=${index} data[index]=${datum ? `week ${datum.week}, score ${datum.score}` : "-"} last=${lastText}`}
      </Text>
    </View>
  );
}

/**
 * Accessible tap targets over the donut (no pointer events): each slice's
 * middle on the ring, the hole, and the pad gap after the first slice.
 */
function DonutTargets({ size }: { size: { width: number; height: number } }) {
  const radius = Math.min(size.width, size.height) / 2;
  const angles = donutAngles();
  const firstAngles = firstItem(angles);
  const targets = [
    ...angles.map(({ middle }, i) => ({
      id: `sel-donut-target-${i}`,
      angle: middle,
      r: 0.78,
    })),
    { id: "sel-donut-target-hole", angle: firstAngles.middle, r: 0.3 },
    { id: "sel-donut-target-gap", angle: firstAngles.gapAfter, r: 0.78 },
  ];
  if (radius === 0) return null;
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
            left: size.width / 2 + target.r * radius * Math.cos(rad) - 4,
            top: size.height / 2 + target.r * radius * Math.sin(rad) - 4,
          },
        ]}
      />
    );
  });
}

type PolarReadoutValue = {
  active: boolean;
  selected: boolean;
  index: number;
};

function usePolarReadout(state: PolarPressState) {
  const [value, setValue] = React.useState<PolarReadoutValue>({
    active: false,
    selected: false,
    index: -1,
  });
  useAnimatedReaction(
    () => ({
      active: state.isActive.value,
      selected: state.isSelected.value,
      index: state.matchedIndex.value,
    }),
    (next) => {
      runOnJS(setValue)(next);
    },
  );
  return value;
}

function PolarReadout({
  testID,
  readout,
  last,
}: {
  testID: string;
  readout: PolarReadoutValue;
  last: number | null | undefined;
}) {
  const label = DONUT_DATA[readout.index]?.label ?? "-";
  const lastText = last === undefined ? "none" : String(last);
  return (
    <View style={styles.readout}>
      <Text testID={testID} style={styles.readoutText}>
        {`donut selected=${readout.selected} active=${readout.active} index=${readout.index} label=${label} last=${lastText}`}
      </Text>
    </View>
  );
}

function ScaleReadout({ transformState }: { transformState: TransformState }) {
  const [scale, setScale] = React.useState(1);
  useAnimatedReaction(
    () => transformState.matrix.value[0],
    (next) => {
      runOnJS(setScale)(next);
    },
  );

  return (
    <View style={styles.readout}>
      <Text testID="sel-pinch-scale" style={styles.readoutText}>
        {`scale=${scale.toFixed(2)}`}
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
    height: 260,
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
  donutLabel: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  donutLabelText: {
    fontSize: 16,
    fontWeight: "600",
  },
  target: {
    position: "absolute",
    width: 8,
    height: 8,
  },
});
