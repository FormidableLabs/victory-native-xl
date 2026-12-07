import * as React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { type SkFont, useFont } from "react-native-skia";
import { runOnJS, useAnimatedReaction } from "react-native-reanimated";
import {
  scaleIdentity,
  scaleLog,
  scalePow,
  scaleSqrt,
  scaleSymlog,
} from "d3-scale";
import {
  CartesianChart,
  type ChartBounds,
  type ChartPressState,
  type ChartScale,
  HorizontalStackedBar,
  Line,
  Scatter,
  StackedBar,
  useChartPressState,
  useChartTransformState,
} from "victory-native";
import { Button } from "../components/Button";
import { InfoCard } from "../components/InfoCard";
import { Text } from "../components/Text";
import { appColors } from "../consts/colors";
import inter from "../assets/inter-medium.ttf";

// y = x², 0..100: a straight line on a sqrt (pow 0.5) y axis.
const SQUARES = Array.from({ length: 11 }, (_, x) => ({ x, y: x * x }));

// Symmetric around 0 across four decades.
const SYMLOG_VALUES = [-1000, -300, -100, -30, -10, -3, 0, 3, 10, 30, 100, 300];
const SYMLOG_DATA = [...SYMLOG_VALUES, 1000].map((y, x) => ({ x, y }));

// y = 2^x: a straight line on a log y axis of any base.
const POWERS_OF_TWO = Array.from({ length: 11 }, (_, x) => ({
  x,
  y: 2 ** x,
}));

const LOG_DOMAIN: [number, number] = [1, 1024];

// Segments end at 10, 40 and 100 in every category.
const STACK_DATA = ["A", "B", "C"].map((cat) => ({
  cat,
  s1: 10,
  s2: 30,
  s3: 60,
}));
const STACK_COLORS = ["#2563eb", "#f59e0b", "#10b981"];

// The press target: category B at value 30, in the upper middle segment
// (10..40). A linear inverse would read about 55, the top segment.
const TARGET_CATEGORY = 1;
const TARGET_VALUE = 30;
const TARGET_SIZE = 12;

// Linear y (0..100) on the left, z = x² on a sqrt axis on the right.
const DUAL_DATA = Array.from({ length: 11 }, (_, x) => ({
  x,
  y: x * 10,
  z: x * x,
}));

const PADDING = { top: 24, bottom: 24 };

type StackPressState = ChartPressState<{
  x: string;
  y: { s1: number; s2: number; s3: number };
}>;

