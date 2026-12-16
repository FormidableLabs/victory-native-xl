import { View, useColorScheme } from "react-native";
import { useFont } from "react-native-skia";
import { CartesianChart, StackedBar } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = [
  { day: "Mon", social: 1.6, video: 1.2, work: 3.1 },
  { day: "Tue", social: 1.4, video: 0.9, work: 3.4 },
  { day: "Wed", social: 1.9, video: 1.1, work: 2.8 },
  { day: "Thu", social: 1.2, video: 1.5, work: 3.2 },
  { day: "Fri", social: 2.1, video: 1.8, work: 2.4 },
  { day: "Sat", social: 2.6, video: 2.9, work: 0.6 },
  { day: "Sun", social: 2.4, video: 3.1, work: 0.3 },
];

/**
 * Daily screen time as stacked bars
 *
 * Hours of social, video and work screen time for Monday to Sunday as stacked
 * bars. Work time falls and video time rises towards the weekend.
 */
export default function StackedBarBasic() {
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
        yKeys={["social", "video", "work"]}
        categoryLayout="band"
        domain={{ y: [0, 8] }}
        xAxis={{ ...axis, tickCount: DATA.length, lineWidth: 0 }}
        yAxis={[{ ...axis, formatYLabel: (value) => `${value}h` }]}
      >
        {({ points, chartBounds }) => (
          <StackedBar
            points={[points.social, points.video, points.work]}
            chartBounds={chartBounds}
            innerPadding={0.35}
            colors={["#0a84ff", "#159ab0", "#5e5ce6"]}
            barOptions={({ isTop }) => ({
              roundedCorners: isTop ? { topLeft: 6, topRight: 6 } : undefined,
            })}
          />
        )}
      </CartesianChart>
    </View>
  );
}
