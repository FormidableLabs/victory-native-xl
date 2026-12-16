import { useColorScheme, View } from "react-native";
import { useFont } from "react-native-skia";
import { Bar, binData, CartesianChart } from "victory-native";
import inter from "../assets/inter-medium.ttf";

// 80 API response times, in milliseconds.
const RESPONSE_TIMES_MS = [
  538, 220, 142, 192, 144, 152, 192, 166, 258, 138, 200, 88, 180, 138, 218, 144,
  170, 152, 166, 168, 236, 166, 126, 226, 222, 140, 258, 238, 170, 118, 110,
  198, 162, 166, 132, 160, 170, 190, 150, 122, 228, 266, 92, 312, 192, 238, 128,
  370, 220, 222, 182, 192, 450, 198, 142, 194, 194, 318, 86, 506, 262, 446, 376,
  160, 212, 102, 212, 176, 336, 382, 142, 226, 214, 198, 148, 174, 164, 112,
  160, 128,
];

const bins = binData(RESPONSE_TIMES_MS);

/**
 * API response times histogram
 *
 * A histogram of 80 API response times in milliseconds. Green bars touch each
 * other. Most requests fall in the lower bins, with a few slow ones in a tail
 * to the right.
 */
export default function HistogramBasic() {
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
        data={bins}
        xKey="x"
        yKeys={["count"]}
        categoryLayout="band"
        xAxis={{ ...axis, formatXLabel: (x) => `${x} ms` }}
        yAxis={[axis]}
      >
        {({ points, chartBounds }) => (
          <Bar
            points={points.count}
            chartBounds={chartBounds}
            innerPadding={0}
            color="#24a148"
          />
        )}
      </CartesianChart>
    </View>
  );
}
