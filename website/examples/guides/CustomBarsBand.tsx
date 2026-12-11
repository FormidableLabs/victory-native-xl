import { useColorScheme, View } from "react-native";
import { useFont } from "react-native-skia";
import { Bar, CartesianChart } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = [52, 55, 61, 58, 64, 70, 73, 71, 66, 60, 56, 53].map(
  (highTmp, i) => ({ day: i + 1, highTmp }),
);

/**
 * Daily highs as one bar each
 *
 * Twelve bars of daily high temperature, one per day, rising to 73 on day 7
 * and falling after. All bars are blue except the last, which is orange.
 */
export default function CustomBarsBand() {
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
        categoryLayout="band"
        xAxis={axis}
        yAxis={[axis]}
      >
        {({ points, chartBounds }) =>
          points.highTmp.map((point, index) => (
            <Bar
              key={index}
              points={[point]}
              chartBounds={chartBounds}
              innerPadding={0.3}
              color={index === DATA.length - 1 ? "#d97706" : "#0a84ff"}
            />
          ))
        }
      </CartesianChart>
    </View>
  );
}
