import * as React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { runOnJS, useAnimatedReaction } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFont } from "react-native-skia";
import {
  Bar,
  BarGroup,
  Candlestick,
  CartesianChart,
  type ChartBounds,
  type ChartPressState,
  HorizontalBar,
  useChartPressState,
  useChartTransformState,
} from "victory-native";
import { Button } from "../components/Button";
import { InfoCard } from "../components/InfoCard";
import { TestMarker } from "../components/TestMarker";
import { Text } from "../components/Text";
import { appColors } from "../consts/colors";
import inter from "../assets/inter-medium.ttf";

const COUNT_OPTIONS = [1, 2, 3, 7, 12, 15, 32] as const;
const LAYOUTS = ["point", "band"] as const;
const MAX_VISIBLE_BARS = 32;
const FIXED_BAR_WIDTH = 18;
// How far inside the plot the edge press markers sit, in px.
const EDGE_INSET = 6;

type Layout = (typeof LAYOUTS)[number];
type Font = ReturnType<typeof useFont>;

const makeData = (length: number) =>
  Array.from({ length }, (_, index) => {
    const value = 24 + ((index * 17) % 43);
    const next = 24 + (((index + 1) * 17) % 43);
    return {
      x: index + 1,
      value,
      other: 18 + ((index * 11) % 37),
      open: value,
      close: next,
      high: Math.max(value, next) + 6,
      low: Math.min(value, next) - 5,
    };
  });

type Datum = ReturnType<typeof makeData>[number];
type DomainPadding =
  | number
  | { left?: number; right?: number; top?: number; bottom?: number };

const CHART_PADDING = { left: 24, right: 12, top: 16, bottom: 28 };
const FRAME = { lineColor: "#a78bfa", lineWidth: StyleSheet.hairlineWidth };

