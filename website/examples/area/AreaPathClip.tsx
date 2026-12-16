import { View } from "react-native";
import { Group, Rect } from "react-native-skia";
import {
  CartesianChart,
  useAreaPath,
  type ChartBounds,
  type PointsArray,
} from "victory-native";

// Monthly profit, in thousands.
const DATA = [
  { month: 1, profit: 14 },
  { month: 2, profit: 9 },
  { month: 3, profit: -6 },
  { month: 4, profit: -11 },
  { month: 5, profit: 2 },
  { month: 6, profit: 16 },
  { month: 7, profit: 21 },
  { month: 8, profit: 8 },
  { month: 9, profit: -7 },
  { month: 10, profit: 5 },
  { month: 11, profit: 17 },
  { month: 12, profit: 24 },
];

function ProfitArea({
  points,
  zero,
  chartBounds,
}: {
  points: PointsArray;
  zero: number;
  chartBounds: ChartBounds;
}) {
  // The area between the line and zero, used as a clip: what is above zero
  // shows the green rectangle, what is below shows the red one.
  const { path } = useAreaPath(points, zero, { curveType: "monotoneX" });
  const width = chartBounds.right - chartBounds.left;

  return (
    <Group clip={path}>
      <Rect
        x={chartBounds.left}
        y={chartBounds.top}
        width={width}
        height={zero - chartBounds.top}
        color="#24a148"
      />
      <Rect
        x={chartBounds.left}
        y={zero}
        width={width}
        height={chartBounds.bottom - zero}
        color="#ff453a"
      />
    </Group>
  );
}

/**
 * Monthly profit as a two-color area
 *
 * Monthly profit in thousands as an area between the line and zero. The part
 * above zero is green and the part below zero is red. Profit is negative in
 * March, April and September.
 */
export default function AreaPathClip() {
  return (
    <View style={{ height: 300 }}>
      <CartesianChart data={DATA} xKey="month" yKeys={["profit"]}>
        {({ points, chartBounds, yScale }) => (
          <ProfitArea
            points={points.profit}
            zero={yScale(0)}
            chartBounds={chartBounds}
          />
        )}
      </CartesianChart>
    </View>
  );
}
