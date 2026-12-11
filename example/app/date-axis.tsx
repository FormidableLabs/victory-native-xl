import * as React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Circle, type SkFont, useFont } from "react-native-skia";
import { runOnJS, useAnimatedReaction } from "react-native-reanimated";
import {
  CartesianChart,
  type ChartPressState,
  Line,
  Scatter,
  useChartPressState,
  useChartTransformState,
  type XAxisScaleType,
} from "victory-native";
import { Button } from "../components/Button";
import { InfoCard } from "../components/InfoCard";
import { Text } from "../components/Text";
import { appColors } from "../consts/colors";
import inter from "../assets/inter-medium.ttf";
import { itemAt } from "../utils/arrays";

const DAY = 86_400_000;
const START = Date.UTC(2026, 2, 1);
// Irregular days, so index spacing and time spacing look different.
const DAY_OFFSETS = [0, 1, 2, 4, 5, 8, 9, 10, 14, 15, 16, 20];
const VALUES = [12, 15, 14, 18, 21, 19, 24, 22, 27, 25, 29, 31];

type DateRow = { date: Date; value: number };

const DATE_ROWS: DateRow[] = DAY_OFFSETS.map((offset, i) => ({
  date: new Date(START + offset * DAY),
  value: itemAt(VALUES, i),
}));

// The same days as epoch ms (a number column, as stock data often is).
const MS_ROWS = DATE_ROWS.map(({ date, value }) => ({
  t: date.getTime(),
  value,
}));

// Hourly points over four days: zooming in moves the ticks from days to hours.
const HOURLY_ROWS: DateRow[] = Array.from({ length: 96 }, (_, hour) => ({
  date: new Date(START + hour * 3_600_000),
  value: 20 + 6 * Math.sin(hour / 6) + (hour % 24) / 8,
}));

const ONE_ROW: DateRow[] = [{ date: new Date(START + 9 * DAY), value: 20 }];

// A year of daily points: a 7-day viewport ticks the days it shows.
const YEAR_START = Date.UTC(2026, 0, 1);
const YEAR_ROWS = Array.from({ length: 365 }, (_, day) => ({
  t: YEAR_START + day * DAY,
  value: itemAt(VALUES, day % VALUES.length),
}));
const WEEK_VIEWPORT: [number, number] = [
  YEAR_START + 100 * DAY,
  YEAR_START + 107 * DAY,
];

const pad = (n: number) => String(n).padStart(2, "0");
const formatUtcDay = (value: unknown) => {
  const date = value instanceof Date ? value : new Date(Number(value));
  return Number.isNaN(date.getTime())
    ? String(value)
    : `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(
        date.getUTCDate(),
      )}`;
};

type PressState = ChartPressState<{ x: number; y: { value: number } }>;

