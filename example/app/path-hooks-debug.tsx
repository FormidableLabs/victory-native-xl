import * as React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Path } from "react-native-skia";
import {
  CartesianChart,
  type ChartBounds,
  type PointsArray,
  useBarGroupPaths,
  useStackedAreaPaths,
  useStackedBarPaths,
} from "victory-native";
import { Button } from "../components/Button";
import { InfoCard } from "../components/InfoCard";
import { Text } from "../components/Text";
import { appColors } from "../consts/colors";

const DATA = Array.from({ length: 40 }, (_, x) => ({
  x,
  low: 10 + ((x * 7) % 13),
  high: 6 + ((x * 5) % 11),
}));

const COLORS = ["#159ab0", "#d97706"];

type RecentProps = {
  low: PointsArray;
  high: PointsArray;
  count: number;
  chartBounds: ChartBounds;
};

// Each component slices the chart's points while it renders, as a component
// that React Compiler does not memoize does: every render, React's retries
// included, passes new arrays to the hook.

function RecentAreas({ low, high, count, chartBounds }: RecentProps) {
  "use no memo";
  const layers = useStackedAreaPaths({
    pointsArray: [low.slice(-count), high.slice(-count)],
    colors: COLORS,
    y0: chartBounds.bottom,
  });
  return (
    <>
      {layers.map(({ key, path, color }) => (
        <Path key={key} path={path} color={color} />
      ))}
    </>
  );
}

function RecentStackedBars({ low, high, count, chartBounds }: RecentProps) {
  "use no memo";
  const segments = useStackedBarPaths({
    points: [low.slice(-count), high.slice(-count)],
    chartBounds,
    colors: COLORS,
  });
  return (
    <>
      {segments.map(({ key, path, color }) => (
        <Path key={key} path={path} color={color} />
      ))}
    </>
  );
}

function RecentBarGroups({ low, high, count, chartBounds }: RecentProps) {
  "use no memo";
  const { paths } = useBarGroupPaths(
    [low.slice(-count), high.slice(-count)],
    chartBounds,
    0.3,
  );
  return (
    <>
      {paths.map((path, index) => (
        <Path key={index} path={path} color={COLORS[index]} />
      ))}
    </>
  );
}

type Recent = (props: RecentProps) => React.ReactNode;

const CHARTS: { id: string; title: string; Recent: Recent; maxY: number }[] = [
  {
    id: "area",
    title: "useStackedAreaPaths",
    Recent: RecentAreas,
    maxY: 40,
  },
  {
    id: "stacked-bar",
    title: "useStackedBarPaths",
    Recent: RecentStackedBars,
    maxY: 40,
  },
  {
    id: "bar-group",
    title: "useBarGroupPaths",
    Recent: RecentBarGroups,
    maxY: 25,
  },
];

export default function PathHooksDebugScreen() {
  "use no memo";
  const [count, setCount] = React.useState(30);
  const [renders, setRenders] = React.useState(0);

  return (
    <SafeAreaView style={styles.safeView}>
      <ScrollView contentContainerStyle={styles.content}>
        <InfoCard testID="path-hooks-info">
          Debug fixture for path hooks called from a component that slices the
          chart&apos;s points while it renders. Re-render draws the same rows
          again; Show 20 and Show 30 change how many recent rows are drawn. Each
          press must update the readout and the three charts.
        </InfoCard>

        <View style={styles.controls}>
          <Button
            testID="path-hooks-rerender"
            title="Re-render"
            onPress={() => setRenders((value) => value + 1)}
          />
          <Button
            testID="path-hooks-count"
            title={count === 30 ? "Show 20" : "Show 30"}
            onPress={() => setCount((value) => (value === 30 ? 20 : 30))}
          />
        </View>

        <Text testID="path-hooks-status">
          {`Recent rows: ${count}, re-renders: ${renders}`}
        </Text>

        {CHARTS.map(({ id, title, Recent, maxY }) => (
          <View key={id} style={styles.card}>
            <Text>{title}</Text>
            <View style={styles.chartFrame} testID={`path-hooks-${id}`}>
              <CartesianChart
                data={DATA}
                xKey="x"
                yKeys={["low", "high"]}
                domain={{ y: [0, maxY] }}
                domainPadding={{ left: 8, right: 8 }}
                padding={8}
              >
                {({ points, chartBounds }) => (
                  <Recent
                    low={points.low}
                    high={points.high}
                    count={count}
                    chartBounds={chartBounds}
                  />
                )}
              </CartesianChart>
            </View>
          </View>
        ))}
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
    gap: 8,
  },
  card: {
    gap: 6,
  },
  chartFrame: {
    height: 170,
  },
});
