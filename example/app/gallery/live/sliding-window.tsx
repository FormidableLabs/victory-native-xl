/**
 * Sliding window: a sensor signal arrives ten times a second. The view
 * shows the newest 12 seconds and scrolls with the stream. Pan back into
 * the last minute of history; the view stops following until you tap
 * "Back to live". Pause stops the stream.
 *
 * Chart: streaming line. APIs: CartesianChart, Line, useChartFollowState.
 * Follow mode moves the view on the UI thread on every frame, so new
 * samples scroll in instead of jumping a tick. A pan pauses it;
 * `panBounds: { x: "data" }` stops a pan at the oldest and newest sample.
 */
import * as React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useDerivedValue } from "react-native-reanimated";
import { DashPathEffect, useFont } from "react-native-skia";
import { CartesianChart, Line, useChartFollowState } from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import { useMotionProbe } from "../../../components/MotionProbe";
import { createSignalStream } from "../../../data/live/streams";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";
import { lastItem } from "../../../utils/arrays";

export const meta = {
  id: "live/sliding-window",
  title: "Sliding window",
  summary:
    "A 10 Hz signal in a 12-second window that follows the newest sample; pan back into history.",
  section: "live",
  chartType: "line",
  apis: ["CartesianChart", "Line", "useChartFollowState"],
  features: ["streaming", "sliding-window", "pan-zoom"],
  themes: ["default", "apple", "material"],
  route: "/gallery/live/sliding-window",
} as const satisfies GalleryMeta;

const RATE_MS = 100;
const WINDOW = 120;
const HISTORY = 600;

type Sample = { tick: number; value: number };

export default function SlidingWindow() {
  const { colors, type, space, radii, chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  const {
    state: transform,
    isFollowing,
    resume,
  } = useChartFollowState({ span: WINDOW });
  const [stream] = React.useState(() => createSignalStream(3101));
  const [data, setData] = React.useState<Sample[]>(() =>
    Array.from({ length: WINDOW }, () => stream.next()),
  );
  const [running, setRunning] = React.useState(true);

  // A paused view keeps three minutes, so the history it shows stays put.
  const keep = isFollowing ? HISTORY : HISTORY * 3;
  React.useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const sample = stream.next();
      setData((previous) => [...previous.slice(1 - keep), sample]);
    }, RATE_MS);
    return () => clearInterval(id);
  }, [running, stream, keep]);

  const latest = lastItem(data).tick;
  // The perf lab samples the view's right edge on the UI thread.
  const edge = useDerivedValue(() => transform.window.value.x[1]);
  useMotionProbe(edge);

  const lineColor = chart.palette.categorical[0];
  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;

  const button = (
    testID: string,
    label: string,
    onPress: () => void,
    primary: boolean,
  ) => (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={[
        styles.button,
        {
          borderRadius: radii.control,
          borderColor: colors.accent,
          backgroundColor: primary ? colors.accent : "transparent",
          paddingHorizontal: space.m,
          paddingVertical: space.s,
        },
      ]}
    >
      <Text
        style={[
          type.caption,
          { color: primary ? colors.onAccent : colors.accent },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {isFollowing ? "Live" : "History, not following"}
        </Text>
        <Text
          testID="sliding-window-callout"
          style={[type.display, { color: colors.text }]}
        >
          {lastItem(data).value.toFixed(1)}
        </Text>
        <View style={{ height: 240 }}>
          <CartesianChart
            data={data}
            xKey="tick"
            yKeys={["value"]}
            domain={{ y: [0, 100] }}
            transformState={transform}
            transformConfig={{
              pan: { dimensions: "x" },
              pinch: { enabled: false },
              panBounds: { x: "data" },
            }}
            xAxis={{
              font,
              tickCount: 4,
              enableRescaling: true,
              formatXLabel: (tick) =>
                `${Math.round((tick - latest) / 10) || 0}s`,
              labelColor: chart.axis.labelColor,
              lineColor: chart.grid.color,
              lineWidth: chart.grid.vertical ? chart.grid.width : 0,
              linePathEffect: gridDash,
            }}
            yAxis={[
              {
                yKeys: ["value"],
                font,
                tickCount: 5,
                labelColor: chart.axis.labelColor,
                lineColor: chart.grid.color,
                lineWidth: chart.grid.width,
                linePathEffect: gridDash,
              },
            ]}
            frame={{
              lineColor: chart.frame.color,
              lineWidth: chart.frame.width,
            }}
          >
            {({ points }) => (
              <Line
                points={points.value}
                color={lineColor}
                strokeWidth={chart.mark.strokeWidth}
              />
            )}
          </CartesianChart>
        </View>
        <View style={[styles.row, { gap: space.s }]}>
          {button(
            "sliding-window-pause",
            running ? "Pause" : "Resume",
            () => setRunning((value) => !value),
            false,
          )}
          {isFollowing
            ? null
            : button("sliding-window-live", "Back to live", resume, true)}
        </View>
      </GalleryCard>
    </GalleryScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap" },
  button: { borderWidth: 1 },
});
