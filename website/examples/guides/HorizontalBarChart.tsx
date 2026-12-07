import { useColorScheme, View } from "react-native";
import { LinearGradient, useFont, vec } from "react-native-skia";
import { CartesianChart, HorizontalBar } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = [
  { category: "Audio", revenue: 46 },
  { category: "Books", revenue: 68 },
  { category: "Events", revenue: -28 },
  { category: "Merch", revenue: 12 },
  { category: "Video", revenue: -18 },
  { category: "Web", revenue: 75 },
];

/**
 * Revenue by category, positive and negative
 *
 * Six horizontal bars of revenue by category with a blue to purple fade. Web,
 * Books and Audio extend right of zero; Events and Video extend left, as
 * negative values.
 */
export default function HorizontalBarChart() {
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const labelColor = dark ? "#d4d4d8" : "#3f3f46";
  const lineColor = dark ? "#ffffff26" : "#00000026";

  return (
    <View style={{ height: 360 }}>
      <CartesianChart
        orientation="horizontal"
        data={DATA}
        xKey="category"
        yKeys={["revenue"]}
        domain={{ x: [-80, 160] }}
        domainPadding={{ top: 28, bottom: 28, right: 18 }}
        xAxis={{ font, labelColor, lineColor, tickCount: 5 }}
        yAxis={[
          {
            yKeys: ["revenue"],
            font,
            labelColor,
            tickCount: DATA.length,
            lineWidth: 0,
          },
        ]}
        frame={{ lineWidth: 0 }}
      >
        {({ points, chartBounds }) => (
          <HorizontalBar
            points={points.revenue}
            chartBounds={chartBounds}
            barWidth={26}
            roundedCorners={{ topRight: 8, bottomRight: 8 }}
            labels={{ font, color: labelColor, position: "right" }}
          >
            <LinearGradient
              start={vec(chartBounds.left, 0)}
              end={vec(chartBounds.right, 0)}
              colors={["#159ab0", "#5e5ce650"]}
            />
          </HorizontalBar>
        )}
      </CartesianChart>
    </View>
  );
}