export default function BarEdgeDebugScreen() {
  const font = useFont(inter, 12);
  const [count, setCount] = React.useState<(typeof COUNT_OPTIONS)[number]>(12);
  const [layout, setLayout] = React.useState<Layout>("point");
  const [transformOn, setTransformOn] = React.useState(false);
  const data = makeData(count);

  return (
    <SafeAreaView style={styles.safeView}>
      <ScrollView contentContainerStyle={styles.content}>
        <InfoCard>
          Edge bars (#546, #646, #679). In point layout (the default) the first
          and last bars are centred on the plot edges and cut in half. In band
          layout (categoryLayout=&quot;band&quot;) every value gets a band one
          step wide, so the edge bars are whole. barWidth and barCount still win
          over the band. The transform toggle adds pan and pinch on x, bounded
          to the data, to the press chart; with it on, press after a short hold.
        </InfoCard>

        <View style={styles.controls}>
          {LAYOUTS.map((option) => (
            <Button
              key={option}
              testID={`bar-edge-layout-${option}`}
              title={option === "point" ? "Point" : "Band"}
              onPress={() => setLayout(option)}
              style={layout === option ? styles.activeButton : undefined}
            />
          ))}
        </View>
        <View style={styles.controls}>
          {COUNT_OPTIONS.map((option) => (
            <Button
              key={option}
              testID={`bar-edge-count-${option}`}
              title={`${option}`}
              onPress={() => setCount(option)}
              style={count === option ? styles.activeButton : undefined}
            />
          ))}
        </View>
        <View style={styles.controls}>
          <Button
            testID="bar-edge-transform-toggle"
            title={transformOn ? "Transform: on" : "Transform: off"}
            onPress={() => setTransformOn((on) => !on)}
            style={transformOn ? styles.activeButton : undefined}
          />
        </View>
        <Text testID="bar-edge-state" style={styles.readout}>
          {`Layout: ${layout}, n = ${count}, transform ${transformOn ? "on" : "off"}`}
        </Text>

        <Text style={styles.heading}>Bar, No X Padding</Text>
        <PressBarCase
          font={font}
          data={data}
          layout={layout}
          transformOn={transformOn}
        />

        <Text style={styles.heading}>HorizontalBar</Text>
        <View style={styles.chartFrame} testID="bar-edge-horizontal-chart">
          <CartesianChart
            data={data}
            xKey="x"
            yKeys={["value"]}
            orientation="horizontal"
            categoryLayout={layout}
            padding={CHART_PADDING}
            domain={{ x: [0, 80] }}
            xAxis={{ font, tickCount: 3 }}
            yAxis={[{ font, tickCount: Math.min(6, data.length) }]}
            frame={FRAME}
          >
            {({ points, chartBounds }) => (
              <HorizontalBar
                points={points.value}
                chartBounds={chartBounds}
                color="#0891b2"
                innerPadding={0.25}
              />
            )}
          </CartesianChart>
        </View>

        <Text style={styles.heading}>BarGroup</Text>
        <View style={styles.chartFrame} testID="bar-edge-group-chart">
          <CartesianChart
            data={data}
            xKey="x"
            yKeys={["value", "other"]}
            categoryLayout={layout}
            padding={CHART_PADDING}
            domain={{ y: [0, 80] }}
            xAxis={{ font, tickCount: Math.min(5, data.length) }}
            yAxis={[{ font, tickCount: 3 }]}
            frame={FRAME}
          >
            {({ points, chartBounds }) => (
              <BarGroup chartBounds={chartBounds} betweenGroupPadding={0.25}>
                <BarGroup.Bar points={points.value} color="#2563eb" />
                <BarGroup.Bar points={points.other} color="#f97316" />
              </BarGroup>
            )}
          </CartesianChart>
        </View>

        <Text style={styles.heading}>Candlestick</Text>
        <View style={styles.chartFrame} testID="bar-edge-candle-chart">
          <CartesianChart
            data={data}
            xKey="x"
            yKeys={["open", "high", "low", "close"]}
            categoryLayout={layout}
            padding={CHART_PADDING}
            domain={{ y: [0, 80] }}
            xAxis={{ font, tickCount: Math.min(5, data.length) }}
            yAxis={[{ font, tickCount: 3 }]}
            frame={FRAME}
          >
            {({ points, chartBounds }) => (
              <Candlestick
                openPoints={points.open}
                highPoints={points.high}
                lowPoints={points.low}
                closePoints={points.close}
                chartBounds={chartBounds}
              />
            )}
          </CartesianChart>
        </View>

        <Text style={styles.heading}>Max Bar Count Width (#646)</Text>
        <BarCase
          font={font}
          data={data}
          layout={layout}
          barCount={MAX_VISIBLE_BARS}
          domainPadding={{ left: 50, right: 50, top: 16 }}
        />

        <Text style={styles.heading}>Fixed Bar Width (#646)</Text>
        <BarCase
          font={font}
          data={data}
          layout={layout}
          barWidth={FIXED_BAR_WIDTH}
          domainPadding={{ left: 24, right: 24, top: 16 }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

/**
 * The L7 chart: a press shows the pressed index while the finger is down.
 * With `transformOn`, one finger pans x and two pinch it, bounded to the
 * data, and the press starts after a short hold.
 */
function PressBarCase({
  font,
  data,
  layout,
  transformOn,
}: {
  font: Font;
  data: Datum[];
  layout: Layout;
  transformOn: boolean;
}) {
  const { state } = useChartPressState({ x: 0, y: { value: 0 } });
  const { state: transformState } = useChartTransformState();
  const [bounds, setBounds] = React.useState<ChartBounds | null>(null);
  const middleY = bounds ? (bounds.top + bounds.bottom) / 2 : 0;

  return (
    <>
      <View style={styles.chartFrame} testID="bar-edge-press-chart">
        <CartesianChart
          data={data}
          xKey="x"
          yKeys={["value"]}
          categoryLayout={layout}
          padding={CHART_PADDING}
          domain={{ y: [0, 80] }}
          chartPressState={state}
          chartPressConfig={
            transformOn ? { pan: { activateAfterLongPress: 200 } } : undefined
          }
          transformState={transformOn ? transformState : undefined}
          transformConfig={
            transformOn
              ? {
                  pan: { dimensions: "x", activeOffsetX: [-12, 12] },
                  pinch: { dimensions: "x" },
                  panBounds: { x: "data" },
                }
              : undefined
          }
          xAxis={{
            font,
            tickCount: Math.min(5, data.length),
            formatXLabel: (value) => `${value}`,
          }}
          yAxis={[{ font, tickCount: 3 }]}
          frame={FRAME}
          onChartBoundsChange={setBounds}
        >
          {({ points, chartBounds }) => (
            <Bar
              points={points.value}
              chartBounds={chartBounds}
              color="#2563eb"
              innerPadding={0.25}
            />
          )}
        </CartesianChart>
        {bounds && (
          <>
            <TestMarker
              id="bar-edge-press-left"
              x={bounds.left + EDGE_INSET}
              y={middleY}
            />
            <TestMarker
              id="bar-edge-press-right"
              x={bounds.right - EDGE_INSET}
              y={middleY}
            />
          </>
        )}
      </View>
      <PressReadout state={state} />
    </>
  );
}

function PressReadout({
  state,
}: {
  state: ChartPressState<{ x: number; y: { value: number } }>;
}) {
  const [readout, setReadout] = React.useState({ active: false, index: -1 });
  const [last, setLast] = React.useState(-1);

  useAnimatedReaction(
    () => ({ active: state.isActive.value, index: state.matchedIndex.value }),
    (next, previous) => {
      if (next.active === previous?.active && next.index === previous?.index) {
        return;
      }
      runOnJS(setReadout)(next);
      if (next.active && next.index >= 0) runOnJS(setLast)(next.index);
    },
  );

  return (
    <>
      <Text testID="bar-edge-press-index" style={styles.readout}>
        {readout.active ? `Pressed: index ${readout.index}` : "Pressed: none"}
      </Text>
      <Text testID="bar-edge-press-last" style={styles.readout}>
        {last >= 0 ? `Last pressed: index ${last}` : "Last pressed: none"}
      </Text>
    </>
  );
}

function BarCase({
  font,
  data,
  layout,
  domainPadding,
  barCount,
  barWidth,
}: {
  font: Font;
  data: Datum[];
  layout: Layout;
  domainPadding?: DomainPadding;
  barCount?: number;
  barWidth?: number;
}) {
  return (
    <View style={styles.chartFrame}>
      <CartesianChart
        data={data}
        xKey="x"
        yKeys={["value"]}
        categoryLayout={layout}
        padding={CHART_PADDING}
        domain={{ y: [0, 80] }}
        domainPadding={domainPadding}
        xAxis={{
          font,
          tickCount: Math.min(5, data.length),
          formatXLabel: (value) => `${value}`,
        }}
        yAxis={[{ font, tickCount: 3 }]}
        frame={FRAME}
      >
        {({ points, chartBounds }) => (
          <Bar
            points={points.value}
            chartBounds={chartBounds}
            color="#2563eb"
            innerPadding={0.25}
            barCount={barCount}
            barWidth={barWidth}
          />
        )}
      </CartesianChart>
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
    height: 260,
    borderColor: "#a78bfa",
    borderWidth: StyleSheet.hairlineWidth,
  },
});
