/**
 * Heart monitor: an ECG-style trace at 60 samples a second, drawn as a
 * sweep. The write position moves left to right over a fixed four-second
 * frame and overwrites the oldest trace, with a short gap ahead of it.
 *
 * Chart: streaming line drawn on the UI thread. APIs: CartesianChart,
 * buildLinePath.
 * Samples arrive in batches ten times a second. They go into a shared
 * buffer, and React never renders the chart for them: on every frame the
 * UI thread moves the sweep head one sample on (at 60 Hz) and builds the
 * trace with `buildLinePath`, a worklet, from the buffer and the chart's
 * bounds. The head runs about one and a half batches behind the newest
 * sample, so a late batch does not stop it. Only the heart rate text
 * renders in React, once per batch.
 */
import * as React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  runOnUI,
  type SharedValue,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
} from "react-native-reanimated";
import { Path } from "react-native-skia";
import {
  buildLinePath,
  CartesianChart,
  type ChartBounds,
  type PathPoint,
} from "victory-native";
import {
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import { useMotionProbe } from "../../../components/MotionProbe";
import { createHeartbeatStream } from "../../../data/live/streams";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";
import { lastItem } from "../../../utils/arrays";

export const meta = {
  id: "live/heart-monitor",
  title: "Heart monitor",
  summary:
    "An ECG-style trace swept across a fixed frame at 60 samples a second, with the live rate.",
  section: "live",
  chartType: "line",
  apis: ["CartesianChart", "ChartBounds", "PathPoint", "buildLinePath"],
  features: ["streaming"],
  themes: ["default", "apple", "material"],
  route: "/gallery/live/heart-monitor",
} as const satisfies GalleryMeta;

const SAMPLE_RATE = 60;
const BATCH_MS = 100;
const PER_BATCH = (SAMPLE_RATE * BATCH_MS) / 1000;
const SLOTS = SAMPLE_RATE * 4;
const GAP = 12;
// Holds the lap on screen and the batches that arrive ahead of the head.
const RING = SLOTS * 2;
// The head runs about one and a half batches behind the newest sample.
const TARGET_LAG = 1.5 * PER_BATCH;
const LAG_GAIN = 0.15;
const DOMAIN: { x: [number, number]; y: [number, number] } = {
  x: [0, SLOTS - 1],
  y: [-0.45, 1.15],
};

// The chart only draws the frame: the trace is not React data.
const FRAME_DATA = [
  { slot: 0, value: 0 },
  { slot: SLOTS - 1, value: 0 },
];

export default function HeartMonitor() {
  const { colors, type, space, radii, chart } = useChartTheme();
  const [stream] = React.useState(() =>
    createHeartbeatStream(3301, SAMPLE_RATE),
  );
  const [bpm, setBpm] = React.useState(0);
  const [running, setRunning] = React.useState(true);

  // The newest samples by sample number, modulo RING; written on the UI
  // thread, so a batch and its count arrive together.
  const samples = useSharedValue<number[]>(new Array(RING).fill(0));
  const written = useSharedValue(0);
  // The sweep head, in samples since the start. Owned by the UI thread.
  const head = useSharedValue(0);

  React.useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const batch = Array.from({ length: PER_BATCH }, () => stream.next());
      runOnUI((values: number[]) => {
        "worklet";
        const start = written.value;
        samples.modify((ring) => {
          "worklet";
          let index = start;
          for (const value of values) {
            ring[index % RING] = value;
            index += 1;
          }
          return ring;
        });
        written.value = start + values.length;
      })(batch.map((sample) => sample.value));
      setBpm(lastItem(batch).bpm);
    }, BATCH_MS);
    return () => clearInterval(id);
  }, [running, stream, samples, written]);

  useFrameCallback((frame) => {
    "worklet";
    const dt = frame.timeSincePreviousFrame ?? 0;
    const newest = written.value;
    const lag = newest - head.value;
    // One sample per frame at 60 Hz, trimmed a little towards TARGET_LAG so
    // a late batch finds samples left to draw and a burst is caught up
    // gently; never past the newest sample.
    const speed = Math.min(
      2,
      Math.max(0.5, 1 + (LAG_GAIN * (lag - TARGET_LAG)) / PER_BATCH),
    );
    const next = Math.min(
      newest,
      head.value + ((SAMPLE_RATE * dt) / 1000) * speed,
    );
    if (next !== head.value) head.value = next;
  });

  useMotionProbe(head);

  const trace = colors.positive;

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          Heart rate
        </Text>
        <Text
          testID="heart-monitor-callout"
          style={[type.display, { color: trace }]}
        >
          {bpm > 0 ? bpm : "--"}
          <Text
            style={[
              type.body,
              { color: colors.textMuted, lineHeight: undefined },
            ]}
          >
            {" "}
            bpm
          </Text>
        </Text>
        <View
          style={{
            height: 200,
            borderRadius: radii.control,
            backgroundColor: colors.surfaceMuted,
            overflow: "hidden",
          }}
        >
          <CartesianChart
            data={FRAME_DATA}
            xKey="slot"
            yKeys={["value"]}
            domain={DOMAIN}
            padding={space.s}
            yAxis={[{ lineWidth: 0 }]}
            frame={{ lineWidth: 0 }}
          >
            {({ chartBounds }) => (
              <SweepTrace
                chartBounds={chartBounds}
                samples={samples}
                head={head}
                color={trace}
                strokeWidth={chart.mark.strokeWidth}
              />
            )}
          </CartesianChart>
        </View>
        <Pressable
          testID="heart-monitor-pause"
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
      </GalleryCard>
    </GalleryScreen>
  );
}

