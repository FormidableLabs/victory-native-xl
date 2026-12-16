import { useColorScheme, View } from "react-native";
import { useFont } from "react-native-skia";
import { CartesianChart, StackedArea } from "victory-native";
import inter from "../assets/inter-medium.ttf";

// Electricity supply over a day, in gigawatts.
const DATA = Array.from({ length: 25 }, (_, hour) => ({
  hour,
  wind: 6 + 2 * Math.cos(hour / 4),
  gas: 9 + 3 * Math.sin((hour - 12) / 4),
  solar: Math.max(0, 9 * Math.sin(((hour - 6) / 12) * Math.PI)),
}));

/**
 * Daily electricity supply as stacked areas
 *
 * Electricity supply over a day in gigawatts as three stacked areas for wind,
 * gas and solar. Solar rises to a midday peak and falls to zero at night.
 */
export default function StackedAreaBasic() {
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
        xKey="hour"
        yKeys={["wind", "gas", "solar"]}
        // The y domain comes from each key on its own: make it hold the
        // stacked total.
        domain={{ y: [0, 35] }}
        xAxis={{ ...axis, formatXLabel: (hour) => `${hour}:00` }}
        yAxis={[{ ...axis, formatYLabel: (value) => `${value} GW` }]}
      >
        {({ points, chartBounds }) => (
          <StackedArea
            points={[points.wind, points.gas, points.solar]}
            y0={chartBounds.bottom}
            colors={["#159ab0", "#bf5af2", "#d97706"]}
            curveType="monotoneX"
            animate={{ type: "timing", duration: 300 }}
          />
        )}
      </CartesianChart>
    </View>
  );
}
