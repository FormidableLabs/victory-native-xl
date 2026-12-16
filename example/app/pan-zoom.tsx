import * as React from "react";
import { StyleSheet, View, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  CartesianChart,
  HorizontalBar,
  Line,
  useChartTransformState,
  type CartesianChartRef,
  type ChartBounds,
  type ChartScale,
} from "victory-native";
import { multiply4, scale, translate, useFont } from "react-native-skia";
import { useState } from "react";
import { appColors } from "../consts/colors";
import inter from "../assets/inter-medium.ttf";

import { Button } from "../components/Button";
import { Text } from "../components/Text";
import { itemAt } from "../utils/arrays";

const DAY = 24 * 60 * 60 * 1000;
const START = Date.UTC(2026, 0, 1);

// 3 x 300 points is the size the pan performance reports use (#538); 1,000
// points is the idle-cost check.
const SIZES = [
  { label: "1 x 31 points", length: 31, series: 1 },
  { label: "3 x 300 points", length: 300, series: 3 },
  { label: "1 x 1,000 points", length: 1000, series: 1 },
] as const;

// The category kinds show ten categories under a static viewport, with
// three labels, so a pan by whole categories keeps the label phase.
const KINDS = ["numeric", "date", "category", "horizontal"] as const;
type Kind = (typeof KINDS)[number];
const CATEGORY_WINDOW: [number, number] = [0, 9];

type Row = {
  day: number | string | Date;
  highTmp: number;
  lowTmp: number;
  avgTmp: number;
};

const makeData = (length: number, kind: Kind): Row[] =>
  Array.from({ length }, (_, i) => ({
    day:
      kind === "date"
        ? new Date(START + i * DAY)
        : kind === "category" || kind === "horizontal"
          ? `D${i + 1}`
          : i,
    highTmp: 60 + 10 * Math.sin(i / 12) + 5 * pseudoRandom(i),
    lowTmp: 30 + 10 * Math.sin(i / 15) + 5 * pseudoRandom(i + 7),
    avgTmp: 45 + 10 * Math.sin(i / 10) + 5 * pseudoRandom(i + 13),
  }));

