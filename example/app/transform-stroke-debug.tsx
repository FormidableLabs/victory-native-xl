import * as React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFont } from "react-native-skia";
import {
  Area,
  AreaRange,
  Bar,
  BarGroup,
  Candlestick,
  CartesianChart,
  getTransformComponents,
  HorizontalBar,
  HorizontalBarGroup,
  HorizontalStackedBar,
  Line,
  Scatter,
  setScale,
  setTranslate,
  StackedArea,
  StackedBar,
  type CartesianChartRenderArg,
  useCartesianTransformContext,
  useChartTransformState,
} from "victory-native";
import { InfoCard } from "example/components/InfoCard";
import { Button } from "../components/Button";
import { appColors } from "../consts/colors";
import inter from "../assets/inter-medium.ttf";
import { itemAt } from "../utils/arrays";

const DATA = Array.from({ length: 24 }, (_, i) => {
  const value = 30 + Math.sin(i / 2) * 8 + i * 0.8;
  const open = 40 + Math.sin(i / 3) * 10;
  const close = open + Math.cos(i * 1.7) * 6;
  return {
    x: i,
    normal: value,
    compensated: value + 16,
    low: Math.min(open, close) - 4,
    high: Math.max(open, close) + 4,
    open,
    close,
  };
});

type Datum = (typeof DATA)[number];
type YKey = "normal" | "compensated" | "low" | "high" | "open" | "close";
type Points = CartesianChartRenderArg<Datum, YKey>["points"];

// Each set of marks that transformConfig.geometry "fixed" covers (#510,
// #540). Under "fixed" strokes, point radii, corner radii and bar labels
// keep their screen size while the marks follow pan and zoom.
const MARK_SETS = [
  "lines",
  "areas",
  "points",
  "bars",
  "groups",
  "stacked",
  "candles",
  "h-bars",
  "h-groups",
  "h-stacked",
] as const;
type MarkSet = (typeof MARK_SETS)[number];

const CORNERS = { topLeft: 6, topRight: 6 };
const HORIZONTAL_CORNERS = { topRight: 6, bottomRight: 6 };
const formatLabel = (value: unknown) => String(Math.round(Number(value)));

const BASE_STROKE_WIDTH = 8;
const MIN_SCALE = 0.001;

