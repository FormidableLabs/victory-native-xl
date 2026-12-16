import { useColorScheme, View } from "react-native";
import { useFont } from "react-native-skia";
import { CartesianChart, Line } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = Array.from({ length: 31 }, (_, i) => ({
  day: i,
  highTmp: 55 + 10 * Math.sin(i / 4) + 4 * Math.cos(i * 1.7),
}));

/**
 * First chart: highs with axes
 *
 * A blue line of daily high temperature over 31 days, with labelled x and y
 * axes. The line rises and falls through the month.
 */
export default function FirstChartAxes() {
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
        xKey="day"
        yKeys={["highTmp"]}
        xAxis={axis}
        yAxis={[axis]}
      >
        {({ points }) => (
          <Line points={points.highTmp} color="#0a84ff" strokeWidth={3} />
        )}
      </CartesianChart>
    </View>
  );
}
