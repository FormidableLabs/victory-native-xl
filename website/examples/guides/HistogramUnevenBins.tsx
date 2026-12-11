import { useColorScheme, View } from "react-native";
import { Path, Skia, useFont } from "react-native-skia";
import { binData, CartesianChart } from "victory-native";
import inter from "../assets/inter-medium.ttf";

// Ages of 60 library members.
const AGES = [
  34, 7, 52, 29, 41, 68, 23, 15, 38, 61, 27, 45, 72, 19, 33, 9, 56, 31, 47, 24,
  66, 12, 39, 28, 58, 43, 21, 80, 36, 16, 49, 26, 63, 30, 44, 5, 54, 22, 37, 71,
  32, 14, 46, 25, 59, 40, 20, 77, 35, 11, 51, 29, 42, 67, 18, 48, 31, 83, 36,
  53,
];

const THRESHOLDS = [18, 25, 35, 50, 65];
const DOMAIN: [number, number] = [0, 100];

const bins = binData(AGES, { thresholds: THRESHOLDS, domain: DOMAIN });

/**
 * Library member ages in uneven bins
 *
 * A histogram of 60 library member ages in bins with edges at 18, 25, 35, 50
 * and 65, on a 0 to 100 axis. Green rectangles vary in width, and the height
 * shows the count.
 */
export default function HistogramUnevenBins() {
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
        domain={{ x: DOMAIN, y: [0] }}
        xAxis={{ ...axis, tickValues: [0, ...THRESHOLDS, 100] }}
        yAxis={[axis]}
      >
        {({ xScale, yScale }) => {
          const builder = Skia.PathBuilder.Make();
          for (const bin of bins) {
            const left = xScale(bin.x0);
            const top = yScale(bin.count);
            builder.addRect(
              Skia.XYWHRect(left, top, xScale(bin.x1) - left, yScale(0) - top),
            );
          }
          return <Path path={builder.build()} color="#24a148" />;
        }}
      </CartesianChart>
    </View>
  );
}
