import { useColorScheme, View } from "react-native";
import { useFont } from "react-native-skia";
import { CartesianChart, Line } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = Array.from({ length: 31 }, (_, i) => ({
  day: i + 1,
  lowTmp: Math.round(12 + 4 * Math.sin(i / 5)),
  highTmp: Math.round(24 + 6 * Math.sin(i / 5) + 2 * Math.cos(i / 1.6)),
}));

/**
 * Daily low and high temperatures
 *
 * Two lines over 31 days: a blue line for the daily low and an orange line for
 * the daily high. The high stays above the low and both rise and fall
 * together.
 */
export default function CartesianBasic() {
  // The axes draw their tick labels with this font.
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
        yKeys={["lowTmp", "highTmp"]}
        xAxis={axis}
        yAxis={[axis]}
        domainPadding={{ top: 12, bottom: 8 }}
      >
        {/* The render function gets the data as canvas points. */}
        {({ points }) => (
          <>
            <Line points={points.lowTmp} color="#0a84ff" strokeWidth={3} />
            <Line points={points.highTmp} color="#d97706" strokeWidth={3} />
          </>
        )}
      </CartesianChart>
    </View>
  );
}
