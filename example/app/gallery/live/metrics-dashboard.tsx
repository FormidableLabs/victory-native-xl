/**
 * Metrics dashboard: one service's CPU, memory, request rate and p95
 * latency, sampled once a second, as four live tiles over the last minute.
 *
 * Chart: dashboard of small live charts. APIs: Area, Bar, CartesianChart,
 * Line, useChartFollowState. One stream feeds every tile, and the tiles
 * share one follow state, so they scroll together on the UI thread; a new
 * sample slides in instead of jumping. Each tile is its own
 * `CartesianChart` with no axes and a fixed y domain, so a new sample never
 * rescales a tile. Tiles that share a follow state take no x
 * `domainPadding`, because they share one view.
 */
import * as React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  Area,
  Bar,
  CartesianChart,
  Line,
  useChartFollowState,
} from "victory-native";
import {
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import { createMetricsStream } from "../../../data/live/streams";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";
import { lastItem } from "../../../utils/arrays";

export const meta = {
  id: "live/metrics-dashboard",
  title: "Metrics dashboard",
  summary:
    "CPU, memory, requests and latency as four live tiles over the last minute.",
  section: "live",
  chartType: "dashboard",
  apis: ["Area", "Bar", "CartesianChart", "Line", "useChartFollowState"],
  features: ["streaming", "sliding-window", "small-multiples", "synced-charts"],
  themes: ["default", "apple", "material"],
  route: "/gallery/live/metrics-dashboard",
} as const satisfies GalleryMeta;

const RATE_MS = 1000;
const WINDOW = 60;
// The view runs a sample or two behind the newest one, so a few more
// samples than it shows keep its left edge filled.
const KEEP = WINDOW + 4;
const LATENCY_BUDGET = 200;
const REQUESTS_MAX = 1000;
const NO_GESTURES = { pan: { enabled: false }, pinch: { enabled: false } };

type Metrics = {
  tick: number;
  cpu: number;
  memory: number;
  requests: number;
  latency: number;
};

export default function MetricsDashboard() {
  const theme = useChartTheme();
  const { colors, type, space, radii, chart } = theme;
  const [stream] = React.useState(() => createMetricsStream(3401));
  const [data, setData] = React.useState<Metrics[]>(() =>
    Array.from({ length: KEEP }, () => stream.next()),
  );
  const [running, setRunning] = React.useState(true);
  // One minute of x, shared by the four tiles.
  const { state: follow } = useChartFollowState({ span: WINDOW });

  React.useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const sample = stream.next();
      setData((previous) => [...previous.slice(1 - KEEP), sample]);
    }, RATE_MS);
    return () => clearInterval(id);
  }, [running, stream]);

  const now = lastItem(data);
  const overBudget = now.latency > LATENCY_BUDGET;
  const [cpuColor, memoryColor, requestsColor, latencyColor] =
    chart.palette.categorical;

  const tile = (
    id: string,
    label: string,
    value: string,
    chartElement: React.ReactNode,
    valueColor = colors.text,
  ) => (
    <GalleryCard key={id} testID={`metrics-tile-${id}`} style={styles.tile}>
      <Text
        numberOfLines={1}
        style={[type.caption, { color: colors.textMuted }]}
      >
        {label}
      </Text>
      <Text style={[type.title, { color: valueColor }]}>{value}</Text>
      <View style={{ height: 64 }}>{chartElement}</View>
    </GalleryCard>
  );

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <View style={[styles.grid, { gap: space.m }]}>
        {tile(
          "cpu",
          "CPU",
          `${now.cpu.toFixed(1)}%`,
          <CartesianChart
            data={data}
            xKey="tick"
            yKeys={["cpu"]}
            domain={{ y: [0, 100] }}
            yAxis={[{ lineWidth: 0 }]}
            frame={{ lineWidth: 0 }}
            transformState={follow}
            transformConfig={NO_GESTURES}
          >
            {({ points, chartBounds }) => (
              <>
                <Area
                  points={points.cpu}
                  y0={chartBounds.bottom}
                  color={cpuColor}
                  opacity={chart.mark.areaOpacity}
                />
                <Line
                  points={points.cpu}
                  color={cpuColor}
                  strokeWidth={chart.mark.strokeWidth / 1.5}
                />
              </>
            )}
          </CartesianChart>,
        )}
        {tile(
          "memory",
          "Memory",
          `${now.memory.toFixed(1)}%`,
          <CartesianChart
            data={data}
            xKey="tick"
            yKeys={["memory"]}
            domain={{ y: [0, 100] }}
            yAxis={[{ lineWidth: 0 }]}
            frame={{ lineWidth: 0 }}
            transformState={follow}
            transformConfig={NO_GESTURES}
          >
            {({ points, chartBounds }) => (
              <Area
                points={points.memory}
                y0={chartBounds.bottom}
                color={memoryColor}
                opacity={0.6}
                curveType="step"
              />
            )}
          </CartesianChart>,
        )}
        {tile(
          "requests",
          "Requests",
          `${now.requests}/s`,
          <CartesianChart
            data={data}
            xKey="tick"
            yKeys={["requests"]}
            domain={{ y: [0, REQUESTS_MAX] }}
            yAxis={[{ lineWidth: 0 }]}
            frame={{ lineWidth: 0 }}
            transformState={follow}
            transformConfig={NO_GESTURES}
          >
            {({ points, chartBounds }) => (
              <Bar
                points={points.requests}
                chartBounds={chartBounds}
                color={requestsColor}
                innerPadding={0.25}
              />
            )}
          </CartesianChart>,
        )}
        {tile(
          "latency",
          "p95 latency",
          `${now.latency} ms`,
          <CartesianChart
            data={data}
            xKey="tick"
            yKeys={["latency"]}
            domain={{ y: [0, 400] }}
            yAxis={[{ lineWidth: 0 }]}
            frame={{ lineWidth: 0 }}
            transformState={follow}
            transformConfig={NO_GESTURES}
          >
            {({ points }) => (
              <Line
                points={points.latency}
                color={latencyColor}
                strokeWidth={chart.mark.strokeWidth / 1.5}
              />
            )}
          </CartesianChart>,
          overBudget ? colors.negative : colors.text,
        )}
      </View>
      <Pressable
        testID="metrics-dashboard-pause"
        accessibilityRole="button"
        onPress={() => setRunning((value) => !value)}
        style={[
          styles.button,
          {
            borderRadius: radii.control,
            borderColor: colors.accent,
            paddingHorizontal: space.m,
            paddingVertical: space.s,
          },
        ]}
      >
        <Text style={[type.caption, { color: colors.accent }]}>
          {running ? "Pause" : "Resume"}
        </Text>
      </Pressable>
    </GalleryScreen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap" },
  tile: { flexBasis: "45%", flexGrow: 1 },
  button: { borderWidth: 1, alignSelf: "flex-start" },
});
