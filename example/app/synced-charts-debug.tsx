import * as React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFont } from "react-native-skia";
import {
  type SharedValue,
  useAnimatedReaction,
  useSharedValue,
} from "react-native-reanimated";
import {
  CartesianChart,
  Line,
  setTranslate,
  useCartesianTransformContext,
  useChartTransformState,
  type ChartTransformConfig,
} from "victory-native";
import { Button } from "../components/Button";
import { CommitCounter } from "../components/CommitCounter";
import { InfoCard } from "../components/InfoCard";
import { Text } from "../components/Text";
import { appColors } from "../consts/colors";
import inter from "../assets/inter-medium.ttf";

const COUNT = 60;
const DATA = Array.from({ length: COUNT }, (_, x) => ({
  x,
  y: 50 + 20 * Math.sin(x / 4) + (x % 5),
}));
const TRANSFORM_CONFIG: ChartTransformConfig = {
  pan: { dimensions: "x" },
  pinch: { dimensions: "x" },
  panBounds: { x: "data" },
  zoomLimits: { x: { min: 1, max: 8 } },
};
const COMMIT_IDS = ["synced-top", "synced-bottom"] as const;
const READOUT_LINES = 7;
const placeholder = (first: string) => [
  first,
  ...Array.from({ length: READOUT_LINES - 1 }, () => "-"),
];

const commitLog = () => (globalThis.__vnxlCommits ??= {});

type ChartTransformState = ReturnType<typeof useChartTransformState>["state"];
type Probe = React.RefObject<{ kx: number; tx: number }>;

/**
 * Two charts sharing one transformState, with the same bounds and zoom
 * limits and different y gutters (long labels on the top chart), so their
 * plots differ. Each chart is wrapped in a CommitCounter; the readout shows
 * what a reaction on the shared phase and panActive sees.
 */