/**
 * The trace, built on the UI thread every frame the head moves: this lap up
 * to the head (the last point between two samples, so the head moves
 * smoothly at any frame rate), a gap, then the rest of the previous lap.
 */
function SweepTrace({
  chartBounds,
  samples,
  head,
  color,
  strokeWidth,
}: {
  chartBounds: ChartBounds;
  samples: SharedValue<number[]>;
  head: SharedValue<number>;
  color: string;
  strokeWidth: number;
}) {
  const { left, right, top, bottom } = chartBounds;
  const path = useDerivedValue(() => {
    const ring = samples.value;
    const at = head.value;
    const lap = Math.floor(at / SLOTS) * SLOTS;
    const position = at - lap;
    const toX = (slot: number) => left + ((right - left) * slot) / (SLOTS - 1);
    const toY = (value: number) =>
      bottom -
      ((bottom - top) * (value - DOMAIN.y[0])) / (DOMAIN.y[1] - DOMAIN.y[0]);
    const value = (sample: number) =>
      ring[((sample % RING) + RING) % RING] ?? 0;

    const points: PathPoint[] = [];
    const whole = Math.floor(position);
    for (let slot = 0; slot <= whole; slot++) {
      points.push({ x: toX(slot), y: toY(value(lap + slot)) });
    }
    if (position > whole) {
      const a = value(lap + whole);
      const b = value(lap + whole + 1);
      const mix = a + (b - a) * (position - whole);
      points.push({ x: toX(position), y: toY(mix) });
    }
    // The previous lap starts after the gap; before the first lap ends,
    // there is none.
    if (lap > 0) {
      points.push({ x: toX(whole + 1), y: null });
      for (let slot = whole + 1 + GAP; slot < SLOTS; slot++) {
        points.push({ x: toX(slot), y: toY(value(lap - SLOTS + slot)) });
      }
    }
    return buildLinePath(points, { curveType: "linear" });
  });
  return (
    <Path
      path={path}
      style="stroke"
      color={color}
      strokeWidth={strokeWidth}
      strokeJoin="round"
      strokeCap="round"
    />
  );
}

const styles = StyleSheet.create({
  button: { borderWidth: 1, alignSelf: "flex-start" },
});