export default function DateAxisScreen() {
  const font = useFont(inter, 12);
  const [showDateColumn, setShowDateColumn] = React.useState(false);
  const press = useChartPressState({ x: 0, y: { value: 0 } });
  const scaledPress = useChartPressState({ x: 0, y: { value: 0 } });
  const [timeScale, setTimeScale] = React.useState<XAxisScaleType>("utc");
  const { state: zoomState } = useChartTransformState();
  const { state: viewportState } = useChartTransformState();

  return (
    <SafeAreaView style={styles.safeView}>
      <ScrollView contentContainerStyle={styles.content}>
        <InfoCard>
          Debug fixture for Date x values. Each section names what it checks;
          press a chart with a readout to see the pressed date.
        </InfoCard>

        <Text style={styles.heading}>Date column, no time scale</Text>
        <Text>
          A Date x column with press state (B10): pressing shows the date below,
          with no error. Without a time scale the points keep index spacing.
        </Text>
        <Button
          testID="date-axis-b10-toggle"
          title={showDateColumn ? "Hide chart" : "Show chart"}
          onPress={() => setShowDateColumn((shown) => !shown)}
        />
        {showDateColumn ? (
          <>
            <View testID="date-axis-b10-chart" style={styles.chartFrame}>
              <CartesianChart
                data={DATE_ROWS}
                xKey="date"
                yKeys={["value"]}
                padding={{ left: 8, right: 16, top: 16, bottom: 8 }}
                domainPadding={{ left: 12, right: 12 }}
                chartPressState={press.state}
                xAxis={{ font, tickCount: 4, formatXLabel: formatUtcDay }}
                yAxis={[{ font }]}
              >
                {({ points }) => (
                  <>
                    <Line
                      points={points.value}
                      color="#2563eb"
                      strokeWidth={2}
                    />
                    {press.isActive ? (
                      <Circle
                        cx={press.state.x.position}
                        cy={press.state.y.value.position}
                        r={6}
                        color="#f97316"
                      />
                    ) : null}
                  </>
                )}
              </CartesianChart>
            </View>
            <PressReadout testID="date-axis-b10-readout" state={press.state} />
          </>
        ) : null}

        <Text style={styles.heading}>Date column, time scale</Text>
        <Text>
          The same rows on a time scale: points sit at their dates and the
          labels use the default time format. Toggle utc and local time;
          pressing still reads the pressed date (as UTC).
        </Text>
        <Button
          testID="date-axis-scale-toggle"
          title={`Scale: ${timeScale}`}
          onPress={() =>
            setTimeScale((scale) => (scale === "utc" ? "time" : "utc"))
          }
        />
        <View testID="date-axis-scaled-chart" style={styles.chartFrame}>
          <CartesianChart
            data={DATE_ROWS}
            xKey="date"
            yKeys={["value"]}
            padding={CHART_PADDING}
            domainPadding={{ left: 12, right: 12 }}
            chartPressState={scaledPress.state}
            xAxis={{ font, tickCount: 4, scale: timeScale }}
            yAxis={[{ font }]}
          >
            {({ points }) => (
              <>
                <Line points={points.value} color="#2563eb" strokeWidth={2} />
                <Scatter points={points.value} radius={3} color="#2563eb" />
                {scaledPress.isActive ? (
                  <Circle
                    cx={scaledPress.state.x.position}
                    cy={scaledPress.state.y.value.position}
                    r={6}
                    color="#f97316"
                  />
                ) : null}
              </>
            )}
          </CartesianChart>
        </View>
        <PressReadout
          testID="date-axis-scaled-readout"
          state={scaledPress.state}
        />

        <Text style={styles.heading}>Zoom, days to hours</Text>
        <Text>
          Hourly points over four days with enableRescaling: pinch in and the
          utc ticks move from days to hours.
        </Text>
        <View testID="date-axis-zoom-chart" style={styles.chartFrame}>
          <CartesianChart
            data={HOURLY_ROWS}
            xKey="date"
            yKeys={["value"]}
            padding={CHART_PADDING}
            transformState={zoomState}
            transformConfig={{
              pan: { enabled: true, dimensions: "x" },
              pinch: { enabled: true, dimensions: "x" },
            }}
            xAxis={{ font, tickCount: 4, scale: "utc", enableRescaling: true }}
            yAxis={[{ font }]}
          >
            {({ points }) => (
              <Line points={points.value} color="#2563eb" strokeWidth={2} />
            )}
          </CartesianChart>
        </View>

        <DateInputSections font={font} transformState={viewportState} />

        <Text style={styles.heading}>One point</Text>
        <Text>
          A single dated point on utc: the domain widens by a day each side, so
          the point sits in the middle with day ticks around it.
        </Text>
        <View testID="date-axis-one-point-chart" style={styles.chartFrame}>
          <CartesianChart
            data={ONE_ROW}
            xKey="date"
            yKeys={["value"]}
            padding={CHART_PADDING}
            xAxis={{ font, tickCount: 3, scale: "utc" }}
            yAxis={[{ font }]}
          >
            {({ points }) => (
              <Scatter points={points.value} radius={6} color="#2563eb" />
            )}
          </CartesianChart>
        </View>

        <Text style={styles.heading}>Epoch ms column, utc</Text>
        <Text>
          The same days as numbers (epoch ms) with scale utc: the same positions
          and labels as the Date column above.
        </Text>
        <View testID="date-axis-ms-chart" style={styles.chartFrame}>
          <CartesianChart
            data={MS_ROWS}
            xKey="t"
            yKeys={["value"]}
            padding={CHART_PADDING}
            domainPadding={{ left: 12, right: 12 }}
            xAxis={{ font, tickCount: 4, scale: "utc" }}
            yAxis={[{ font }]}
          >
            {({ points }) => (
              <>
                <Line points={points.value} color="#2563eb" strokeWidth={2} />
                <Scatter points={points.value} radius={3} color="#2563eb" />
              </>
            )}
          </CartesianChart>
        </View>

        <Text style={styles.heading}>A year of days, 7-day viewport</Text>
        <Text>
          365 daily points with viewport.x on Apr 11 to Apr 18, on utc and on
          linear epoch ms. The x ticks come from the week the plot shows, so
          each chart labels several visible days; the frame stays on the plot. A
          tick on a plot edge has its label clamped into the plot, so tickCount
          4 leaves room beside it.
        </Text>
        <WeekViewportChart font={font} scale="utc" />
        <WeekViewportChart font={font} scale="linear" />
      </ScrollView>
    </SafeAreaView>
  );
}

