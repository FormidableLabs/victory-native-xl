import { View, useColorScheme } from "react-native";
import { LinearGradient, useFont, vec } from "react-native-skia";
import { Bar, CartesianChart } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = [
  { hour: "6am", riders: 1200 },
  { hour: "8am", riders: 4100 },
  { hour: "10am", riders: 2300 },
  { hour: "12pm", riders: 2600 },
  { hour: "2pm", riders: 2200 },
  { hour: "4pm", riders: 3400 },
  { hour: "6pm", riders: 3900 },
];

/**
 * Hourly riders as gradient bars
 *
 * Riders at seven times from 6am to 6pm as bars with a teal to purple gradient.
 * Riders peak at 8am and 6pm, with a midday lull, lowest at 2pm.
 */
export default function BarGradient() {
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
        yKeys={["riders"]}
        categoryLayout="band"
        domain={{ y: [0] }}
        xAxis={{ ...axis, tickCount: DATA.length, lineWidth: 0 }}
        yAxis={[axis]}
      >
        {({ points, chartBounds }) => (
          <Bar
            points={points.riders}
            chartBounds={chartBounds}
            innerPadding={0.3}
            roundedCorners={{ topLeft: 6, topRight: 6 }}
          >
            <LinearGradient
              start={vec(0, chartBounds.top)}
              end={vec(0, chartBounds.bottom)}
              colors={["#159ab0", "#5e5ce680"]}
            />
          </Bar>
        )}
      </CartesianChart>
    </View>
  );
}
