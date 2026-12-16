import { View } from "react-native";
import { CartesianChart, Line } from "victory-native";

const DATA = Array.from({ length: 31 }, (_, i) => ({
  day: i,
  highTmp: 55 + 10 * Math.sin(i / 4) + 4 * Math.cos(i * 1.7),
}));

/**
 * First chart: plain line of highs
 *
 * A blue line of daily high temperature over 31 days, drawn without axes. The
 * line rises and falls through the month.
 */
export default function FirstChartLine() {
  return (
    <View style={{ height: 300 }}>
      <CartesianChart data={DATA} xKey="day" yKeys={["highTmp"]}>
        {({ points }) => (
          <Line points={points.highTmp} color="#0a84ff" strokeWidth={3} />
        )}
      </CartesianChart>
    </View>
  );
}
