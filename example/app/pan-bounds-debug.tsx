import * as React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFont } from "react-native-skia";
import { runOnJS, useAnimatedReaction } from "react-native-reanimated";
import {
  type CartesianChartRef,
  type ChartBounds,
  CartesianChart,
  Line,
  setScale,
  setTranslate,
  useCartesianTransformContext,
  useChartTransformState,
} from "victory-native";
import { Button } from "../components/Button";
import { InfoCard } from "../components/InfoCard";
import { Text } from "../components/Text";
import { appColors } from "../consts/colors";
import inter from "../assets/inter-medium.ttf";

const COUNT = 40;
const DATA = Array.from({ length: COUNT }, (_, x) => ({
  x,
  y: 50 + 20 * Math.sin(x / 4) + (x % 5),
}));
// The x domain is exactly the data, so a plot fraction f is the data value
// f * (COUNT - 1).
const X_DOMAIN: [number, number] = [0, COUNT - 1];
// The focal marker sits at this fraction of the plot width, half way down.
const MARKER_FRACTION = 0.3;
const MARKER_SIZE = 16;
// The marker's accessible frame, centred on the ring, is large enough for a
// test pinch on it to start with the fingers well apart.
const FOCAL_AREA = 96;

type Readout = {
  phase: string;
  window: string;
  matrix: string;
  focalX: string;
};

