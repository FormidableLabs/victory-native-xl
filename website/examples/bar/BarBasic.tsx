import { View, useColorScheme } from "react-native";
import { useFont } from "react-native-skia";
import { Bar, CartesianChart } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = [
  { month: "Jan", revenue: 42 },
  { month: "Feb", revenue: 55 },
  { month: "Mar", revenue: 48 },
  { month: "Apr", revenue: 67 },
  { month: "May", revenue: 73 },
  { month: "Jun", revenue: 61 },
];

/**
 * Monthly revenue as bars
 *
 * Revenue for January to June as blue bars with rounded tops. Revenue is lowest
 * in January at 42 and highest in May at 73.
 */
export default function BarBasic() {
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
        yKeys={["revenue"]}
        categoryLayout="band"
        domain={{ y: [0] }}
        xAxis={{ ...axis, tickCount: DATA.length, lineWidth: 0 }}
        yAxis={[axis]}
      >
        {({ points, chartBounds }) => (
          <Bar
            points={points.revenue}
            chartBounds={chartBounds}
            color="#0a84ff"
            roundedCorners={{ topLeft: 6, topRight: 6 }}
            animate={{ type: "timing", duration: 300 }}
          />
        )}
      </CartesianChart>
    </View>
  );
}