export default function TransformStrokeDebugScreen() {
  const font = useFont(inter, 12);
  const { state } = useChartTransformState();
  const [fixed, setFixed] = React.useState(false);
  const [markSet, setMarkSet] = React.useState<MarkSet>("lines");
  const horizontal = markSet.startsWith("h-");

  const zoomBy = (factor: number) => {
    const { scaleX } = getTransformComponents(state.matrix.value);
    state.matrix.value = setScale(state.matrix.value, scaleX * factor);
  };

  return (
    <SafeAreaView style={styles.safeView}>
      <ScrollView contentContainerStyle={styles.content}>
        <InfoCard>
          Issue #540 fixture. With geometry &quot;scale&quot; the gray
          line&apos;s 8 px stroke grows with the zoom; the blue line divides
          strokeWidth by the transform&apos;s kx, which only holds under a
          uniform zoom and thins the line under &quot;fixed&quot;. With geometry
          &quot;fixed&quot; every mark keeps its stroke, point size, corner
          radii and labels in screen pixels.
        </InfoCard>

        <View style={styles.chartFrame}>
          <CartesianChart
            key={horizontal ? "horizontal" : "vertical"}
            data={DATA}
            xKey="x"
            yKeys={["normal", "compensated", "low", "high", "open", "close"]}
            orientation={horizontal ? "horizontal" : "vertical"}
            domain={
              markSet === "stacked"
                ? { y: [0, 100] }
                : markSet === "h-stacked"
                  ? { x: [0, 100] }
                  : horizontal
                    ? { x: [0, 70] }
                    : markSet === "bars" || markSet === "groups"
                      ? { y: [0, 70] }
                      : undefined
            }
            padding={{ left: 8, right: 8, top: 24, bottom: 32 }}
            domainPadding={
              markSet === "lines" || markSet === "areas" || markSet === "points"
                ? undefined
                : 20
            }
            xAxis={{ font, tickCount: 5 }}
            yAxis={[{ font, tickCount: 4 }]}
            transformState={state}
            transformConfig={{
              geometry: fixed ? "fixed" : "scale",
              pan: { enabled: true, dimensions: horizontal ? "y" : "x" },
              pinch: { enabled: true },
            }}
          >
            {({ points, chartBounds }) => {
              switch (markSet) {
                case "lines":
                  return <StrokeComparison points={points} />;
                case "areas":
                  return (
                    <>
                      <StackedArea
                        points={[points.low, points.open]}
                        y0={chartBounds.bottom}
                        colors={["#bfdbfe", "#93c5fd"]}
                      />
                      <AreaRange
                        upperPoints={points.compensated}
                        lowerPoints={points.normal}
                        color="#f97316"
                        opacity={0.3}
                      />
                      <Area
                        points={points.high}
                        y0={chartBounds.bottom}
                        color="#16a34a"
                        opacity={0.15}
                      />
                      <Line
                        points={points.high}
                        color="#16a34a"
                        strokeWidth={4}
                      />
                    </>
                  );
                case "points":
                  return (
                    <>
                      <Scatter points={points.low} radius={6} color="#2563eb" />
                      <Scatter
                        points={points.normal}
                        radius={5}
                        shape="square"
                        color="#dc2626"
                      />
                      <Scatter
                        points={points.compensated}
                        radius={7}
                        shape="star"
                        color="#ca8a04"
                      />
                    </>
                  );
                case "bars":
                  return (
                    <Bar
                      points={points.high}
                      chartBounds={chartBounds}
                      innerPadding={0.4}
                      color="#16a34a"
                      roundedCorners={CORNERS}
                      labels={{
                        position: "top",
                        font,
                        color: "#166534",
                        formatLabel,
                      }}
                    />
                  );
                case "groups":
                  return (
                    <BarGroup
                      chartBounds={chartBounds}
                      betweenGroupPadding={0.3}
                      withinGroupPadding={0.1}
                      roundedCorners={CORNERS}
                    >
                      <BarGroup.Bar points={points.low} color="#93c5fd" />
                      <BarGroup.Bar points={points.normal} color="#2563eb" />
                    </BarGroup>
                  );
                case "stacked":
                  return (
                    <StackedBar
                      chartBounds={chartBounds}
                      innerPadding={0.4}
                      points={[points.open, points.close]}
                      colors={["#f97316", "#7c2d12"]}
                      barOptions={({ isTop }) => ({
                        roundedCorners: isTop ? CORNERS : undefined,
                      })}
                    />
                  );
                case "candles":
                  return (
                    <Candlestick
                      openPoints={points.open}
                      highPoints={points.high}
                      lowPoints={points.low}
                      closePoints={points.close}
                      chartBounds={chartBounds}
                      candleRatio={0.6}
                      wickStrokeWidth={2}
                    />
                  );
                case "h-bars":
                  return (
                    <HorizontalBar
                      points={points.high}
                      chartBounds={chartBounds}
                      innerPadding={0.4}
                      color="#16a34a"
                      roundedCorners={HORIZONTAL_CORNERS}
                      labels={{
                        position: "right",
                        font,
                        color: "#166534",
                        formatLabel,
                      }}
                    />
                  );
                case "h-groups":
                  return (
                    <HorizontalBarGroup
                      chartBounds={chartBounds}
                      betweenGroupPadding={0.3}
                      withinGroupPadding={0.1}
                      roundedCorners={HORIZONTAL_CORNERS}
                    >
                      <HorizontalBarGroup.Bar
                        points={points.low}
                        color="#93c5fd"
                      />
                      <HorizontalBarGroup.Bar
                        points={points.normal}
                        color="#2563eb"
                      />
                    </HorizontalBarGroup>
                  );
                case "h-stacked":
                  return (
                    <HorizontalStackedBar
                      chartBounds={chartBounds}
                      innerPadding={0.4}
                      points={[points.open, points.close]}
                      colors={["#f97316", "#7c2d12"]}
                      barOptions={({ isEnd }) => ({
                        roundedCorners: isEnd ? HORIZONTAL_CORNERS : undefined,
                      })}
                    />
                  );
              }
            }}
          </CartesianChart>
        </View>

        <View style={styles.controls}>
          <Button
            testID="transform-stroke-geometry"
            title={`Geometry: ${fixed ? "fixed" : "scale"}`}
            style={styles.button}
            onPress={() => setFixed((current) => !current)}
          />
          <Button
            testID="transform-stroke-marks"
            title={`Marks: ${markSet}`}
            style={styles.button}
            onPress={() => {
              state.matrix.value = setTranslate(
                setScale(state.matrix.value, 1),
                0,
                0,
              );
              setMarkSet((current) =>
                itemAt(
                  MARK_SETS,
                  (MARK_SETS.indexOf(current) + 1) % MARK_SETS.length,
                ),
              );
            }}
          />
        </View>

        <View style={styles.controls}>
          <Button
            title="Zoom In"
            style={styles.button}
            onPress={() => zoomBy(1.5)}
          />
          <Button
            title="Zoom Out"
            style={styles.button}
            onPress={() => zoomBy(0.75)}
          />
          <Button
            title="Reset"
            style={styles.button}
            onPress={() => {
              state.matrix.value = setTranslate(
                setScale(state.matrix.value, 1),
                0,
                0,
              );
            }}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function StrokeComparison({ points }: { points: Points }) {
  const { kx } = useCartesianTransformContext();
  const strokeScale = Math.max(Math.abs(kx), MIN_SCALE);

  return (
    <>
      <Line
        points={points.normal}
        color="#94a3b8"
        strokeWidth={BASE_STROKE_WIDTH}
      />
      <Line
        points={points.compensated}
        color="#2563eb"
        strokeWidth={BASE_STROKE_WIDTH / strokeScale}
      />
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
    padding: 20,
    gap: 18,
  },
  chartFrame: {
    height: 320,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#94a3b8",
  },
  controls: {
    flexDirection: "row",
    gap: 10,
  },
  button: {
    flex: 1,
  },
});
