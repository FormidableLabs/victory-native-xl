import { View } from "react-native";
import { Bar, CartesianChart } from "victory-native";

const DATA = [
  { month: 1, listenCount: 62 },
  { month: 2, listenCount: 88 },
  { month: 3, listenCount: 74 },
  { month: 4, listenCount: 95 },
  { month: 5, listenCount: 57 },
  { month: 6, listenCount: 81 },
];

/**
 * Monthly listens as default bars
 *
 * Six purple bars of listen counts for months 1 to 6, from 57 in month 5 to 95
 * in month 4, drawn with default settings and no axes.
 */
export default function BasicBarChartDefaults() {
  return (
    <View style={{ height: 300 }}>
      <CartesianChart data={DATA} xKey="month" yKeys={["listenCount"]}>
        {({ points, chartBounds }) => (
          <Bar
            chartBounds={chartBounds}
            points={points.listenCount}
            color="#bf5af2"
          />
        )}
      </CartesianChart>
    </View>
  );
}
