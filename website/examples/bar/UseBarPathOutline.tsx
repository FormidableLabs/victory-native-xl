import { View, useColorScheme } from "react-native";
import { Path, useFont } from "react-native-skia";
import {
  CartesianChart,
  useBarPath,
  type ChartBounds,
  type PointsArray,
} from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = [
  { quarter: "Q1", signups: 340 },
  { quarter: "Q2", signups: 520 },
  { quarter: "Q3", signups: 460 },
  { quarter: "Q4", signups: 610 },
];

function OutlinedBars({
  points,
  chartBounds,
}: {
  points: PointsArray;
  chartBounds: ChartBounds;
}) {
  const { path } = useBarPath(points, chartBounds, 0.4, {
    topLeft: 8,
    topRight: 8,
  });

  return (
    <>
      <Path path={path} style="fill" color="#bf5af2" opacity={0.2} />
      <Path path={path} style="stroke" strokeWidth={2} color="#bf5af2" />
    </>
  );
}

/**
 * Quarterly signups as outlined bars
 *
 * Signups for four quarters as purple bars with a light fill and a solid
 * outline. Signups dip in Q3 and reach a high of 610 in Q4.
 */
export default function UseBarPathOutline() {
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
        yKeys={["signups"]}
        categoryLayout="band"
        domain={{ y: [0] }}
        xAxis={{ ...axis, tickCount: DATA.length, lineWidth: 0 }}
        yAxis={[axis]}
      >
        {({ points, chartBounds }) => (
          <OutlinedBars points={points.signups} chartBounds={chartBounds} />
        )}
      </CartesianChart>
    </View>
  );
}