export default function CustomScalesScreen() {
  const font = useFont(inter, 12);
  const [exponent, setExponent] = React.useState<0.5 | 2>(0.5);
  const [dualTickValues, setDualTickValues] = React.useState(false);

  return (
    <SafeAreaView style={styles.safeView}>
      <ScrollView contentContainerStyle={styles.content}>
        <InfoCard>
          Debug fixture for custom scale factories (`scale: () =&gt; …`). Each
          section names what it should show.
        </InfoCard>

        <Text style={styles.heading}>sqrt y</Text>
        <Text>
          y = x² on `() =&gt; scaleSqrt()`: a straight line; the top of the axis
          is compressed (0, 25 and 100 are evenly spaced).
        </Text>
        <View testID="custom-scales-sqrt-chart" style={styles.chartFrame}>
          <CartesianChart
            data={SQUARES}
            xKey="x"
            yKeys={["y"]}
            padding={CHART_PADDING}
            xAxis={{ font }}
            yAxis={[{ font, scale: () => scaleSqrt() }]}
          >
            {({ points }) => <LineWithDots points={points.y} />}
          </CartesianChart>
        </View>

        <Text style={styles.heading}>symlog y across 0</Text>
        <Text>
          `() =&gt; scaleSymlog().constant(10)` over −1000..1000: symmetric
          around 0, each decade about as tall as the next.
        </Text>
        <View testID="custom-scales-symlog-chart" style={styles.chartFrame}>
          <CartesianChart
            data={SYMLOG_DATA}
            xKey="x"
            yKeys={["y"]}
            padding={CHART_PADDING}
            // A label on the bottom domain end is hidden; pad it inside.
            domainPadding={{ top: 12, bottom: 12 }}
            xAxis={{ font, tickCount: 0 }}
            yAxis={[
              {
                font,
                scale: () => scaleSymlog().constant(10),
                tickValues: [-1000, -100, -10, 0, 10, 100, 1000],
                tickCount: 7,
              },
            ]}
          >
            {({ points }) => <LineWithDots points={points.y} />}
          </CartesianChart>
        </View>

        <Text style={styles.heading}>pow exponent</Text>
        <Text>
          y = x² on `scalePow().exponent(…)`: 0.5 draws a straight line, 2 bends
          it hard toward the bottom.
        </Text>
        <View style={styles.controls}>
          {([0.5, 2] as const).map((value) => (
            <Button
              key={value}
              testID={`custom-scales-pow-${value}`}
              title={`Exponent ${value}`}
              onPress={() => setExponent(value)}
              style={value === exponent ? styles.activeButton : undefined}
            />
          ))}
        </View>
        <Text testID="custom-scales-pow-label">{`Exponent: ${exponent}`}</Text>
        <View testID="custom-scales-pow-chart" style={styles.chartFrame}>
          <CartesianChart
            data={SQUARES}
            xKey="x"
            yKeys={["y"]}
            padding={CHART_PADDING}
            xAxis={{ font }}
            yAxis={[{ font, scale: () => scalePow().exponent(exponent) }]}
          >
            {({ points }) => <LineWithDots points={points.y} />}
          </CartesianChart>
        </View>

        <LogBaseSection font={font} />

        <Text style={styles.heading}>Stacked bars on sqrt y</Text>
        <Text>
          Segments end at 10, 40 and 100. Pressing a segment reports its
          `yIndex` (0 bottom, 1 middle, 2 top).
        </Text>
        <StackedSection font={font} />

        <Text style={styles.heading}>Horizontal stacked bars, sqrt x</Text>
        <Text>
          The value axis is `xAxis.scale: () =&gt; scaleSqrt()`. Pressing a
          segment reports its `yIndex` (0 left, 1 middle, 2 right).
        </Text>
        <HorizontalStackedSection font={font} />

        <Text style={styles.heading}>Two y axes: linear left, sqrt right</Text>
        <Text>
          y = 10x (wide blue, left) and z = x² (orange, right) draw one line:
          sqrt undoes the square. Without `tickValues` the right axis draws the
          left axis&apos;s ticks through its sqrt scale, so its labels are not
          round; with them they are.
        </Text>
        <Button
          testID="custom-scales-dual-tick-values"
          title={
            dualTickValues ? "Right tickValues: on" : "Right tickValues: off"
          }
          onPress={() => setDualTickValues((value) => !value)}
        />
        <View testID="custom-scales-dual-chart" style={styles.chartFrame}>
          <CartesianChart
            data={DUAL_DATA}
            xKey="x"
            yKeys={["y", "z"]}
            padding={CHART_PADDING}
            xAxis={{ font }}
            yAxis={[
              { yKeys: ["y"], font },
              {
                yKeys: ["z"],
                font,
                axisSide: "right",
                scale: () => scaleSqrt(),
                tickValues: dualTickValues ? [0, 25, 50, 75, 100] : undefined,
              },
            ]}
          >
            {({ points }) => (
              <>
                <Line points={points.y} color="#93c5fd" strokeWidth={8} />
                <Line points={points.z} color="#f59e0b" strokeWidth={2} />
              </>
            )}
          </CartesianChart>
        </View>

        <PanZoomSection font={font} />

        <Text style={styles.heading}>viewport.y on sqrt y</Text>
        <Text>
          `viewport: {"{ y: [10, 50] }"}`: 10 and 50 sit on the bottom and top
          plot edges.
        </Text>
        <View testID="custom-scales-viewport-chart" style={styles.chartFrame}>
          <CartesianChart
            data={SQUARES}
            xKey="x"
            yKeys={["y"]}
            padding={CHART_PADDING}
            viewport={{ y: [10, 50] }}
            xAxis={{ font }}
            yAxis={[
              { font, scale: () => scaleSqrt(), tickValues: [10, 20, 30, 50] },
            ]}
            frame={{ lineColor: "#a78bfa", lineWidth: 1 }}
          >
            {({ points }) => <LineWithDots points={points.y} />}
          </CartesianChart>
        </View>

        <PaddingSection font={font} />

        <Text style={styles.heading}>Invalid factory</Text>
        <Text>
          `() =&gt; scaleIdentity()` fails validation: the axis renders linear
          (labels evenly spaced; the y = x² line curves) and a development
          warning names `yAxis[0].scale`.
        </Text>
        <View testID="custom-scales-invalid-chart" style={styles.chartFrame}>
          <CartesianChart
            data={SQUARES}
            xKey="x"
            yKeys={["y"]}
            padding={CHART_PADDING}
            xAxis={{ font }}
            yAxis={[{ font, scale: () => scaleIdentity() }]}
          >
            {({ points }) => <LineWithDots points={points.y} />}
          </CartesianChart>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function LineWithDots({
  points,
}: {
  points: Parameters<typeof Line>[0]["points"];
}) {
  return (
    <>
      <Line points={points} color="#2563eb" strokeWidth={2} />
      <Scatter points={points} color="#2563eb" radius={3} />
    </>
  );
}

/** `() => scaleLog().base(2)` next to the `"log"` preset. */
function LogBaseSection({ font }: { font: SkFont | null }) {
  const [factoryScale, setFactoryScale] = React.useState<ChartScale>();
  const [presetScale, setPresetScale] = React.useState<ChartScale>();
  const difference =
    factoryScale && presetScale
      ? Math.max(
          ...POWERS_OF_TWO.map(({ y }) =>
            Math.abs(factoryScale(y) - presetScale(y)),
          ),
        )
      : null;

  return (
    <>
      <Text style={styles.heading}>Log base 2 vs the log preset</Text>
      <Text>
        y = 2^x over the domain [1, 1024] on `() =&gt; scaleLog().base(2)`
        (left) and `scale: &quot;log&quot;` (right): the same positions; only
        the ticks differ. A user domain is never niced; a data-derived one is
        niced in each scale&apos;s own base, so it would differ.
      </Text>
      <Text testID="custom-scales-log2-diff" style={styles.readout}>
        {difference === null
          ? "Max position difference: –"
          : `Max position difference: ${difference.toFixed(3)}px`}
      </Text>
      <View style={styles.row}>
        <View testID="custom-scales-log2-chart" style={styles.halfChart}>
          <CartesianChart
            data={POWERS_OF_TWO}
            xKey="x"
            yKeys={["y"]}
            padding={CHART_PADDING}
            xAxis={{ font, tickCount: 0 }}
            domain={{ y: LOG_DOMAIN }}
            yAxis={[{ font, scale: () => scaleLog().base(2) }]}
            onScaleChange={(_, yScale) => setFactoryScale(() => yScale)}
          >
            {({ points }) => <LineWithDots points={points.y} />}
          </CartesianChart>
        </View>
        <View testID="custom-scales-log-preset-chart" style={styles.halfChart}>
          <CartesianChart
            data={POWERS_OF_TWO}
            xKey="x"
            yKeys={["y"]}
            padding={CHART_PADDING}
            xAxis={{ font, tickCount: 0 }}
            domain={{ y: LOG_DOMAIN }}
            // d3's log ticks subdivide each decade below this count.
            yAxis={[{ font, scale: "log", tickCount: 3 }]}
            onScaleChange={(_, yScale) => setPresetScale(() => yScale)}
          >
            {({ points }) => <LineWithDots points={points.y} />}
          </CartesianChart>
        </View>
      </View>
    </>
  );
}

function StackedSection({ font }: { font: SkFont | null }) {
  const press = useChartPressState({ x: "A", y: { s1: 0, s2: 0, s3: 0 } });
  const [target, setTarget] = React.useState<{ x: number; y: number }>();
  return (
    <>
      <YIndexReadout
        state={press.state}
        testID="custom-scales-stacked-yindex"
      />
      <View testID="custom-scales-stacked-chart" style={styles.chartFrame}>
        <CartesianChart
          data={STACK_DATA}
          xKey="cat"
          yKeys={["s1", "s2", "s3"]}
          padding={CHART_PADDING}
          domain={{ y: [0, 100] }}
          domainPadding={{ left: 50, right: 50 }}
          chartPressState={press.state}
          // A press starts after a hold, so a swipe over the chart scrolls.
          chartPressConfig={{ pan: { activateAfterLongPress: 100 } }}
          onScaleChange={(xScale, yScale) =>
            setTarget({
              x: xScale(TARGET_CATEGORY),
              y: yScale(TARGET_VALUE),
            })
          }
          xAxis={{ font }}
          yAxis={[
            {
              font,
              scale: () => scaleSqrt(),
              tickValues: [0, 10, 40, 100],
            },
          ]}
        >
          {({ points, chartBounds }) => (
            <StackedBar
              innerPadding={0.4}
              chartBounds={chartBounds}
              points={[points.s1, points.s2, points.s3]}
              colors={STACK_COLORS}
            />
          )}
        </CartesianChart>
        {target && (
          <PressTarget testID="custom-scales-stacked-target" {...target} />
        )}
      </View>
    </>
  );
}

function HorizontalStackedSection({ font }: { font: SkFont | null }) {
  const press = useChartPressState({ x: "A", y: { s1: 0, s2: 0, s3: 0 } });
  const [target, setTarget] = React.useState<{ x: number; y: number }>();
  return (
    <>
      <YIndexReadout
        state={press.state}
        testID="custom-scales-hstacked-yindex"
      />
      <View testID="custom-scales-hstacked-chart" style={styles.chartFrame}>
        <CartesianChart
          orientation="horizontal"
          data={STACK_DATA}
          xKey="cat"
          yKeys={["s1", "s2", "s3"]}
          padding={CHART_PADDING}
          domain={{ x: [0, 100] }}
          domainPadding={{ top: 30, bottom: 30 }}
          chartPressState={press.state}
          chartPressConfig={{ pan: { activateAfterLongPress: 100 } }}
          // On a horizontal chart the x scale is the value axis.
          onScaleChange={(xScale, yScale) =>
            setTarget({
              x: xScale(TARGET_VALUE),
              y: yScale(TARGET_CATEGORY),
            })
          }
          xAxis={{
            font,
            scale: () => scaleSqrt(),
            tickValues: [0, 10, 40, 100],
          }}
          yAxis={[{ font, yKeys: ["s1", "s2", "s3"] }]}
        >
          {({ points, chartBounds }) => (
            <HorizontalStackedBar
              innerPadding={0.4}
              chartBounds={chartBounds}
              points={[points.s1, points.s2, points.s3]}
              colors={STACK_COLORS}
            />
          )}
        </CartesianChart>
        {target && (
          <PressTarget testID="custom-scales-hstacked-target" {...target} />
        )}
      </View>
    </>
  );
}

/** A marker over the point to press, for e2e tests (it takes no touches). */
function PressTarget({
  testID,
  x,
  y,
}: {
  testID: string;
  x: number;
  y: number;
}) {
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={testID}
      pointerEvents="none"
      style={[
        styles.target,
        { left: x - TARGET_SIZE / 2, top: y - TARGET_SIZE / 2 },
      ]}
    />
  );
}

/** The last press's `yIndex`, kept after the press ends. */
function YIndexReadout({
  state,
  testID,
}: {
  state: StackPressState;
  testID: string;
}) {
  const [yIndex, setYIndex] = React.useState<number | null>(null);
  useAnimatedReaction(
    () => (state.isActive.value ? state.yIndex.value : null),
    (next) => {
      if (next !== null) runOnJS(setYIndex)(next);
    },
  );
  return (
    <Text testID={testID} style={styles.readout}>
      {yIndex === null
        ? "Last press yIndex: none"
        : `Last press yIndex: ${yIndex}`}
    </Text>
  );
}

/** Pan and zoom on a sqrt y axis, counting onScaleChange calls. */
function PanZoomSection({ font }: { font: SkFont | null }) {
  // Consumers pass a new `onScaleChange` each render; keep the compiler
  // from memoizing it so the counter shows what they would see.
  "use no memo";
  const { state } = useChartTransformState();
  const [calls, setCalls] = React.useState(0);
  return (
    <>
      <Text style={styles.heading}>Pan and zoom on sqrt y</Text>
      <Text>
        Pinch and pan: labels stay on their ticks. The `onScaleChange` count
        rises while the chart moves and stays put at rest.
      </Text>
      <Text testID="custom-scales-scale-change-count" style={styles.readout}>
        {`onScaleChange calls: ${calls}`}
      </Text>
      <View testID="custom-scales-pan-zoom-chart" style={styles.chartFrame}>
        <CartesianChart
          data={SQUARES}
          xKey="x"
          yKeys={["y"]}
          padding={CHART_PADDING}
          transformState={state}
          xAxis={{ font, enableRescaling: true }}
          yAxis={[{ font, enableRescaling: true, scale: () => scaleSqrt() }]}
          onScaleChange={() => setCalls((count) => count + 1)}
        >
          {({ points }) => <LineWithDots points={points.y} />}
        </CartesianChart>
      </View>
    </>
  );
}

/** Pixel distance from the plot edges to the first and last data point. */
function PaddingSection({ font }: { font: SkFont | null }) {
  const [yScale, setYScale] = React.useState<ChartScale>();
  const [bounds, setBounds] = React.useState<ChartBounds>();
  const gaps =
    yScale && bounds
      ? {
          top: yScale(100) - bounds.top,
          bottom: bounds.bottom - yScale(0),
        }
      : null;

  return (
    <>
      <Text style={styles.heading}>domainPadding on sqrt y</Text>
      <Text>
        `domainPadding: {"{ top: 24, bottom: 24 }"}`: the highest and lowest
        points sit 24px inside the plot edges.
      </Text>
      <Text testID="custom-scales-padding-readout" style={styles.readout}>
        {gaps
          ? `Top gap: ${gaps.top.toFixed(1)}px · Bottom gap: ${gaps.bottom.toFixed(1)}px`
          : "Top gap: – · Bottom gap: –"}
      </Text>
      <View testID="custom-scales-padding-chart" style={styles.chartFrame}>
        <CartesianChart
          data={SQUARES}
          xKey="x"
          yKeys={["y"]}
          padding={CHART_PADDING}
          domainPadding={PADDING}
          xAxis={{ font }}
          yAxis={[{ font, scale: () => scaleSqrt() }]}
          onScaleChange={(_, scale) => setYScale(() => scale)}
          onChartBoundsChange={setBounds}
          frame={{ lineColor: "#a78bfa", lineWidth: 1 }}
        >
          {({ points }) => <LineWithDots points={points.y} />}
        </CartesianChart>
      </View>
    </>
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
    gap: 12,
  },
  heading: {
    fontSize: 17,
    fontWeight: "600",
    marginTop: 8,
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
  readout: {
    fontSize: 15,
    fontVariant: ["tabular-nums"],
  },
  chartFrame: {
    height: 240,
  },
  row: {
    flexDirection: "row",
    gap: 8,
  },
  halfChart: {
    flex: 1,
    height: 240,
  },
  target: {
    position: "absolute",
    width: TARGET_SIZE,
    height: TARGET_SIZE,
    borderRadius: TARGET_SIZE / 2,
    borderWidth: 2,
    borderColor: "#f97316",
  },
});
