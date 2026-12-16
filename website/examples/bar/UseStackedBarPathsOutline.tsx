import { View, useColorScheme } from "react-native";
import { Group, Path, useFont } from "react-native-skia";
import {
  CartesianChart,
  useStackedBarPaths,
  type ChartBounds,
  type PointsArray,
} from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = [
  { quarter: "Q1", rent: 12, payroll: 18, marketing: 6 },
  { quarter: "Q2", rent: 12, payroll: 21, marketing: 9 },
  { quarter: "Q3", rent: 13, payroll: 22, marketing: 7 },
  { quarter: "Q4", rent: 13, payroll: 25, marketing: 11 },
];

function OutlinedStack({
  points,
  chartBounds,
}: {
  points: PointsArray[];
  chartBounds: ChartBounds;
}) {
  const paths = useStackedBarPaths({
    points,
    chartBounds,
    innerPadding: 0.45,
    colors: ["#24a148", "#0a84ff", "#ff375f"],
  });

  return paths.map(({ key, path, color }) => (
    <Group key={key}>
      <Path path={path} style="fill" color={color} opacity={0.25} />
      <Path path={path} style="stroke" strokeWidth={2} color={color} />
    </Group>
  ));
}

/**
 * Quarterly costs as outlined stacked bars
 *
 * Rent, payroll and marketing costs for four quarters as stacked bars with a
 * light fill and an outline. Payroll is the largest part and costs rise each
 * quarter.
 */
export default function UseStackedBarPathsOutline() {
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
        xKey="quarter"
        yKeys={["rent", "payroll", "marketing"]}
        categoryLayout="band"
        domain={{ y: [0, 60] }}
        xAxis={{ ...axis, tickCount: DATA.length, lineWidth: 0 }}
        yAxis={[axis]}
      >
        {({ points, chartBounds }) => (
          <OutlinedStack
            points={[points.rent, points.payroll, points.marketing]}
            chartBounds={chartBounds}
          />
        )}
      </CartesianChart>
    </View>
  );
}