function WeekViewportChart({
  font,
  scale,
}: {
  font: SkFont | null;
  scale: "utc" | "linear";
}) {
  return (
    <>
      <Text style={styles.readout}>{`xAxis.scale: ${scale}`}</Text>
      <View testID={`date-axis-week-${scale}-chart`} style={styles.chartFrame}>
        <CartesianChart
          data={YEAR_ROWS}
          xKey="t"
          yKeys={["value"]}
          padding={CHART_PADDING}
          viewport={{ x: WEEK_VIEWPORT }}
          xAxis={{
            font,
            tickCount: 4,
            scale,
            formatXLabel: (ms) => formatUtcDay(ms).slice(5),
          }}
          yAxis={[{ font }]}
          frame={{ lineColor: "#a78bfa", lineWidth: 1 }}
        >
          {({ points }) => (
            <>
              <Line points={points.value} color="#2563eb" strokeWidth={2} />
              <Scatter points={points.value} radius={3} color="#2563eb" />
            </>
          )}
        </CartesianChart>
      </View>
    </>
  );
}

type TransformState = ReturnType<typeof useChartTransformState>["state"];

// Inline Dates on every render, as a consumer writes them: the chart compares
// them by value, so a re-render must not reset the viewport.
function DateInputSections({
  font,
  transformState,
}: {
  font: SkFont | null;
  transformState: TransformState;
}) {
  "use no memo";
  const [renders, setRenders] = React.useState(0);

  return (
    <>
      <Text style={styles.heading}>Date domain and tick values</Text>
      <Text>
        domain.x and xAxis.tickValues given as Dates: the axis spans Feb 27 to
        Mar 24 with ticks on Mar 1, 8, 15 and 22.
      </Text>
      <View testID="date-axis-inputs-chart" style={styles.chartFrame}>
        <CartesianChart
          data={DATE_ROWS}
          xKey="date"
          yKeys={["value"]}
          padding={CHART_PADDING}
          domain={{
            x: [
              new Date(Date.UTC(2026, 1, 27)),
              new Date(Date.UTC(2026, 2, 24)),
            ],
          }}
          xAxis={{
            font,
            scale: "utc",
            tickValues: [1, 8, 15, 22].map(
              (day) => new Date(Date.UTC(2026, 2, day)),
            ),
          }}
          yAxis={[{ font }]}
        >
          {({ points }) => (
            <Line points={points.value} color="#2563eb" strokeWidth={2} />
          )}
        </CartesianChart>
      </View>

      <Text style={styles.heading}>Date viewport and pan bounds</Text>
      <Text>
        viewport.x opens on Mar 5 to Mar 12 and transformConfig.panBounds.x
        keeps panning inside Mar 1 to Mar 21, both given as Dates. Re-render
        keeps the window (renders: {renders}).
      </Text>
      <Button
        testID="date-axis-rerender"
        title="Re-render"
        onPress={() => setRenders((count) => count + 1)}
      />
      <View testID="date-axis-viewport-chart" style={styles.chartFrame}>
        <CartesianChart
          data={DATE_ROWS}
          xKey="date"
          yKeys={["value"]}
          padding={CHART_PADDING}
          viewport={{
            x: [
              new Date(Date.UTC(2026, 2, 5)),
              new Date(Date.UTC(2026, 2, 12)),
            ],
          }}
          transformState={transformState}
          transformConfig={{
            pan: { enabled: true, dimensions: "x" },
            pinch: { enabled: true, dimensions: "x" },
            panBounds: {
              x: [
                new Date(Date.UTC(2026, 2, 1)),
                new Date(Date.UTC(2026, 2, 21)),
              ],
            },
          }}
          xAxis={{ font, tickCount: 4, scale: "utc", enableRescaling: true }}
          yAxis={[{ font }]}
        >
          {({ points }) => (
            <>
              <Line points={points.value} color="#2563eb" strokeWidth={2} />
              <Scatter points={points.value} radius={3} color="#2563eb" />
            </>
          )}
        </CartesianChart>
      </View>
    </>
  );
}

function PressReadout({
  state,
  testID,
}: {
  state: PressState;
  testID: string;
}) {
  const [readout, setReadout] = React.useState<{
    active: boolean;
    x: number | string;
  }>({ active: false, x: 0 });

  useAnimatedReaction(
    () => ({ active: state.isActive.value, x: state.x.value.value }),
    (next) => {
      // Anything but a number is shown as text, so a wrong type is visible.
      const x = typeof next.x === "number" ? next.x : `raw ${String(next.x)}`;
      runOnJS(setReadout)({ active: next.active, x });
    },
  );

  return (
    <Text testID={testID} style={styles.readout}>
      {readout.active
        ? `Pressed: ${typeof readout.x === "number" ? formatUtcDay(readout.x) : readout.x}`
        : "Pressed: none"}
    </Text>
  );
}

const CHART_PADDING = { left: 8, right: 16, top: 16, bottom: 8 };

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
  readout: {
    fontSize: 15,
    fontVariant: ["tabular-nums"],
  },
  chartFrame: {
    height: 240,
  },
});
