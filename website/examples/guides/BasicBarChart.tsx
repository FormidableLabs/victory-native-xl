import { useColorScheme, View } from "react-native";
import { LinearGradient, useFont, vec } from "react-native-skia";
import { Bar, CartesianChart } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = [
  { month: 1, listenCount: 62 },
  { month: 2, listenCount: 88 },
  { month: 3, listenCount: 74 },
  { month: 4, listenCount: 95 },
  { month: 5, listenCount: 57 },
  { month: 6, listenCount: 81 },
];

/**
 * Monthly listens as gradient bars
 *
 * Six bars of listen counts for January to June, from 57 in May to 95 in
 * April. The bars have rounded tops and a purple fade from top to bottom.
 */
export default function BasicBarChart() {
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
        xKey="month"
        yKeys={["listenCount"]}
        categoryLayout="band"
        domainPadding={{ top: 30 }}
        xAxis={{
          ...axis,
          formatXLabel: (value) => {
            const date = new Date(2023, value - 1);
            return date.toLocaleString("default", { month: "short" });
          },
        }}
        yAxis={[axis]}
      >
        {({ points, chartBounds }) => (
          <Bar
            chartBounds={chartBounds}
            points={points.listenCount}
            roundedCorners={{ topLeft: 5, topRight: 5 }}
          >
            <LinearGradient
              start={vec(0, chartBounds.top)}
              end={vec(0, chartBounds.bottom)}
              colors={["#bf5af2", "#bf5af250"]}
            />
          </Bar>
        )}
      </CartesianChart>
    </View>
  );
}
