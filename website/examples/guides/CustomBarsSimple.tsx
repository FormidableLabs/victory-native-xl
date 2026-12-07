import { useColorScheme, View } from "react-native";
import { useFont } from "react-native-skia";
import { Bar, CartesianChart } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = Array.from({ length: 31 }, (_, i) => ({
  day: i,
  highTmp: 55 + 10 * Math.sin(i / 4) + 4 * Math.cos(i * 1.7),
}));

/**
 * Daily highs as separate bars
 *
 * Thirty-one bars of daily high temperature, one per day, that spring into
 * place. All bars are blue except the last, which is orange.
 */
export default function CustomBarsSimple() {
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
        {({ points, chartBounds }) =>
          // One Bar per point, so each bar can have its own props.
          points.highTmp.map((point, index) => (
            <Bar
              key={index}
              barCount={points.highTmp.length}
              points={[point]}
              chartBounds={chartBounds}
              animate={{ type: "spring" }}
              color={index === DATA.length - 1 ? "#d97706" : "#0a84ff"}
            />
          ))
        }
      </CartesianChart>
    </View>
  );
}