export default function SyncedChartsDebugScreen() {
  const font = useFont(inter, 12);
  const { state } = useChartTransformState({ scaleX: 2 });
  // The bottom chart's own state when sharing is off, as a one-chart
  // reference for the same swipe.
  const { state: ownState } = useChartTransformState({ scaleX: 2 });
  const [shared, setShared] = React.useState(true);
  const [glide, setGlide] = React.useState(false);
  const [rubberBand, setRubberBand] = React.useState(false);
  const [bottomBounded, setBottomBounded] = React.useState(true);
  const [bottomMounted, setBottomMounted] = React.useState(true);
  const [unmountPending, setUnmountPending] = React.useState(false);
  const probes: [Probe, Probe] = [
    React.useRef({ kx: 1, tx: 0 }),
    React.useRef({ kx: 1, tx: 0 }),
  ];

  return (
    <SafeAreaView style={styles.safeView}>
      <ScrollView contentContainerStyle={styles.content}>
        <InfoCard style={styles.info}>
          Two charts sharing one transform state. Clear, pan the top chart, then
          Read: commits per chart, and the phase and panActive changes a
          reaction on the shared state saw. External write moves the shared
          matrix at rest; the contexts follow it once the charts settle.
        </InfoCard>

        {/* First, so its reaction runs before the charts' in a frame. */}
        <SyncReadout state={state} probes={probes} />

        <View style={styles.chartFrame} testID="synced-top-chart">
          <CommitCounter id={COMMIT_IDS[0]}>
            <SyncedChart
              state={state}
              font={font}
              longLabels
              glide={glide}
              rubberBand={rubberBand}
              bounded
              probe={probes[0]}
            />
          </CommitCounter>
        </View>
        <View style={styles.chartFrame} testID="synced-bottom-chart">
          {bottomMounted && (
            <CommitCounter id={COMMIT_IDS[1]}>
              <SyncedChart
                state={shared ? state : ownState}
                font={font}
                longLabels={false}
                glide={glide}
                rubberBand={rubberBand}
                bounded={bottomBounded}
                probe={probes[1]}
              />
            </CommitCounter>
          )}
        </View>

        <Button
          testID="synced-toggle-shared"
          title={shared ? "Shared state: on" : "Shared state: off"}
          onPress={() => setShared((on) => !on)}
        />
        {/* Momentum and snap run in the touched chart; the other follows
            the shared matrix. */}
        <Button
          testID="synced-toggle-glide"
          title={glide ? "Momentum and snap: on" : "Momentum and snap: off"}
          onPress={() => setGlide((on) => !on)}
        />
        {/* The overshoot shows on both charts and springs back inside the
            bounds of the chart that moved the view. */}
        <View style={styles.buttonRow}>
          <Button
            testID="synced-toggle-rubber-band"
            style={styles.button}
            title={rubberBand ? "Rubber band: on" : "Rubber band: off"}
            onPress={() => setRubberBand((on) => !on)}
          />
          {/* Unequal bounds: the bottom chart without any. */}
          <Button
            testID="synced-toggle-bottom-bounds"
            style={styles.button}
            title={
              bottomBounded ? "Bottom bounds: data" : "Bottom bounds: none"
            }
            onPress={() => setBottomBounded((on) => !on)}
          />
        </View>
        <View style={styles.buttonRow}>
          {/* A small write at rest, as an app's own control would make: well
              inside the tick coverage, so only the settle brings the
              contexts to it. */}
          <Button
            testID="synced-external-write"
            style={styles.button}
            title="External write"
            onPress={() => {
              const m = state.matrix.get();
              state.matrix.set(setTranslate(m, m[3] - 8, m[7]));
            }}
          />
          {/* Unmounts the bottom chart a second later, so a pinch on it can
              still be held when it goes. */}
          <Button
            testID="synced-unmount-bottom"
            style={styles.button}
            title={
              bottomMounted
                ? unmountPending
                  ? "Unmounting..."
                  : "Unmount bottom in 1 s"
                : "Mount bottom"
            }
            onPress={() => {
              if (!bottomMounted) {
                setBottomMounted(true);
                return;
              }
              setUnmountPending(true);
              setTimeout(() => {
                setUnmountPending(false);
                setBottomMounted(false);
              }, 1000);
            }}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function SyncedChart({
  state,
  font,
  longLabels,
  glide,
  rubberBand,
  bounded,
  probe,
}: {
  state: ChartTransformState;
  font: ReturnType<typeof useFont>;
  longLabels: boolean;
  glide: boolean;
  rubberBand: boolean;
  bounded: boolean;
  probe: Probe;
}) {
  return (
    <CartesianChart
      data={DATA}
      xKey="x"
      yKeys={["y"]}
      domain={{ x: [0, COUNT - 1] }}
      axisOptions={{
        font,
        formatYLabel: (value) =>
          longLabels ? `${value.toFixed(1)} units` : String(value),
      }}
      transformState={state}
      transformConfig={{
        ...TRANSFORM_CONFIG,
        panBounds: bounded ? TRANSFORM_CONFIG.panBounds : undefined,
        momentum: glide,
        snap: glide ? { x: 1 } : undefined,
        overscroll: rubberBand ? "rubberBand" : "clamp",
      }}
      renderOutside={() => <TransformProbe target={probe} />}
    >
      {({ points }) => (
        <Line points={points.y} color="#2563eb" strokeWidth={2} />
      )}
    </CartesianChart>
  );
}

/** Copies the transform context React last rendered into `target`. */
function TransformProbe({ target }: { target: Probe }) {
  const { kx, tx } = useCartesianTransformContext();
  React.useEffect(() => {
    target.current = { kx, tx };
  }, [target, kx, tx]);
  return null;
}

function useChangeCounter<T>(
  value: SharedValue<T>,
  counts: SharedValue<{ changes: number; flips: number }>,
) {
  useAnimatedReaction(
    () => value.value,
    (current, previous) => {
      if (previous === null || previous === current) return;
      const { changes, flips } = counts.value;
      // A flip is true → false for panActive and "gesturing" → "idle" for
      // the phase.
      const flip = previous === true || previous === "gesturing";
      counts.value = { changes: changes + 1, flips: flips + (flip ? 1 : 0) };
    },
  );
}

/**
 * Counts on the UI thread, so the readout itself does not commit during the
 * gesture; Read copies the counts, the commit log, and each chart's transform
 * context to the screen.
 */
function SyncReadout({
  state,
  probes,
}: {
  state: ChartTransformState;
  probes: [Probe, Probe];
}) {
  const phaseCounts = useSharedValue({ changes: 0, flips: 0 });
  const panCounts = useSharedValue({ changes: 0, flips: 0 });
  useChangeCounter(state.phase, phaseCounts);
  useChangeCounter(state.panActive, panCounts);
  // Always READOUT_LINES lines, so a read never moves the charts.
  const [lines, setLines] = React.useState<string[]>(placeholder("not read"));

  return (
    <View style={styles.readout}>
      <View style={styles.buttonRow}>
        <Button
          testID="synced-clear"
          style={styles.button}
          title="Clear"
          onPress={() => {
            phaseCounts.set({ changes: 0, flips: 0 });
            panCounts.set({ changes: 0, flips: 0 });
            const log = commitLog();
            for (const id of COMMIT_IDS) log[id] = [];
            setLines(placeholder("cleared"));
          }}
        />
        <Button
          testID="synced-read"
          style={styles.button}
          title="Read"
          onPress={() => {
            const log = commitLog();
            const phase = phaseCounts.get();
            const pan = panCounts.get();
            const m = state.matrix.get();
            const [x0, x1] = state.window.get().x;
            setLines([
              `commits top ${log[COMMIT_IDS[0]]?.length ?? 0} bottom ${log[COMMIT_IDS[1]]?.length ?? 0}`,
              `phase ${state.phase.get()} changes ${phase.changes} flips ${phase.flips}`,
              `panActive ${String(state.panActive.get())} changes ${pan.changes} flips ${pan.flips}`,
              `window x ${x0.toFixed(4)}..${x1.toFixed(4)}`,
              `matrix kx ${m[0].toFixed(3)} tx ${m[3].toFixed(1)}`,
              `context top kx ${probes[0].current.kx.toFixed(3)} tx ${probes[0].current.tx.toFixed(1)}`,
              `context bottom kx ${probes[1].current.kx.toFixed(3)} tx ${probes[1].current.tx.toFixed(1)}`,
            ]);
          }}
        />
      </View>
      {lines.map((line, index) => (
        <Text key={index} testID={`synced-readout-${index}`}>
          {line}
        </Text>
      ))}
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
    gap: 12,
  },
  info: {
    marginBottom: 4,
  },
  chartFrame: {
    height: 220,
  },
  buttonRow: {
    flexDirection: "row",
    gap: 8,
  },
  button: {
    flex: 1,
  },
  readout: {
    gap: 4,
  },
});
