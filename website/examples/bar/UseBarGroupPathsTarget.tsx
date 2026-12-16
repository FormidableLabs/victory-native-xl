import { View, useColorScheme } from "react-native";
import { Path, useFont } from "react-native-skia";
import {
  CartesianChart,
  useBarGroupPaths,
  type ChartBounds,
  type PointsArray,
} from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = [
  { month: "Jan", actual: 38, target: 40 },
  { month: "Feb", actual: 44, target: 42 },
  { month: "Mar", actual: 41, target: 45 },
  { month: "Apr", actual: 52, target: 48 },
  { month: "May", actual: 49, target: 50 },
];

function ActualVsTarget({
  actual,
  target,
  chartBounds,
}: {
  actual: PointsArray;
  target: PointsArray;
  chartBounds: ChartBounds;
}) {
  const { paths } = useBarGroupPaths([actual, target], chartBounds, 0.3, 0.15, {
    topLeft: 4,
    topRight: 4,
  });
  const [actualPath, targetPath] = paths;
  if (!actualPath || !targetPath) return null;

  return (
    <>
      <Path path={actualPath} style="fill" color="#0a84ff" />
      <Path path={targetPath} style="stroke" strokeWidth={2} color="#d97706" />
    </>
  );
}

/**
 * Monthly actual versus target bars
 *
 * Actual and target values for January to May. Actual is a filled blue bar and
 * target is an orange outlined bar beside it. Actual beats target in February
 * and April.
 */
export default function UseBarGroupPathsTarget() {
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const axis = {
    font,
    labelColor: dark ? "#d4d4d8" : "#3f3f46",
    lineColor: dark ? "#ffffff26" : "#00000026",
  };

  return (
    <View style={{ height: 300 }}>
      <CartesianChart
        data={DATA}
        xKey="month"
        yKeys={["actual", "target"]}
        categoryLayout="band"
        domain={{ y: [0] }}
        xAxis={{ ...axis, tickCount: DATA.length, lineWidth: 0 }}
        yAxis={[axis]}
      >
        {({ points, chartBounds }) => (
          <ActualVsTarget
            actual={points.actual}
            target={points.target}
            chartBounds={chartBounds}
          />
        )}
      </CartesianChart>
    </View>
  );
}
