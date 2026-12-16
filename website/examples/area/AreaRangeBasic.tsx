import { useColorScheme, View } from "react-native";
import { useFont } from "react-native-skia";
import { AreaRange, CartesianChart, Line } from "victory-native";
import inter from "../assets/inter-medium.ttf";

// Daily low, mean and high temperature over a month, in °C.
const DATA = Array.from({ length: 30 }, (_, index) => {
  const mean = 18 + 5 * Math.sin(index / 5);
  const spread = 4 + 1.5 * Math.cos(index / 3);
  return { day: index + 1, low: mean - spread, mean, high: mean + spread };
});

/**
 * Daily temperature range as an area band
 *
 * Daily low and high temperature over 30 days as an amber band, with the mean
 * as a line through it. Temperatures rise and fall in a slow wave.
 */
export default function AreaRangeBasic() {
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
        yKeys={["low", "mean", "high"]}
        xAxis={axis}
        yAxis={[{ ...axis, formatYLabel: (value) => `${value}°` }]}
      >
        {({ points }) => (
          <>
            <AreaRange
              upperPoints={points.high}
              lowerPoints={points.low}
              curveType="monotoneX"
              color="#d97706"
              opacity={0.3}
            />
            <Line
              points={points.mean}
              curveType="monotoneX"
              color="#d97706"
              strokeWidth={2}
            />
          </>
        )}
      </CartesianChart>
    </View>
  );
}
