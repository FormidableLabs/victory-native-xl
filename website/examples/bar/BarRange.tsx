import { View, useColorScheme } from "react-native";
import { useFont } from "react-native-skia";
import { Bar, CartesianChart } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = [
  { day: "Mon", low: 9, high: 17 },
  { day: "Tue", low: 11, high: 19 },
  { day: "Wed", low: 12, high: 23 },
  { day: "Thu", low: 14, high: 24 },
  { day: "Fri", low: 10, high: 18 },
  { day: "Sat", low: 8, high: 15 },
  { day: "Sun", low: 7, high: 16 },
];

/**
 * Daily temperature range as floating bars
 *
 * Daily low and high temperature for Monday to Sunday as teal bars that float
 * between the low and the high. Thursday is warmest, with a high of 24.
 */
export default function BarRange() {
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
        yKeys={["low", "high"]}
        categoryLayout="band"
        xAxis={{ ...axis, tickCount: DATA.length, lineWidth: 0 }}
        yAxis={[{ ...axis, formatYLabel: (value) => `${value}°` }]}
      >
        {({ points, chartBounds }) => (
          <Bar
            points={points.high}
            lowerPoints={points.low}
            chartBounds={chartBounds}
            innerPadding={0.55}
            color="#159ab0"
            roundedCorners={{
              topLeft: 8,
              topRight: 8,
              bottomLeft: 8,
              bottomRight: 8,
            }}
          />
        )}
      </CartesianChart>
    </View>
  );
}