export default function PanBoundsDebugScreen() {
  const font = useFont(inter, 12);
  const { state } = useChartTransformState();
  const chartRef = React.useRef<CartesianChartRef>(null);
  const [boundsOn, setBoundsOn] = React.useState(false);
  const [zoomLimited, setZoomLimited] = React.useState(false);
  const [chartBounds, setChartBounds] = React.useState<ChartBounds | null>(
    null,
  );
  // The data x under the marker when "Mark" was tapped, to check that a
  // pinch at the marker keeps it (within one datum).
  const [marked, setMarked] = React.useState<number | null>(null);
  // Long y labels widen the y gutter, which moves the plot: a layout change.
  const [longLabels, setLongLabels] = React.useState(false);
  const probe = React.useRef({ kx: 1, tx: 0 });
  const scaleDomain = React.useRef<[number, number]>([0, COUNT - 1]);
  const [check, setCheck] = React.useState("not checked");
  const [readout, setReadout] = React.useState<Readout>({
    phase: "idle",
    window: "",
    matrix: "",
    focalX: "",
  });

  useAnimatedReaction(
    () => ({
      phase: state.phase.value,
      window: state.window.value,
      matrix: state.matrix.value,
    }),
    ({ phase, window, matrix }) => {
      const [x0, x1] = window.x;
      const [y0, y1] = window.y;
      const focalFraction = x0 + MARKER_FRACTION * (x1 - x0);
      runOnJS(setReadout)({
        phase,
        window: `x ${x0.toFixed(3)}..${x1.toFixed(3)} y ${y0.toFixed(3)}..${y1.toFixed(3)}`,
        matrix: `kx ${matrix[0].toFixed(3)} ky ${matrix[5].toFixed(3)} tx ${matrix[3].toFixed(1)} ty ${matrix[7].toFixed(1)}`,
        focalX: (focalFraction * (COUNT - 1)).toFixed(2),
      });
    },
  );

  const markerLeft = chartBounds
    ? chartBounds.left +
      MARKER_FRACTION * (chartBounds.right - chartBounds.left) -
      FOCAL_AREA / 2
    : 0;
  const markerTop = chartBounds
    ? (chartBounds.top + chartBounds.bottom) / 2 - FOCAL_AREA / 2
    : 0;

  return (
    <SafeAreaView style={styles.safeView}>
      <ScrollView contentContainerStyle={styles.content}>
        <InfoCard style={styles.info}>
          Pan and pinch with optional data bounds and zoom limits. The ring
          marks a fixed point on the chart; the readout under it is the data x
          the marker is over, which a pinch at the marker must keep.
        </InfoCard>

        <View style={styles.chartFrame} testID="pan-bounds-chart">
          <CartesianChart
            ref={chartRef}
            data={DATA}
            xKey="x"
            yKeys={["y"]}
            domain={{ x: X_DOMAIN }}
            axisOptions={{
              font,
              formatYLabel: (value) =>
                longLabels ? `${value.toFixed(1)} units` : String(value),
            }}
            transformState={state}
            transformConfig={{
              panBounds: boundsOn ? { x: "data" } : undefined,
              zoomLimits: zoomLimited
                ? { x: { min: 1, max: 4 }, y: { min: 1, max: 4 } }
                : undefined,
            }}
            onChartBoundsChange={setChartBounds}
            onScaleChange={(xScale) => {
              const [d0 = 0, d1 = 0] = xScale.domain();
              scaleDomain.current = [d0, d1];
            }}
            renderOutside={() => <TransformProbe target={probe} />}
          >
            {({ points }) => (
              <Line points={points.y} color="#2563eb" strokeWidth={2} />
            )}
          </CartesianChart>
          {chartBounds && (
            <View
              testID="pan-bounds-focal-marker"
              accessible
              accessibilityLabel="pan-bounds-focal-marker"
              pointerEvents="none"
              style={[styles.focalArea, { left: markerLeft, top: markerTop }]}
            >
              <View style={styles.marker} />
            </View>
          )}
        </View>

        <View style={styles.buttonRow}>
          <Button
            testID="pan-bounds-toggle-bounds"
            style={styles.button}
            title={boundsOn ? "Bounds: data" : "Bounds: off"}
            onPress={() => setBoundsOn((on) => !on)}
          />
          <Button
            testID="pan-bounds-toggle-zoom"
            style={styles.button}
            title={zoomLimited ? "Zoom: 1-4x" : "Zoom: unlimited"}
            onPress={() => setZoomLimited((on) => !on)}
          />
          <Button
            testID="pan-bounds-mark"
            style={styles.button}
            title="Mark"
            onPress={() => setMarked(Number(readout.focalX))}
          />
          <Button
            testID="pan-bounds-reset"
            style={styles.button}
            title="Reset"
            onPress={() => {
              state.matrix.set(
                setScale(setTranslate(state.matrix.get(), 0, 0), 1, 1),
              );
            }}
          />
        </View>

        <View style={styles.buttonRow}>
          <Button
            testID="pan-bounds-reset-animated"
            style={styles.button}
            title="Reset (animated)"
            onPress={() =>
              chartRef.current?.actions.resetViewport({
                animate: { duration: 600 },
              })
            }
          />
          <Button
            testID="pan-bounds-toggle-labels"
            style={styles.button}
            title={longLabels ? "Labels: long" : "Labels: short"}
            onPress={() => setLongLabels((on) => !on)}
          />
          <Button
            testID="pan-bounds-check"
            style={styles.button}
            title="Check"
            onPress={() => {
              // What React last received (the transform context and
              // onScaleChange) against the live matrix and window.
              const m = state.matrix.get();
              const [x0, x1] = state.window.get().x;
              const context = probe.current;
              const domain = scaleDomain.current;
              setCheck(
                [
                  `context kx ${context.kx.toFixed(3)} tx ${context.tx.toFixed(1)}`,
                  `matrix kx ${m[0].toFixed(3)} tx ${m[3].toFixed(1)}`,
                  `scale x ${domain[0].toFixed(2)}..${domain[1].toFixed(2)}`,
                  `window x ${(x0 * (COUNT - 1)).toFixed(2)}..${(x1 * (COUNT - 1)).toFixed(2)}`,
                ].join(" | "),
              );
            }}
          />
        </View>

        <View style={styles.readout}>
          <Text testID="pan-bounds-transform">{`check: ${check}`}</Text>
          <Text testID="pan-bounds-phase">{`phase: ${readout.phase}`}</Text>
          <Text testID="pan-bounds-window">{`window: ${readout.window}`}</Text>
          <Text testID="pan-bounds-matrix">{`matrix: ${readout.matrix}`}</Text>
          <Text testID="pan-bounds-focal-x">{`x under marker: ${readout.focalX}`}</Text>
          <Text testID="pan-bounds-drift">
            {marked === null
              ? "drift: not marked"
              : Math.abs(Number(readout.focalX) - marked) < 1
                ? "drift: within one datum"
                : `drift: ${(Number(readout.focalX) - marked).toFixed(2)}`}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/** Copies the transform context React last rendered into `target`. */
function TransformProbe({
  target,
}: {
  target: React.RefObject<{ kx: number; tx: number }>;
}) {
  const { kx, tx } = useCartesianTransformContext();
  React.useEffect(() => {
    target.current = { kx, tx };
  }, [target, kx, tx]);
  return null;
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
    height: 300,
  },
  focalArea: {
    position: "absolute",
    width: FOCAL_AREA,
    height: FOCAL_AREA,
    alignItems: "center",
    justifyContent: "center",
  },
  marker: {
    width: MARKER_SIZE,
    height: MARKER_SIZE,
    borderRadius: MARKER_SIZE / 2,
    borderWidth: 2,
    borderColor: "#f97316",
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