// Stable noise, so the chart does not change between renders.
const pseudoRandom = (seed: number) => {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

const formatDate = (value: unknown) => {
  const date = value instanceof Date ? value : new Date(Number(value));
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}`;
};

// The readout shows the time too, so a snapped window reads 00:00.
const formatDateTime = (value: unknown) => {
  const date = new Date(Number(value));
  const time = date.toISOString().slice(11, 16);
  return `${formatDate(date)} ${time}`;
};

// Rounds -0.001 to 0.00 rather than -0.00.
const formatNumber = (value: unknown) =>
  (Math.round(Number(value) * 100) / 100 + 0).toFixed(2);

// The window is the data at the plot's edges. A scale's domain is not: under
// a static viewport it spans all the data, past the plot. y runs top to
// bottom, so show both low to high.
const formatWindow = (
  scale: ChartScale,
  [start, end]: [number, number],
  format = formatNumber,
) => {
  const [low, high] = [scale.invert(start), scale.invert(end)]
    .map(Number)
    .sort((a, b) => a - b);
  return `${format(low)}–${format(high)}`;
};

export default function PanZoomPage() {
  const font = useFont(inter, 12);
  const [plot, setPlot] = useState<ChartBounds | null>(null);
  const [scales, setScales] = useState<{ x: ChartScale; y: ChartScale }>();
  const { state } = useChartTransformState();
  const chartRef = React.useRef<CartesianChartRef>(null);
  const [sizeIndex, setSizeIndex] = useState(0);
  const [kind, setKind] = useState<Kind>("numeric");
  const [momentum, setMomentum] = useState(false);
  const [snap, setSnap] = useState(false);
  const [rubberBand, setRubberBand] = useState(false);
  const [bounds, setBounds] = useState(false);
  const [fixed, setFixed] = useState(false);

  const size = itemAt(SIZES, sizeIndex);
  const data = makeData(size.length, kind);
  const yKeys =
    size.series === 3
      ? (["highTmp", "lowTmp", "avgTmp"] as const)
      : (["highTmp"] as const);
  const horizontal = kind === "horizontal";
  const categorical = kind === "category" || horizontal;
  // The step snaps to whole days, in each kind's data units.
  const snapStep = kind === "date" ? DAY : 1;

  // The committed window, in data units: exact once the chart is at rest.
  const committedWindow =
    plot && scales
      ? `x ${formatWindow(
          scales.x,
          [plot.left, plot.right],
          kind === "date" ? formatDateTime : formatNumber,
        )} · y ${formatWindow(scales.y, [plot.top, plot.bottom])}`
      : "";
  const width = plot ? plot.right - plot.left : 0;
  const height = plot ? plot.bottom - plot.top : 0;

  const zoomToLast30 = () => {
    const last = size.length - 1;
    const first = last - 29;
    if (horizontal) {
      chartRef.current?.actions.setViewport(
        { y: [first, last] },
        { animate: true },
      );
    } else if (kind === "date") {
      chartRef.current?.actions.setViewport(
        { x: [new Date(START + first * DAY), new Date(START + last * DAY)] },
        { animate: true },
      );
    } else {
      chartRef.current?.actions.setViewport(
        { x: [first, last] },
        { animate: true },
      );
    }
  };

  const toggle = (
    testID: string,
    label: string,
    value: boolean,
    set: (update: (value: boolean) => boolean) => void,
  ) => (
    <Button
      testID={testID}
      title={`${label}: ${value ? "on" : "off"}`}
      style={[styles.flex, value ? styles.active : undefined]}
      onPress={() => set((current) => !current)}
    />
  );

  return (
    <SafeAreaView style={styles.safeView}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
      >
        <View style={styles.chart}>
          <CartesianChart
            key={kind}
            data={data}
            xKey="day"
            yKeys={[...yKeys]}
            orientation={horizontal ? "horizontal" : "vertical"}
            viewport={
              kind === "category"
                ? { x: CATEGORY_WINDOW }
                : horizontal
                  ? { y: CATEGORY_WINDOW }
                  : undefined
            }
            yAxis={[
              {
                font: font,
                enableRescaling: true,
                tickCount: horizontal ? 3 : undefined,
              },
            ]}
            xAxis={{
              enableRescaling: true,
              font: font,
              tickCount: kind === "category" ? 3 : undefined,
              // Space the days by time, so the snap step is a day in ms.
              scale: kind === "date" ? "utc" : undefined,
              formatXLabel: kind === "date" ? formatDate : undefined,
            }}
            transformState={state}
            transformConfig={{
              geometry: fixed ? "fixed" : "scale",
              momentum,
              overscroll: rubberBand ? "rubberBand" : "clamp",
              panBounds: bounds ? { x: "data", y: "data" } : undefined,
              snap: snap
                ? horizontal
                  ? { y: "category" }
                  : { x: categorical ? "category" : snapStep }
                : undefined,
            }}
            ref={chartRef}
            onScaleChange={(x, y) => setScales({ x, y })}
            onChartBoundsChange={setPlot}
          >
            {({ points, chartBounds }) => {
              if (horizontal) {
                return (
                  <HorizontalBar
                    points={points.highTmp}
                    chartBounds={chartBounds}
                    color="red"
                  />
                );
              }
              return (
                <>
                  <Line points={points.highTmp} color="red" strokeWidth={3} />
                  {size.series === 3 && (
                    <>
                      <Line
                        points={points.lowTmp}
                        color="blue"
                        strokeWidth={3}
                      />
                      <Line
                        points={points.avgTmp}
                        color="green"
                        strokeWidth={3}
                      />
                    </>
                  )}
                </>
              );
            }}
          </CartesianChart>
        </View>
        <View style={{ gap: 10 }}>
          <View style={styles.row}>
            {toggle("pan-zoom-fixed", "Fixed", fixed, setFixed)}
          </View>
          <Text testID="pan-zoom-window">{`Window: ${committedWindow}`}</Text>
          <View style={styles.row}>
            <Button
              testID="pan-zoom-data-size"
              title={`Data: ${size.label}`}
              style={styles.flex}
              onPress={() => {
                chartRef.current?.actions.resetViewport();
                setSizeIndex((index) => (index + 1) % SIZES.length);
              }}
            />
            <Button
              testID="pan-zoom-kind"
              title={`Kind: ${kind}`}
              style={styles.flex}
              onPress={() => {
                // The transform state outlives the remount; start the next
                // kind at its own initial window.
                chartRef.current?.actions.resetViewport();
                setKind((current) =>
                  itemAt(KINDS, (KINDS.indexOf(current) + 1) % KINDS.length),
                );
              }}
            />
          </View>
          <Text>
            {categorical
              ? "A static viewport shows ten categories; a pan by whole categories keeps the label phase."
              : "Bounds keep the pan inside the data; momentum stops there."}
          </Text>
          <View style={styles.row}>
            {toggle("pan-zoom-momentum", "Momentum", momentum, setMomentum)}
            {toggle("pan-zoom-snap", "Snap", snap, setSnap)}
          </View>
          <View style={styles.row}>
            {toggle(
              "pan-zoom-rubber-band",
              "Rubber band",
              rubberBand,
              setRubberBand,
            )}
            {toggle("pan-zoom-bounds", "Bounds", bounds, setBounds)}
          </View>
          <View style={styles.row}>
            <Button
              testID="pan-zoom-last-30"
              title="Zoom to last 30"
              style={styles.flex}
              onPress={zoomToLast30}
            />
          </View>
          <View style={styles.row}>
            <Button
              testID="pan-zoom-reset"
              title="Reset"
              style={styles.flex}
              onPress={() => chartRef.current?.actions.resetViewport()}
            />
            <Button
              testID="pan-zoom-reset-animated"
              title="Reset (animated)"
              style={styles.flex}
              onPress={() =>
                chartRef.current?.actions.resetViewport({ animate: true })
              }
            />
          </View>
          <View style={styles.row}>
            <Button
              title={"Pan Left"}
              style={styles.flex}
              onPress={() => {
                state.matrix.value = multiply4(
                  state.matrix.value,
                  translate(10, 0),
                );
              }}
            />
            <Button
              title={"Pan Right"}
              style={styles.flex}
              onPress={() => {
                state.matrix.value = multiply4(
                  state.matrix.value,
                  translate(-10, 0, 0),
                );
              }}
            />
          </View>
          <View style={styles.row}>
            <Button
              title={"Pan Up"}
              style={styles.flex}
              onPress={() => {
                state.matrix.value = multiply4(
                  state.matrix.value,
                  translate(0, 10),
                );
              }}
            />
            <Button
              title={"Pan Down"}
              style={styles.flex}
              onPress={() => {
                state.matrix.value = multiply4(
                  state.matrix.value,
                  translate(0, -10),
                );
              }}
            />
          </View>
          <View style={styles.row}>
            <Button
              title={"Zoom In"}
              style={styles.flex}
              onPress={() => {
                state.matrix.value = multiply4(
                  state.matrix.value,
                  scale(1.25, 1.25, 1, { x: width / 2, y: height / 2 }),
                );
              }}
            />
            <Button
              title={"Zoom Out"}
              style={styles.flex}
              onPress={() => {
                state.matrix.value = multiply4(
                  state.matrix.value,
                  scale(0.75, 0.75, 1, { x: width / 2, y: height / 2 }),
                );
              }}
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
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
  content: { padding: 20, gap: 16 },
  chart: { height: 320 },
  row: { flexDirection: "row", gap: 20 },
  flex: { flex: 1 },
  active: { borderColor: "#2563eb", borderWidth: 2 },
});
