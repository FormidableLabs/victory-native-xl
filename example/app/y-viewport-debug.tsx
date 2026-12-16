import * as React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFont } from "react-native-skia";
import {
  CartesianChart,
  Line,
  useChartTransformState,
  type ChartBounds,
} from "victory-native";
import { Button } from "../components/Button";
import { InfoCard } from "../components/InfoCard";
import { Text } from "../components/Text";
import { appColors } from "../consts/colors";
import inter from "../assets/inter-medium.ttf";
import { itemAt } from "../utils/arrays";

const VIEWPORT_Y: [number, number] = [20, 80];
const VIEWPORT_X: [number, number] = [6, 18];
const PADDING = { left: 8, right: 16, top: 16, bottom: 16 };

// A zigzag that hits both ends of [min, max] exactly.
const makeData = (min: number, max: number) =>
  Array.from({ length: 25 }, (_, index) => ({
    x: index,
    y: min + ((max - min) * ((index * 7) % 13)) / 12,
  }));

const DATA_SETS = [
  { label: "Data 3–97", data: makeData(3, 97) },
  { label: "Data 0–100", data: makeData(0, 100) },
] as const;

const formatGap = (gap: number | null) =>
  gap === null ? "–" : `${Math.abs(gap) < 0.05 ? "0.0" : gap.toFixed(1)}px`;

export default function YViewportDebugScreen() {
  const font = useFont(inter, 12);
  const [dataSetIndex, setDataSetIndex] = React.useState(0);
  const [canvasHeight, setCanvasHeight] = React.useState(0);
  const [chartBounds, setChartBounds] = React.useState<ChartBounds | null>(
    null,
  );
  const [transform, setTransform] = React.useState(false);
  const [rescale, setRescale] = React.useState(false);
  const { state: transformState } = useChartTransformState();
  const { data, label } = itemAt(DATA_SETS, dataSetIndex);

  const gapAbove = chartBounds ? chartBounds.top - PADDING.top : null;
  const gapBelow =
    chartBounds && canvasHeight
      ? canvasHeight - PADDING.bottom - chartBounds.bottom
      : null;

  return (
    <SafeAreaView style={styles.safeView}>
      <ScrollView contentContainerStyle={styles.content}>
        <InfoCard>
          Debug fixture for a y viewport over data whose extent is not round.
          The plot frame should fill the chart vertically, with the 80 label on
          its top edge, for either data set. The labels read 80 to 30: the 20 on
          the bottom edge is hidden, because its text would fall below the plot.
          Turning the transform on (with or without rescale) should not change
          the labels.
        </InfoCard>

        <View style={styles.controls}>
          {DATA_SETS.map((dataSet, index) => (
            <Button
              key={dataSet.label}
              testID={`y-viewport-data-${index}`}
              title={dataSet.label}
              onPress={() => setDataSetIndex(index)}
              style={index === dataSetIndex ? styles.activeButton : undefined}
            />
          ))}
        </View>

        <View style={styles.controls}>
          <Button
            testID="y-viewport-transform"
            title={transform ? "Transform: on" : "Transform: off"}
            onPress={() => setTransform((value) => !value)}
            style={transform ? styles.activeButton : undefined}
          />
          <Button
            testID="y-viewport-rescale"
            title={rescale ? "Rescale: on" : "Rescale: off"}
            onPress={() => setRescale((value) => !value)}
            style={rescale ? styles.activeButton : undefined}
          />
        </View>

        <Text testID="y-viewport-data-label">{`Showing: ${label}`}</Text>
        <Text testID="y-viewport-readout" style={styles.readout}>
          {`Gap above plot: ${formatGap(gapAbove)} · Gap below plot: ${formatGap(gapBelow)}`}
        </Text>

        <View
          testID="y-viewport-chart"
          style={styles.chartFrame}
          onLayout={(event) => setCanvasHeight(event.nativeEvent.layout.height)}
        >
          <CartesianChart
            data={data}
            xKey="x"
            yKeys={["y"]}
            padding={PADDING}
            viewport={{ y: VIEWPORT_Y }}
            // With the transform on, the chart at rest should show the
            // same labels as with it off.
            transformState={transform ? transformState : undefined}
            onChartBoundsChange={setChartBounds}
            xAxis={{ font, tickCount: 0 }}
            // Explicit tickValues would define the y domain and hide the
            // non-round data extent this fixture is about.
            yAxis={[{ font, tickCount: 6, enableRescaling: rescale }]}
            frame={{ lineColor: "#a78bfa", lineWidth: 1 }}
          >
            {({ points }) => (
              <Line points={points.y} color="#2563eb" strokeWidth={2} />
            )}
          </CartesianChart>
        </View>

        <Text style={styles.heading}>Frame under an x and y viewport</Text>
        <Text>
          viewport x 6–18 and y 20–80 over the same data. The thick frame should
          outline the plot on all four sides, with the axis labels outside it,
          not the full data range off the chart.
        </Text>
        <View testID="y-viewport-frame-chart" style={styles.chartFrame}>
          <CartesianChart
            data={data}
            xKey="x"
            yKeys={["y"]}
            padding={PADDING}
            viewport={{ x: VIEWPORT_X, y: VIEWPORT_Y }}
            xAxis={{ font, tickCount: 4 }}
            yAxis={[{ font, tickCount: 6 }]}
            frame={{ lineColor: "#dc2626", lineWidth: 3 }}
          >
            {({ points }) => (
              <Line points={points.y} color="#2563eb" strokeWidth={2} />
            )}
          </CartesianChart>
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
    fontSize: 17,
    fontWeight: "600",
  },
  readout: {
    fontSize: 15,
    fontVariant: ["tabular-nums"],
  },
  chartFrame: {
    height: 260,
  },
});
